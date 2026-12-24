import re
import subprocess
import threading
import time
import uuid
from pathlib import Path
from typing import Any, Dict, List, Optional

from fastapi import FastAPI, HTTPException, Query, Request
from fastapi.responses import FileResponse, HTMLResponse
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel

from app.crawler_engine import BENCHMARK_STORES, load_crawl_history, run_crawl_job
from app.exporter import export_release_package
from app.image_i2i import get_brand_refresh_presets, run_i2i_transform
from app.llm_copy import generate_b2b_copy, generate_voiceover_script, rewrite_single_platform_copy
from app.photo_retouch import auto_purify_oem_photo, retouch_real_photo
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
    existing = list_projects("ironhue")
    existing_issues = {p.get("issue_no") for p in existing}

    # Ensure Issue #4 exists
    if 4 not in existing_issues:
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

    # Pre-seed Issue #5 (Mixed Container) so the Campaign Calendar looks rich & ready to roll
    if 5 not in existing_issues:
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

    # Migrate legacy projects cleanly
    for item in existing:
        full = load_project(item["id"])
        if full and not full.get("scheduled_date") and full.get("issue_no") == 4:
            full["scheduled_date"] = "2027-01-14"
            save_project(full)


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
        "version": "3.0.0",
        "active_brand_id": brand["id"],
        "brand": brand,
        "brands": list_brands(),
        "templates": brand.get("templates") or CONTENT_TEMPLATES,
        "statuses": CAMPAIGN_STATUSES,
        "all_platforms": ALL_PLATFORMS,
        "benchmark_stores": brand.get("crawler_stores") or BENCHMARK_STORES,
        "i2i_presets": get_brand_refresh_presets(brand["id"]),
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
    dest = dest_dir / f"{stem}_{int(time.time())}{ext}"

    total_bytes = 0
    with dest.open("wb") as f:
        async for chunk in request.stream():
            total_bytes += len(chunk)
            f.write(chunk)

    if total_bytes == 0:
        dest.unlink(missing_ok=True)
        raise HTTPException(400, "上传内容为空")

    # Touch brand upload root mtime & invalidate index cache
    invalidate_vault_cache(brand_id)
    get_or_create_thumb(str(dest), size=360)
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


@app.put("/api/projects/{project_id}")
def api_update_project(project_id: str, payload: Dict[str, Any]):
    payload["id"] = project_id
    return save_project(payload)


@app.patch("/api/projects/{project_id}/status")
def api_patch_status(project_id: str, req: StatusUpdateReq):
    p = load_project(project_id)
    if not p:
        raise HTTPException(404, "内容计划不存在")
    p["status"] = req.status
    if req.scheduled_date is not None:
        p["scheduled_date"] = req.scheduled_date
    if req.published_links is not None:
        p["published_links"] = req.published_links
    return save_project(p)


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
    proj["copy"].update(generated)
    save_project(proj)
    return {"ok": True, "copy": proj["copy"]}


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
        p2 = load_project(project_id)
        p2.setdefault("i2i_images", []).append(res)
        picks = p2.setdefault("visual_picks", {})
        if not picks.get("cover_bg"):
            picks["cover_bg"] = res["abs_path"]
        if not picks.get("post45_bg"):
            picks["post45_bg"] = res["abs_path"]
        elif not picks.get("pin_bg"):
            picks["pin_bg"] = res["abs_path"]
        save_project(p2)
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
                proj = load_project(req.project_id)
                if proj:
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
                    save_project(proj)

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

        p2 = load_project(project_id)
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
        save_project(p2)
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
        p2 = load_project(project_id)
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
        save_project(p2)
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
        p_now.setdefault("outputs", {})["visuals_map"] = res
        p_now["outputs"]["last_render_at"] = int(time.time())
        save_project(p_now)
        return res

    jid = _start_job("render_visuals", f"渲染视觉图 · {proj['title_cn']}", _task)
    return {"job_id": jid}


class BuildVideoV3Req(BaseModel):
    voice: str = "en-US-AndrewMultilingualNeural"
    enable_gpu_sr: bool = True
    voiceover_lines: list[str] = []
    outro_headline: str = ""
    outro_sub: str = ""


class RewriteFieldReq(BaseModel):
    field_key: str
    action: str = "stronger_hook"


@app.post("/api/projects/{project_id}/rewrite_field")
def api_rewrite_field(project_id: str, req: RewriteFieldReq):
    proj = load_project(project_id)
    if not proj:
        raise HTTPException(404, "内容计划不存在")
    new_text = rewrite_single_platform_copy(proj, req.field_key, req.action)
    proj.setdefault("copy", {})[req.field_key] = new_text
    save_project(proj)
    return {"field_key": req.field_key, "text": new_text}


@app.post("/api/projects/{project_id}/generate_vo_script")
def api_generate_vo_script(project_id: str):
    proj = load_project(project_id)
    if not proj:
        raise HTTPException(404, "内容计划不存在")
    res = generate_voiceover_script(proj)
    lines = res.get("lines") or []
    proj["voiceover_lines"] = lines
    clips = proj.get("timeline_clips") or []
    for i, ln in enumerate(lines):
        if i < len(clips):
            clips[i]["vo_line"] = ln
    save_project(proj)
    return res


