import re
import subprocess
import threading
import time
import uuid
from contextlib import contextmanager
from pathlib import Path
from typing import Annotated, Any, Dict, List, Optional

from fastapi import FastAPI, Header, HTTPException, Query, Request
from fastapi.responses import FileResponse, HTMLResponse
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel

from app.crawler_engine import BENCHMARK_STORES, load_crawl_history, run_crawl_job
from app.exporter import export_release_package
from app.image_i2i import get_brand_refresh_presets, run_i2i_transform
from app.llm_copy import generate_b2b_copy, generate_voiceover_script, rewrite_single_platform_copy
from app.editorial_studio import (
    AESTHETIC_PRESETS,
    DEFAULT_HIGHLIGHTS_BY_INDUSTRY,
    build_moodboard_collage,
    generate_highlights_kit,
    get_brand_default_aesthetic,
)
from app.photo_retouch import COLOR_GRADE_PRESETS, auto_purify_oem_photo, retouch_real_photo
from app.public_relay import (
    get_relay_status,
    publish_project_to_cdn,
    remove_project_from_cdn,
)
from app.render_visuals import build_slot_html, render_all_visuals
from app.settings import (
    ALL_PLATFORMS,
    CACHE_DIR,
    CAMPAIGN_STATUSES,
    CONTENT_TEMPLATES,
    PROJECT_LOCK,
    PROJECTS_DIR,
    STUDIO_ROOT,
    UPLOADS_DIR,
    create_new_brand,
    default_project_payload,
    delete_project,
    delete_verified_clip,
    ensure_default_ironhue_brand,
    list_brands,
    list_projects,
    list_verified_clips,
    load_brand,
    load_config,
    load_project,
    save_brand,
    save_config,
    save_project,
    save_verified_clip,
)
from app.vault_index import (
    extract_single_frame,
    extract_video_filmstrip,
    get_or_create_thumb,
    invalidate_vault_cache,
    load_vault_index,
    query_vault,
)
from app.video_engine import build_all_videos
from app.video_v3_pro import build_project_v3_pro

app = FastAPI(title="BrandFlow Studio", version="3.0.0")

WEB_DIR = STUDIO_ROOT / "web"
app.mount("/static", StaticFiles(directory=str(WEB_DIR)), name="static")
app.mount("/cache", StaticFiles(directory=str(CACHE_DIR)), name="cache")

# Persistent in-memory task center
JOBS: Dict[str, Dict[str, Any]] = {}


def _start_job(kind: str, label: str, fn, *args, **kwargs) -> str:
    jid = uuid.uuid4().hex[:10]
    JOBS[jid] = {
        "id": jid,
        "kind": kind,
        "label": label,
        "status": "running",
        "progress": 5,
        "message": "任务启动中...",
        "result": None,
        "error": None,
        "started_at": int(time.time()),
        "finished_at": None,
    }

    def progress_cb(pct: int, msg: str):
        JOBS[jid]["progress"] = pct
        JOBS[jid]["message"] = msg

    def worker():
        try:
            res = fn(*args, progress_cb=progress_cb, **kwargs)
            JOBS[jid]["status"] = "done"
            JOBS[jid]["progress"] = 100
            JOBS[jid]["message"] = "已完成"
            JOBS[jid]["result"] = res
            JOBS[jid]["finished_at"] = int(time.time())
        except Exception as e:
            JOBS[jid]["status"] = "failed"
            JOBS[jid]["error"] = str(e)
            JOBS[jid]["message"] = f"执行失败: {e}"
            JOBS[jid]["finished_at"] = int(time.time())

    threading.Thread(target=worker, daemon=True).start()
    return jid


def _bootstrap_workspace():
    ensure_default_ironhue_brand()
    list_verified_clips("ironhue")
    # Seed only an unused workspace. Later restarts must respect deletions
    # and intentionally unscheduled issues.
    initialized = PROJECTS_DIR / ".initialized"
    if initialized.exists():
        return
    if not list_projects("ironhue"):
        p4 = default_project_payload(
            brand_id="ironhue",
            issue_no=4,
            title_cn="OEM私标定制Logo",
            sku_code="IH-DB-UR",
            template_id="custom_oem_logo",
            topic_brief="展示 IRONHUE 浇注聚氨酯哑铃与缓冲片的模内嵌入 Logo（Moulded-in Logo）与全 Pantone 定制色能力，对比普通丝印贴标为何容易掉字。",
            scheduled_date="2027-01-14",
        )
        save_project(p4)

        p5 = default_project_payload(
            brand_id="ironhue",
            issue_no=5,
            title_cn="五类产品混柜方案",
            sku_code="TR-MFG",
            template_id="mixed_container_fitout",
            topic_brief="讲透重货（哑铃/杠铃片/壶铃）搭配轻抛训练配件（跳箱/墙球/缓冲垫/训练垫）按重量与体积配平装 20ft/40ft 整柜，帮助海外分销商与连锁场馆优化海运成本。",
            scheduled_date="2027-01-19",
        )
        save_project(p5)
    initialized.touch()


@app.on_event("startup")
def on_startup():
    _bootstrap_workspace()
    cfg = load_config()
    threading.Thread(target=load_vault_index, args=(cfg.get("active_brand_id", "ironhue"),), daemon=True).start()


# --- Schemas ---
class CreateProjectReq(BaseModel):
    brand_id: str = "ironhue"
    issue_no: int = 4
    title_cn: str = "新内容计划"
    sku_code: str = ""
    template_id: str = "factory_process"
    topic_brief: str = ""
    scheduled_date: str = ""


class CopyGenReq(BaseModel):
    model: Optional[str] = ""


class I2IReq(BaseModel):
    source_abs_path: str
    prompt: str
    size: str = "1024x1536"
    label: str = "品牌焕新成图"