@app.post("/api/projects/{project_id}/build_videos")
def api_build_videos(project_id: str):
    proj = load_project(project_id)
    if not proj:
        raise HTTPException(404, "内容计划不存在")

    def _task(progress_cb=None):
        p_now = load_project(project_id)
        report = build_all_videos(p_now, CACHE_DIR / "video_work" / project_id, CACHE_DIR / "video_out" / project_id, progress_cb=progress_cb)
        p_now.setdefault("outputs", {})["video_report"] = report
        p_now["outputs"]["last_video_at"] = int(time.time())
        if p_now.get("status") in ("draft", "producing"):
            p_now["status"] = "pending_review"
        save_project(p_now)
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
            progress_cb=progress_cb,
        )
        p_now.setdefault("outputs", {})["video_report"] = report
        p_now["outputs"]["last_video_at"] = int(time.time())
        if p_now.get("status") in ("draft", "producing"):
            p_now["status"] = "pending_review"
        save_project(p_now)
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
        if not vmap or not Path(vmap.get("cover_9x16", "")).exists():
            if progress_cb:
                progress_cb(5, "自动补渲染视觉静图...")
            vmap = render_all_visuals(p_now, CACHE_DIR / "renders" / project_id)
            p_now.setdefault("outputs", {})["visuals_map"] = vmap
        if not vrep or not Path(vrep.get("main_9x16", {}).get("file", "")).exists():
            raise ValueError("尚未生成视频成品，请先生成视频或运行一键自动流水线。")

        res = export_release_package(p_now, vmap, vrep, CACHE_DIR / "video_work" / project_id, progress_cb=progress_cb)
        p_now["outputs"].update({
            "last_export_at": int(time.time()),
            "export_dir": res["export_dir"],
            "zip_path": res["zip_path"],
            "zip_size_mb": res["zip_size_mb"],
            "draft_dir": res["draft"]["draft_dir"],
            "dashboard_path": res["dashboard_path"],
            "overview_jpg": res["overview_jpg"],
            "check_sheet_jpg": res["check_sheet_jpg"],
            "grok_prompt": res["grok_prompt"],
        })
        if p_now.get("status") in ("draft", "producing", "pending_review"):
            p_now["status"] = "approved"
        save_project(p_now)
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
        p_now = load_project(project_id)
        p_now["status"] = "producing"
        save_project(p_now)

        if not p_now.get("copy", {}).get("yt_title"):
            if progress_cb:
                progress_cb(12, "阶段 1/4：AI 正在自动撰写全平台英文文案...")
            gen = generate_b2b_copy(p_now)
            p_now["copy"].update(gen)
            save_project(p_now)

        if not p_now.get("timeline_clips"):
            clips = list_verified_clips(p_now.get("brand_id", "ironhue"))
            if not clips:
                raise ValueError("时间轴为空且当前品牌尚未收藏干净镜头，请先在素材库截取或收藏镜头。")
            p_now["timeline_clips"] = [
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
            # Auto extract opening action frame as cover if no cover picked
            if not p_now.get("visual_picks", {}).get("cover_bg"):
                still = extract_single_frame(clips[0]["abs_path"], clips[0]["start"] + 0.5, p_now["id"])
                p_now["visual_picks"]["cover_bg"] = str(still)
                p_now["visual_picks"]["yt169_left"] = str(still)
            save_project(p_now)

        if progress_cb:
            progress_cb(30, "阶段 2/4：正在渲染全套社媒封面、图钉与官网规格卡...")
        vmap = render_all_visuals(p_now, CACHE_DIR / "renders" / project_id)
        p_now["outputs"]["visuals_map"] = vmap
        p_now["outputs"]["last_render_at"] = int(time.time())
        save_project(p_now)

        if progress_cb:
            progress_cb(55, "阶段 3/4：正在混剪 3 规格无黑框沉浸视频并执行黑帧体检...")
        vrep = build_all_videos(p_now, CACHE_DIR / "video_work" / project_id, CACHE_DIR / "video_out" / project_id)
        p_now["outputs"]["video_report"] = vrep
        p_now["outputs"]["last_video_at"] = int(time.time())
        save_project(p_now)

        if progress_cb:
            progress_cb(82, "阶段 4/4：正在打包分发 ZIP 与零断链剪映草稿，送入待审核队列...")
        exp = export_release_package(p_now, vmap, vrep, CACHE_DIR / "video_work" / project_id)
        p_now["outputs"].update({
            "last_export_at": int(time.time()),
            "export_dir": exp["export_dir"],
            "zip_path": exp["zip_path"],
            "zip_size_mb": exp["zip_size_mb"],
            "draft_dir": exp["draft"]["draft_dir"],
            "dashboard_path": exp["dashboard_path"],
            "overview_jpg": exp["overview_jpg"],
            "check_sheet_jpg": exp["check_sheet_jpg"],
            "grok_prompt": exp["grok_prompt"],
        })
        p_now["status"] = "pending_review"
        save_project(p_now)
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