class RetouchReq(BaseModel):
    source_abs_path: str
    label: str = "真图精修"
    mode: str = "local_erase"
    mask_data_url: str = ""
    patch_instruction: str = ""
    flip_h: bool = False
    brightness: float = 1.0
    contrast: float = 1.05
    saturation: float = 1.04
    sharpness: float = 1.12
    warmth: float = 0.0
    crop_box: Optional[Dict[str, float]] = None


class FrameStillReq(BaseModel):
    abs_path: str
    ts: float
    tag: str = "cover"


class OpenPathReq(BaseModel):
    path: str


class PreviewReq(BaseModel):
    project: Dict[str, Any]
    slot: str = "cover_9x16"


class StatusUpdateReq(BaseModel):
    status: str
    scheduled_date: Optional[str] = None
    published_links: Optional[Dict[str, str]] = None


class CrawlRunReq(BaseModel):
    brand_id: str = "ironhue"
    sku_code: str = "IH-DB-UR"
    source_mode: str = "shopify"       # shopify | web_image | youtube | direct_url
    keywords: str = ""
    domains: List[str] = []
    direct_urls: List[str] = []
    limit: int = 8
    min_width: int = 1000
    max_video_sec: int = 120
    extra_exclusions: str = ""
    auto_purify_goal: str = ""         # "" | auto_blank_oem | auto_your_brand | auto_hd_restore
    auto_purify_max: int = 4
    custom_logo_text: str = "YOUR LOGO"
    project_id: Optional[str] = None


class AutoPurifyReq(BaseModel):
    source_paths: List[str]
    goal: str = "auto_blank_oem"       # auto_blank_oem | auto_your_brand | auto_hd_restore
    custom_logo_text: str = "YOUR LOGO"
    label: str = ""
    flip_h: bool = False


class MoodboardReq(BaseModel):
    image_paths: List[str]
    layout: str = "3x3"                # 3x3 | 2x2 | 1+2 | 2x3
    ratio: str = "4:5"                 # 4:5 | 1:1 | 9:16
    gap_px: int = 10
    outer_pad_px: int = 0
    bg_color: str = "#F7F6F2"
    grade_preset: str = "original"
    center_mark: bool = False
    label: str = ""
    set_as_cover: bool = False


class HighlightsKitReq(BaseModel):
    titles: List[str] = []
    style: str = "minimal_light"       # minimal_light | warm_linen | quiet_dark


class GridReorderReq(BaseModel):
    project_ids: List[str]
    swap_dates: bool = True


class AestheticPatchReq(BaseModel):
    aesthetic_preset: Optional[str] = None
    minimal_mark: Optional[str] = None
    grade_preset: Optional[str] = None
    dual_track_ig_clean: Optional[bool] = None


# --- Core Routes ---
@app.get("/")
def serve_index():
    return FileResponse(WEB_DIR / "index.html")


@app.get("/api/meta")
def api_meta(brand_id: Optional[str] = None):
    cfg = load_config()
    bid = brand_id or cfg.get("active_brand_id") or "ironhue"
    brand = load_brand(bid)
    items = load_vault_index(bid)
    clips = list_verified_clips(bid)
    return {
        "app_name": "BrandFlow Studio",
        "version": "3.2.0",
        "active_brand_id": brand["id"],
        "brand": brand,
        "brands": list_brands(),
        "templates": brand.get("templates") or CONTENT_TEMPLATES,
        "statuses": CAMPAIGN_STATUSES,
        "all_platforms": ALL_PLATFORMS,
        "benchmark_stores": brand.get("crawler_stores") or BENCHMARK_STORES,
        "i2i_presets": get_brand_refresh_presets(brand["id"]),
        "aesthetic_presets": AESTHETIC_PRESETS,
        "grade_presets": COLOR_GRADE_PRESETS,
        "default_highlights": DEFAULT_HIGHLIGHTS_BY_INDUSTRY.get((brand.get("industry") or "").lower(), ["Factory", "Craft", "Collection", "Custom", "Quality", "Contact"]),
        "verified_clips_count": len(clips),
        "vault_stats": {
            "total": len(items),
            "images": sum(1 for x in items if x["media_type"] == "image"),
            "videos": sum(1 for x in items if x["media_type"] == "video"),
            "uploads": sum(1 for x in items if x.get("is_upload")),
        },
        "apis": {
            "deepseek_base_url": cfg["apis"]["deepseek_base_url"],
            "deepseek_model": cfg["apis"]["deepseek_model"],
            "image_model": cfg["apis"]["image_model"],
        },
        "integrations": cfg.get("integrations", {}),
    }


@app.get("/api/config")
def api_get_config():
    return load_config()


@app.put("/api/config")
def api_save_config(payload: Dict[str, Any]):
    return save_config(payload)


# --- Multi-Brand Spaces (Brand Kit) ---
@app.get("/api/brands")
def api_list_brands():
    return {"brands": list_brands()}


@app.get("/api/brands/{brand_id}")
def api_get_brand(brand_id: str):
    return load_brand(brand_id)


@app.post("/api/brands")
def api_create_brand(payload: Dict[str, Any]):
    brand = create_new_brand(payload)
    cfg = load_config()
    cfg["active_brand_id"] = brand["id"]
    save_config(cfg)
    # Seed a starter campaign for the brand
    p = default_project_payload(
        brand_id=brand["id"],
        issue_no=1,
        title_cn=f"{brand['name']} 首发内容计划",
        template_id="custom_oem_logo",
        topic_brief=brand.get("positioning", ""),
    )
    save_project(p)
    return brand


@app.put("/api/brands/{brand_id}")
def api_update_brand(brand_id: str, payload: Dict[str, Any]):
    payload["id"] = brand_id
    saved = save_brand(payload)
    invalidate_vault_cache(brand_id)
    return saved


@app.post("/api/brands/{brand_id}/activate")
def api_activate_brand(brand_id: str):
    brand = load_brand(brand_id)
    cfg = load_config()
    cfg["active_brand_id"] = brand["id"]
    save_config(cfg)
    return {"active_brand_id": brand["id"], "brand": brand}


# --- Verified Clean Clips Library ---
@app.get("/api/brands/{brand_id}/clips")
def api_list_clips(brand_id: str):
    return {"clips": list_verified_clips(brand_id)}


@app.post("/api/brands/{brand_id}/clips")
def api_add_clip(brand_id: str, payload: Dict[str, Any]):
    if not payload.get("abs_path") or not Path(payload["abs_path"]).exists():
        raise HTTPException(400, "视频源路径无效")
    return save_verified_clip(brand_id, payload)


@app.delete("/api/brands/{brand_id}/clips/{clip_id}")
def api_del_clip(brand_id: str, clip_id: str):
    ok = delete_verified_clip(brand_id, clip_id)
    if not ok:
        raise HTTPException(404, "镜头不存在")
    return {"deleted": True}


# --- Native Binary Streaming File Upload (0 multipart dependency, handles 200MB+ phone videos!) ---
@app.post("/api/brands/{brand_id}/upload")
async def api_upload_asset(
    brand_id: str,
    request: Request,
    filename: str = Query(...),
    sku_code: str = Query("UPLOAD"),
):
    safe_name = re.sub(r'[<>:"/\\|?*]+', "_", Path(filename).name).strip()
    if not safe_name:
        safe_name = f"upload_{int(time.time())}.bin"
    ext = Path(safe_name).suffix.lower()
    if ext not in {".jpg", ".jpeg", ".png", ".webp", ".mp4", ".mov", ".webm"}:
        raise HTTPException(400, f"暂不支持该文件格式: {ext}（支持 mp4/mov/webm/jpg/png/webp）")

    sub = re.sub(r"[^a-zA-Z0-9_-]+", "_", sku_code or "UPLOAD").strip("_") or "UPLOAD"
    dest_dir = UPLOADS_DIR / brand_id / sub
    dest_dir.mkdir(parents=True, exist_ok=True)
    stem = Path(safe_name).stem
    dest = dest_dir / f"{stem}_{int(time.time())}_{uuid.uuid4().hex[:10]}{ext}"
    # A partial upload must never appear in the asset picker.
    tmp = dest.with_suffix(".part")
    total_bytes = 0
    try:
        with tmp.open("xb") as f:
            async for chunk in request.stream():
                total_bytes += len(chunk)
                f.write(chunk)
        if not total_bytes:
            raise HTTPException(400, "上传内容为空")
        tmp.rename(dest)
    finally:
        tmp.unlink(missing_ok=True)

    invalidate_vault_cache(brand_id)
    try:
        get_or_create_thumb(str(dest), size=360)
    except OSError:
        # The source is safely stored. Leave it available for download/retry.
        pass
    return {
        "ok": True,
        "file_name": dest.name,
        "abs_path": str(dest),
        "size_mb": round(total_bytes / 1024 / 1024, 2),
        "media_type": "video" if ext in {".mp4", ".mov", ".webm"} else "image",
    }


# --- Campaigns / Projects CRUD ---
@app.get("/api/projects")
def api_list_projects(brand_id: Optional[str] = None):
    cfg = load_config()
    bid = brand_id or cfg.get("active_brand_id") or "ironhue"
    return {"projects": list_projects(brand_id=bid)}


@app.post("/api/projects")
def api_create_project(req: CreateProjectReq):
    p = default_project_payload(
        brand_id=req.brand_id,
        issue_no=req.issue_no,
        title_cn=req.title_cn,
        sku_code=req.sku_code,
        template_id=req.template_id,
        topic_brief=req.topic_brief,
        scheduled_date=req.scheduled_date,
    )
    return save_project(p)


@app.get("/api/projects/{project_id}")
def api_get_project(project_id: str):
    p = load_project(project_id)
    if not p:
        raise HTTPException(404, "内容计划不存在")
    return p


@contextmanager
def _edit_project(project_id: str):
    # Only lock the final read/change/write, never a render or network call.
    with PROJECT_LOCK:
        current = api_get_project(project_id)
        yield current
        save_project(current)


def _store_copy(source: dict, changes: dict) -> dict:
    with _edit_project(source["id"]) as current:
        copy = current.setdefault("copy", {})
        for field, value in changes.items():
            if copy.get(field) == source.get("copy", {}).get(field):
                copy[field] = value
    return current


def _store_outputs(project_id: str, results: dict, *, status=None, from_statuses=()) -> dict:
    with _edit_project(project_id) as current:
        current.setdefault("outputs", {}).update(results)
        if status and current.get("status") in from_statuses:
            current["status"] = status
    return current


@app.put("/api/projects/{project_id}")
def api_update_project(project_id: str, payload: Dict[str, Any], if_match: Annotated[Optional[str], Header()] = None):
    with PROJECT_LOCK:
        current = api_get_project(project_id)
        if if_match is not None and if_match != f'"{current.get("revision", "0")}"':
            raise HTTPException(412, "计划已更新，请合并最新修改后保存")
        payload["id"] = project_id
        payload["brand_id"] = current["brand_id"]
        return save_project(payload)


@app.patch("/api/projects/{project_id}/status")
def api_patch_status(project_id: str, req: StatusUpdateReq):
    with _edit_project(project_id) as p:
        p["status"] = req.status
        if req.scheduled_date is not None:
            p["scheduled_date"] = req.scheduled_date
        if req.published_links is not None:
            p["published_links"] = req.published_links
    return p


@app.delete("/api/projects/{project_id}")
def api_delete_project(project_id: str):
    if not delete_project(project_id):
        raise HTTPException(404, "内容计划不存在")
    return {"deleted": True}


# --- Live WYSIWYG Canvas Preview ---
@app.post("/api/preview_html")
def api_preview_html(req: PreviewReq):
    html_str, w, h = build_slot_html(req.project, req.slot, for_browser_preview=True)
    return {"html": html_str, "width": w, "height": h, "slot": req.slot}


# --- Vault Browser & Video Filmstrip ---
@app.get("/api/vault")
def api_query_vault(
    brand_id: str = "ironhue",
    sku_code: str = "",
    media_type: str = "",
    source_scope: str = "all",
    q: str = "",
    page: int = Query(1, ge=1),
    page_size: int = Query(24, ge=8, le=80),
):
    return query_vault(
        brand_id=brand_id,
        sku_code=sku_code,
        media_type=media_type,
        source_scope=source_scope,
        q=q,
        page=page,
        page_size=page_size,
    )


@app.get("/api/vault/thumb")
def api_vault_thumb(path: str):
    p = Path(path)
    if not p.exists():
        raise HTTPException(404, "文件不存在")
    return FileResponse(get_or_create_thumb(str(p), size=360))


@app.get("/api/file")
def api_local_file(path: str):
    p = Path(path)
    if not p.exists() or not p.is_file():
        raise HTTPException(404, "文件不存在")
    cfg = load_config()
    allowed = [
        Path(cfg["paths"]["workspace_root"]).resolve(),
        STUDIO_ROOT.resolve(),
    ]
    for b in list_brands():
        bd = load_brand(b["id"])
        for k in ("vault_root", "output_root"):
            val = bd.get("paths", {}).get(k)
            if val and Path(val).exists():
                allowed.append(Path(val).resolve())
    rp = p.resolve()
    if not any(str(rp).lower().startswith(str(ar).lower()) for ar in allowed):
        raise HTTPException(403, "拒绝访问受限路径")
    return FileResponse(rp)


@app.get("/api/vault/filmstrip")
def api_video_filmstrip(path: str, max_frames: int = 16):
    p = Path(path)
    if not p.exists():
        raise HTTPException(404, "视频不存在")
    return extract_video_filmstrip(str(p), max_frames=max_frames)


@app.post("/api/vault/extract_frame")
def api_extract_frame(req: FrameStillReq):
    out = extract_single_frame(req.abs_path, req.ts, req.tag)
    rel = str(out.relative_to(CACHE_DIR)).replace("\\", "/")
    return {"abs_path": str(out), "cache_url": f"/cache/{rel}"}


# --- AI Copy / Brand Refresh / Render / Video / Export / Auto Pipeline ---
@app.post("/api/projects/{project_id}/generate_copy")
def api_generate_copy(project_id: str, req: CopyGenReq):
    proj = load_project(project_id)
    if not proj:
        raise HTTPException(404, "内容计划不存在")
    generated = generate_b2b_copy(proj, model_override=req.model or "")
    saved = _store_copy(proj, generated)
    return {"ok": True, "copy": saved["copy"]}


@app.post("/api/projects/{project_id}/retouch")
def api_retouch_photo(project_id: str, req: RetouchReq):
    """Real-photo local brush logo removal + natural camera grading (keeps 95%+ untouched real pixels)."""
    proj = load_project(project_id)
    if not proj:
        raise HTTPException(404, "内容计划不存在")

    def _run_retouch(progress_cb=None):
        if progress_cb:
            progress_cb(30, "正在执行真像素局部无痕去标与摄影调色...")
        res = retouch_real_photo(
            source_abs_path=req.source_abs_path,
            project_id=project_id,
            label=req.label,
            mode=req.mode,
            mask_data_url=req.mask_data_url,
            patch_instruction=req.patch_instruction,
            flip_h=req.flip_h,
            brightness=req.brightness,
            contrast=req.contrast,
            saturation=req.saturation,
            sharpness=req.sharpness,
            warmth=req.warmth,
            crop_box=req.crop_box,
        )
        with _edit_project(project_id) as p2:
            p2.setdefault("i2i_images", []).append(res)
            picks = p2.setdefault("visual_picks", {})
            if not picks.get("cover_bg"):
                picks["cover_bg"] = res["abs_path"]
            if not picks.get("post45_bg"):
                picks["post45_bg"] = res["abs_path"]
            elif not picks.get("pin_bg"):
                picks["pin_bg"] = res["abs_path"]
        return res

    if req.mode in ("local_ai_patch", "documentary_hd"):
        lbl = "反美化纪实超清复刻" if req.mode == "documentary_hd" else "局部精准去标"
        jid = _start_job("retouch", f"{lbl} · {req.label}", _run_retouch)
        return {"async": True, "job_id": jid}
    res = _run_retouch()
    return {"async": False, "result": res}


@app.get("/api/crawler/meta")
def api_crawler_meta(brand_id: Optional[str] = None):
    cfg = load_config()
    bid = brand_id or cfg.get("active_brand_id") or "ironhue"
    brand = load_brand(bid)
    return {
        "brand_id": brand["id"],
        "benchmark_stores": brand.get("crawler_stores") or BENCHMARK_STORES,
        "crawler_note": brand.get("crawler_note", ""),
        "exclusions": brand.get("exclusions", ""),
        "product_lines": brand.get("product_lines", []),
        "history": load_crawl_history(brand["id"]),
    }


@app.post("/api/crawler/run")
def api_crawler_run(req: CrawlRunReq):
    """Automated multi-source asset harvester + optional 1-click Auto-Purify OEM chain."""
    mode_labels = {
        "shopify": "标杆站直采",
        "web_image": "全网高清搜图",
        "youtube": "YouTube视频采集",
        "direct_url": "指定链接直采",
    }
    if req.project_id and req.auto_purify_goal and api_get_project(req.project_id)["brand_id"] != req.brand_id:
        raise HTTPException(400, "采集品牌与内容计划不一致")
    lbl = f"{mode_labels.get(req.source_mode, '自动采集')} · {req.sku_code}"

    def _task(progress_cb=None):
        want_purify = bool(req.auto_purify_goal and req.source_mode != "youtube")

        def crawl_cb(pct: int, msg: str):
            if progress_cb:
                scaled = int(pct * (0.62 if want_purify else 0.96))
                progress_cb(max(5, scaled), msg)

        crawl_res = run_crawl_job(
            brand_id=req.brand_id,
            sku_code=req.sku_code,
            source_mode=req.source_mode,
            keywords=req.keywords,
            domains=req.domains,
            direct_urls=req.direct_urls,
            limit=req.limit,
            min_width=req.min_width,
            max_video_sec=req.max_video_sec,
            extra_exclusions=req.extra_exclusions,
            progress_cb=crawl_cb,
        )
        invalidate_vault_cache(req.brand_id)
        for it in crawl_res.get("items") or []:
            try:
                get_or_create_thumb(it["abs_path"], size=360)
            except Exception:
                pass

        purified: List[Dict[str, Any]] = []
        if want_purify:
            img_items = [x for x in (crawl_res.get("items") or []) if x.get("media_type") == "image"][: max(1, min(8, req.auto_purify_max))]
            pid = req.project_id or "shared"
            for idx, it in enumerate(img_items):
                if progress_cb:
                    pct = 65 + int(32 * idx / max(1, len(img_items)))
                    progress_cb(pct, f"自动 OEM 去标净化 ({idx + 1}/{len(img_items)})：{it['file_name'][:26]}...")
                try:
                    p_res = auto_purify_oem_photo(
                        source_abs_path=it["abs_path"],
                        project_id=pid,
                        goal=req.auto_purify_goal,
                        custom_logo_text=req.custom_logo_text,
                        flip_h=False,
                    )
                    purified.append(p_res)
                except Exception as exc:
                    crawl_res.setdefault("logs", []).append(f"[自动净化跳过] {it['file_name']}: {str(exc)[:60]}")

            if purified and req.project_id:
                with _edit_project(req.project_id) as proj:
                    if proj.get("brand_id") != req.brand_id:
                        raise ValueError("采集品牌与内容计划不一致")
                    proj.setdefault("i2i_images", []).extend(purified)
                    picks = proj.setdefault("visual_picks", {})
                    for p_item in purified:
                        if not picks.get("cover_bg"):
                            picks["cover_bg"] = p_item["abs_path"]
                        elif not picks.get("post45_bg"):
                            picks["post45_bg"] = p_item["abs_path"]
                        elif not picks.get("pin_bg"):
                            picks["pin_bg"] = p_item["abs_path"]
                        elif not picks.get("yt169_right"):
                            picks["yt169_right"] = p_item["abs_path"]

        crawl_res["purified_items"] = purified
        return crawl_res

    jid = _start_job("crawl", lbl, _task)
    return {"job_id": jid}


@app.post("/api/projects/{project_id}/auto_purify")
def api_auto_purify(project_id: str, req: AutoPurifyReq):
    """Zero-brush 1-click single or batch automated OEM image purification."""
    proj = load_project(project_id)
    if not proj:
        raise HTTPException(404, "内容计划不存在")
    paths = [p for p in (req.source_paths or []) if p and Path(p).exists()]
    if not paths:
        raise HTTPException(400, "请选择至少一张有效图片")

    goal_names = {
        "auto_blank_oem": "一键纯无标OEM净化",
        "auto_your_brand": "一键客户定制位示意",
        "auto_hd_restore": "一键单反级超清无标复刻",
    }
    lbl = f"{goal_names.get(req.goal, '全自动OEM净化')} ({len(paths)}张)"

    def _task(progress_cb=None):
        results: List[Dict[str, Any]] = []
        errors: List[str] = []
        for idx, sp in enumerate(paths):
            fname = Path(sp).name
            if progress_cb:
                pct = 10 + int(85 * idx / max(1, len(paths)))
                progress_cb(pct, f"正在全自动去标净化 ({idx + 1}/{len(paths)})：{fname[:28]}...")
            try:
                res = auto_purify_oem_photo(
                    source_abs_path=sp,
                    project_id=project_id,
                    goal=req.goal,
                    label=req.label if len(paths) == 1 else "",
                    custom_logo_text=req.custom_logo_text,
                    flip_h=req.flip_h,
                )
                results.append(res)
            except Exception as exc:
                errors.append(f"{fname}: {exc}")

        if not results:
            raise RuntimeError(f"全部处理失败：{'; '.join(errors)}")

        with _edit_project(project_id) as p2:
            p2.setdefault("i2i_images", []).extend(results)
            picks = p2.setdefault("visual_picks", {})
            for res in results:
                if not picks.get("cover_bg"):
                    picks["cover_bg"] = res["abs_path"]
                if not picks.get("post45_bg"):
                    picks["post45_bg"] = res["abs_path"]
                elif not picks.get("pin_bg"):
                    picks["pin_bg"] = res["abs_path"]
                elif not picks.get("yt169_right"):
                    picks["yt169_right"] = res["abs_path"]
        return {"count": len(results), "items": results, "errors": errors}

    jid = _start_job("auto_purify", lbl, _task)
    return {"job_id": jid}


@app.post("/api/projects/{project_id}/i2i")
def api_run_i2i(project_id: str, req: I2IReq):
    proj = load_project(project_id)
    if not proj:
        raise HTTPException(404, "内容计划不存在")

    def _task(progress_cb=None):
        if progress_cb:
            progress_cb(20, "正在执行 AI 品牌焕新改图（自动去第三方标）...")
        res = run_i2i_transform(
            source_abs_path=req.source_abs_path,
            prompt=req.prompt,
            size=req.size,
            project_id=project_id,
            label=req.label,
        )
        with _edit_project(project_id) as p2:
            p2.setdefault("i2i_images", []).append(res)
            picks = p2.setdefault("visual_picks", {})
            if not picks.get("post45_bg"):
                picks["post45_bg"] = res["abs_path"]
            elif not picks.get("pin_bg"):
                picks["pin_bg"] = res["abs_path"]
            elif not picks.get("bonus45_bg"):
                picks["bonus45_bg"] = res["abs_path"]
            if not picks.get("cover_bg"):
                picks["cover_bg"] = res["abs_path"]
            if not picks.get("yt169_right"):
                picks["yt169_right"] = res["abs_path"]
        return res

    jid = _start_job("i2i", f"品牌焕新 · {req.label}", _task)
    return {"job_id": jid}


@app.post("/api/projects/{project_id}/render_visuals")
def api_render_visuals(project_id: str):
    proj = load_project(project_id)
    if not proj:
        raise HTTPException(404, "内容计划不存在")

    def _task(progress_cb=None):
        p_now = load_project(project_id)
        res = render_all_visuals(p_now, CACHE_DIR / "renders" / project_id, progress_cb=progress_cb)
        _store_outputs(project_id, {"visuals_map": res, "last_render_at": int(time.time())})
        return res

    jid = _start_job("render_visuals", f"渲染视觉图 · {proj['title_cn']}", _task)
    return {"job_id": jid}


class BuildVideoV3Req(BaseModel):
    voice: str = "en-US-AndrewMultilingualNeural"
    enable_gpu_sr: bool = True
    voiceover_lines: list[str] = []
    outro_headline: str = ""
    outro_sub: str = ""
    video_style: str = "studio_proof"    # studio_proof | quiet_film
    show_subtitles: bool = True


class RewriteFieldReq(BaseModel):
    field_key: str
    action: str = "stronger_hook"


@app.post("/api/projects/{project_id}/rewrite_field")
def api_rewrite_field(project_id: str, req: RewriteFieldReq):
    proj = load_project(project_id)
    if not proj:
        raise HTTPException(404, "内容计划不存在")
    new_text = rewrite_single_platform_copy(proj, req.field_key, req.action)
    saved = _store_copy(proj, {req.field_key: new_text})
    return {"field_key": req.field_key, "text": saved["copy"].get(req.field_key, "")}


@app.post("/api/projects/{project_id}/generate_vo_script")
def api_generate_vo_script(project_id: str):
    proj = load_project(project_id)
    if not proj:
        raise HTTPException(404, "内容计划不存在")
    res = generate_voiceover_script(proj)
    lines = res.get("lines") or []
    if not lines:
        raise HTTPException(502, "AI 未返回旁白内容")
    with _edit_project(project_id) as current:
        if (current.get("timeline_clips") != proj.get("timeline_clips")
                or current.get("voiceover_lines") != proj.get("voiceover_lines")):
            raise HTTPException(409, "镜头或旁白已有修改，请确认后重新生成")
        current["voiceover_lines"] = lines
        clips = [c for c in current.get("timeline_clips", []) if c.get("type") == "video"]
        for i, clip in enumerate(clips):
            clip["vo_line"] = lines[i] if i < len(lines) else ""
    return res


@app.post("/api/projects/{project_id}/build_videos")
def api_build_videos(project_id: str):
    proj = load_project(project_id)
    if not proj:
        raise HTTPException(404, "内容计划不存在")

    def _task(progress_cb=None):
        p_now = load_project(project_id)
        report = build_all_videos(p_now, CACHE_DIR / "video_work" / project_id, CACHE_DIR / "video_out" / project_id, progress_cb=progress_cb)
        _store_outputs(project_id, {"video_report": report, "last_video_at": int(time.time())},
                       status="pending_review", from_statuses=("draft", "producing"))
        return report

    jid = _start_job("build_videos", f"视频混剪 · {proj['title_cn']}", _task)
    return {"job_id": jid}


@app.post("/api/projects/{project_id}/build_videos_v3")
def api_build_videos_v3(project_id: str, req: BuildVideoV3Req):
    proj = load_project(project_id)
    if not proj:
        raise HTTPException(404, "内容计划不存在")

    def _task(progress_cb=None):
        p_now = load_project(project_id)
        report = build_project_v3_pro(
            p_now,
            CACHE_DIR / "video_work_v3" / project_id,
            CACHE_DIR / "video_out" / project_id,
            voice=req.voice,
            enable_gpu_sr=req.enable_gpu_sr,
            voiceover_lines=req.voiceover_lines,
            outro_headline=req.outro_headline or None,
            outro_sub=req.outro_sub or None,
            video_style=req.video_style,
            show_subtitles=req.show_subtitles,
            progress_cb=progress_cb,
        )
        _store_outputs(project_id, {"video_report": report, "last_video_at": int(time.time())},
                       status="pending_review", from_statuses=("draft", "producing"))
        return report

    jid = _start_job("build_videos_v3", f"V3 广播级出片 · {proj['title_cn']}", _task)
    return {"job_id": jid}


@app.post("/api/projects/{project_id}/export")
def api_export_project(project_id: str):
    proj = load_project(project_id)
    if not proj:
        raise HTTPException(404, "内容计划不存在")

    def _task(progress_cb=None):
        p_now = load_project(project_id)
        outputs = p_now.get("outputs", {})
        vmap = outputs.get("visuals_map") or {}
        vrep = outputs.get("video_report") or {}
        if not Path((vrep.get("main_9x16") or {}).get("file") or "").is_file():
            raise ValueError("尚未生成视频成品，请先生成视频或运行一键自动流水线。")
        required = ("cover_9x16", "pin_2x3", "post_4x5", "cover_16x9")
        if any(not Path(vmap.get(slot) or "").is_file() for slot in required):
            if progress_cb:
                progress_cb(5, "正在补齐配图…")
            vmap = render_all_visuals(p_now, CACHE_DIR / "renders" / project_id)

        res = export_release_package(p_now, vmap, vrep, CACHE_DIR / "video_work" / project_id, progress_cb=progress_cb)
        _store_outputs(project_id, {
            "visuals_map": vmap,
            "last_export_at": int(time.time()),
            "export_dir": res["export_dir"],
            "zip_path": res["zip_path"],
            "zip_size_mb": res["zip_size_mb"],
            "draft_dir": res["draft"]["draft_dir"],
            "dashboard_path": res["dashboard_path"],
            "overview_jpg": res["overview_jpg"],
            "check_sheet_jpg": res["check_sheet_jpg"],
            "grok_prompt": res["grok_prompt"],
        }, status="approved", from_statuses=("draft", "producing", "pending_review"))
        return res

    jid = _start_job("export", f"导出分发包 · {proj['title_cn']}", _task)
    return {"job_id": jid}


@app.post("/api/projects/{project_id}/auto_pipeline")
def api_auto_pipeline(project_id: str):
    """
    Headless AI Automation Workflow Endpoint:
    1. Generate copy if missing
    2. Auto-attach top verified clean clips if timeline is empty
    3. Render all static visuals + 3-format videos + QC check
    4. Export package & move status to 'pending_review' (Human-in-the-Loop Gate)
    """
    proj = load_project(project_id)
    if not proj:
        raise HTTPException(404, "内容计划不存在")

    def _task(progress_cb=None):
        with _edit_project(project_id) as p_now:
            p_now["status"] = "producing"

        if not p_now.get("copy", {}).get("yt_title"):
            if progress_cb:
                progress_cb(12, "阶段 1/4：AI 正在自动撰写全平台英文文案...")
            gen = generate_b2b_copy(p_now)
            p_now = _store_copy(p_now, gen)

        if not p_now.get("timeline_clips"):
            clips = list_verified_clips(p_now.get("brand_id", "ironhue"))
            if not clips:
                raise ValueError("时间轴为空且当前品牌尚未收藏干净镜头，请先在素材库截取或收藏镜头。")
            timeline = [
                {
                    "id": uuid.uuid4().hex[:8],
                    "type": "video",
                    "abs_path": c["abs_path"],
                    "label": c["name"],
                    "start": c["start"],
                    "end": c["end"],
                    "duration": c["duration"],
                    "focus": c["focus"],
                    "zoom": c["zoom"],
                    "step_title": c["step_title"],
                    "step_sub": c["step_sub"],
                }
                for c in clips[:4]
            ]
            still = None
            if not p_now.get("visual_picks", {}).get("cover_bg"):
                still = extract_single_frame(clips[0]["abs_path"], clips[0]["start"] + 0.5, p_now["id"])
            with _edit_project(project_id) as p_now:
                if not p_now.get("timeline_clips"):
                    p_now["timeline_clips"] = timeline
                    if still and not p_now["visual_picks"].get("cover_bg"):
                        p_now["visual_picks"]["cover_bg"] = str(still)
                        p_now["visual_picks"]["yt169_left"] = str(still)

        if progress_cb:
            progress_cb(30, "阶段 2/4：正在渲染全套社媒封面、图钉与官网规格卡...")
        vmap = render_all_visuals(p_now, CACHE_DIR / "renders" / project_id)
        p_now = _store_outputs(project_id, {"visuals_map": vmap, "last_render_at": int(time.time())})

        if progress_cb:
            progress_cb(55, "阶段 3/4：正在混剪 3 规格无黑框沉浸视频并执行黑帧体检...")
        vrep = build_all_videos(p_now, CACHE_DIR / "video_work" / project_id, CACHE_DIR / "video_out" / project_id)
        p_now = _store_outputs(project_id, {"video_report": vrep, "last_video_at": int(time.time())})

        if progress_cb:
            progress_cb(82, "阶段 4/4：正在打包分发 ZIP 与零断链剪映草稿，送入待审核队列...")
        exp = export_release_package(p_now, vmap, vrep, CACHE_DIR / "video_work" / project_id)
        _store_outputs(project_id, {
            "last_export_at": int(time.time()),
            "export_dir": exp["export_dir"],
            "zip_path": exp["zip_path"],
            "zip_size_mb": exp["zip_size_mb"],
            "draft_dir": exp["draft"]["draft_dir"],
            "dashboard_path": exp["dashboard_path"],
            "overview_jpg": exp["overview_jpg"],
            "check_sheet_jpg": exp["check_sheet_jpg"],
            "grok_prompt": exp["grok_prompt"],
        }, status="pending_review", from_statuses=("draft", "producing"))
        return exp

    jid = _start_job("auto_pipeline", f"AI 自动流水线 · {proj['title_cn']}", _task)
    return {"job_id": jid}


# --- Task Center ---
@app.get("/api/jobs")
def api_list_jobs():
    items = sorted(JOBS.values(), key=lambda x: x["started_at"], reverse=True)[:30]
    running = sum(1 for x in items if x["status"] == "running")
    return {"running": running, "jobs": items}


@app.get("/api/jobs/{job_id}")
def api_job_status(job_id: str):
    j = JOBS.get(job_id)
    if not j:
        raise HTTPException(404, "任务不存在")
    return j


@app.post("/api/open_explorer")
def api_open_explorer(req: OpenPathReq):
    p = Path(req.path)
    if not p.exists():
        raise HTTPException(404, "路径不存在")
    if p.is_file():
        subprocess.Popen(["explorer", "/select,", str(p)])
    else:
        subprocess.Popen(["explorer", str(p)])
    return {"ok": True}


# --- V3.0 Zero-Browser Permanent HTTPS CDN Direct-Link Relay (GitHub Pages / Custom Domain) ---
@app.get("/api/relay/status")
def api_relay_status(project_id: Optional[str] = None):
    return get_relay_status(project_id=project_id)


@app.post("/api/projects/{project_id}/public_links")
def api_project_public_links(project_id: str, sync: bool = False):
    proj = load_project(project_id)
    if not proj:
        raise HTTPException(404, "内容计划不存在")
    if sync:
        try:
            return publish_project_to_cdn(project_id)
        except ValueError as e:
            raise HTTPException(400, str(e))
        except Exception as e:
            raise HTTPException(500, str(e))

    def _task(progress_cb=None):
        return publish_project_to_cdn(project_id, progress_cb=progress_cb)

    jid = _start_job("cdn_publish", f"推送公网 HTTPS 直链 · {proj['title_cn']}", _task)
    return {"job_id": jid}


@app.delete("/api/projects/{project_id}/public_links")
def api_remove_project_public_links(project_id: str):
    try:
        return remove_project_from_cdn(project_id)
    except Exception as e:
        raise HTTPException(500, str(e))


# --- V3.2 Editorial Minimal, Moodboard Collage, Feed Grid Planner & Highlights Kit ---
@app.patch("/api/projects/{project_id}/aesthetic")
def api_patch_project_aesthetic(project_id: str, req: AestheticPatchReq):
    with _edit_project(project_id) as p:
        if req.aesthetic_preset is not None:
            p["aesthetic_preset"] = req.aesthetic_preset
        if req.minimal_mark is not None:
            p["minimal_mark"] = req.minimal_mark
        if req.grade_preset is not None:
            p["grade_preset"] = req.grade_preset
        if req.dual_track_ig_clean is not None:
            p["dual_track_ig_clean"] = req.dual_track_ig_clean
    return p


@app.post("/api/projects/{project_id}/moodboard")
def api_create_moodboard(project_id: str, req: MoodboardReq):
    proj = load_project(project_id)
    if not proj:
        raise HTTPException(404, "内容计划不存在")
    try:
        item = build_moodboard_collage(
            brand_id=proj.get("brand_id") or "ironhue",
            image_paths=req.image_paths,
            project_id=project_id,
            layout=req.layout,
            ratio=req.ratio,
            gap_px=req.gap_px,
            outer_pad_px=req.outer_pad_px,
            bg_color=req.bg_color,
            grade_preset=req.grade_preset,
            center_mark=req.center_mark,
            label=req.label,
        )
    except ValueError as e:
        raise HTTPException(400, str(e))
    except Exception as e:
        raise HTTPException(500, str(e))

    with _edit_project(project_id) as p2:
        p2.setdefault("i2i_images", []).insert(0, item)
        picks = p2.setdefault("visual_picks", {})
        if req.set_as_cover or not picks.get("post45_bg"):
            picks["post45_bg"] = item["abs_path"]
        if req.set_as_cover:
            picks["cover_bg"] = item["abs_path"]
    return {"ok": True, "item": item}


@app.post("/api/brands/{brand_id}/highlights_kit")
def api_generate_highlights_kit(brand_id: str, req: HighlightsKitReq):
    brand = load_brand(brand_id)
    try:
        res = generate_highlights_kit(brand_id=brand["id"], titles=req.titles, style=req.style)
    except Exception as e:
        raise HTTPException(500, str(e))
    # Persist latest highlights kit metadata onto brand JSON so Brand Kit remembers it
    brand["highlights_kit"] = {
        "style": res["style"],
        "titles": [x["title"] for x in res["items"] if x["kind"] == "highlight"],
        "kit_dir": res["kit_dir"],
        "zip_path": res["zip_path"],
        "zip_size_mb": res["zip_size_mb"],
        "items": res["items"],
        "generated_at": res["generated_at"],
    }
    save_brand(brand)
    return res


@app.post("/api/brands/{brand_id}/grid_reorder")
def api_grid_reorder(brand_id: str, req: GridReorderReq):
    """Persist custom Instagram 3-column grid ordering (and optionally swap scheduled dates)."""
    ordered_ids = [pid for pid in (req.project_ids or []) if pid]
    if not ordered_ids:
        raise HTTPException(400, "排布列表不能为空")
    with PROJECT_LOCK:
        loaded = []
        for pid in ordered_ids:
            p = load_project(pid)
            if p and p.get("brand_id") == brand_id:
                loaded.append(p)
        if not loaded:
            raise HTTPException(404, "未找到匹配的内容计划")
        # Assign explicit grid_order (0 = top-left newest post in IG grid)
        if req.swap_dates:
            # Keep existing date pool sorted newest-first so top-left gets latest scheduled date
            dates_pool = sorted([p.get("scheduled_date") or "" for p in loaded if p.get("scheduled_date")], reverse=True)
            d_idx = 0
            for idx, p in enumerate(loaded):
                p["grid_order"] = idx
                if p.get("scheduled_date") and d_idx < len(dates_pool):
                    p["scheduled_date"] = dates_pool[d_idx]
                    d_idx += 1
                save_project(p)
        else:
            for idx, p in enumerate(loaded):
                p["grid_order"] = idx
                save_project(p)
    return {"ok": True, "count": len(loaded), "projects": list_projects(brand_id=brand_id)}
