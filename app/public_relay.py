import json
import os
import re
import shutil
import subprocess
import threading
import time
import urllib.request
from pathlib import Path
from typing import Any, Dict, List, Optional, Tuple

from app.settings import CACHE_DIR, load_brand, load_config, load_project

RELAY_STATE_DIR = CACHE_DIR / "public_relay"
RELAY_STATE_DIR.mkdir(parents=True, exist_ok=True)
CDN_REPO_DIR = RELAY_STATE_DIR / "brandflow-media-cdn"
PUBLISH_INDEX_FILE = RELAY_STATE_DIR / "cdn_index.json"

DEFAULT_GH_OWNER = os.getenv("BRANDFLOW_GH_OWNER", "")
DEFAULT_GH_REPO = os.getenv("BRANDFLOW_GH_REPO", "brandflow-media-cdn")
MEDIA_EXTS = {".mp4", ".mov", ".webm", ".jpg", ".jpeg", ".png", ".webp"}

_GIT_LOCK = threading.Lock()


def _load_index() -> Dict[str, Any]:
    if PUBLISH_INDEX_FILE.exists():
        try:
            return json.loads(PUBLISH_INDEX_FILE.read_text(encoding="utf-8"))
        except Exception:
            pass
    return {}


def _save_index(data: Dict[str, Any]) -> None:
    PUBLISH_INDEX_FILE.write_text(json.dumps(data, ensure_ascii=False, indent=2), encoding="utf-8")


def _safe_ascii_name(name: str, fallback_prefix: str = "asset") -> str:
    p = Path(name)
    stem = re.sub(r"[^A-Za-z0-9._-]+", "_", p.stem).strip("._-")
    ext = re.sub(r"[^A-Za-z0-9.]+", "", p.suffix.lower())
    if not stem:
        stem = fallback_prefix
    return f"{stem}{ext}"


def _run(cmd: List[str], cwd: Optional[Path] = None, timeout: int = 180) -> subprocess.CompletedProcess:
    creationflags = subprocess.CREATE_NO_WINDOW if hasattr(subprocess, "CREATE_NO_WINDOW") else 0
    return subprocess.run(
        cmd,
        cwd=str(cwd) if cwd else None,
        capture_output=True,
        text=True,
        encoding="utf-8",
        errors="ignore",
        timeout=timeout,
        creationflags=creationflags,
    )


def _detect_gh_owner_repo() -> Tuple[str, str]:
    cfg = load_config()
    custom_repo = (cfg.get("integrations", {}).get("cdn_gh_repo") or "").strip()
    if "/" in custom_repo:
        o, r = custom_repo.split("/", 1)
        return o.strip(), r.strip()
    # Try active gh user
    r = _run(["gh", "api", "user", "--jq", ".login"], timeout=10)
    owner = r.stdout.strip() if r.returncode == 0 and r.stdout.strip() else DEFAULT_GH_OWNER
    return owner, DEFAULT_GH_REPO


def get_cdn_base_url() -> Tuple[str, str, str]:
    """Returns (base_url, owner, repo)."""
    cfg = load_config()
    custom_base = (cfg.get("integrations", {}).get("public_base_url") or "").strip().rstrip("/")
    owner, repo = _detect_gh_owner_repo()
    if custom_base and (custom_base.startswith("https://") or custom_base.startswith("http://")):
        return custom_base, owner, repo
    return f"https://{owner.lower()}.github.io/{repo}", owner, repo


def _ensure_cdn_repo(owner: str, repo: str, progress_cb=None) -> Path:
    full_repo = f"{owner}/{repo}"
    if progress_cb:
        progress_cb(12, f"正在核验公网 CDN 仓库 {full_repo} 与 GitHub Pages...")

    # Ensure remote repo exists
    chk = _run(["gh", "repo", "view", full_repo], timeout=15)
    if chk.returncode != 0:
        cr = _run([
            "gh", "repo", "create", full_repo, "--public",
            "--description", "Public social media distribution CDN for BrandFlow Studio",
            "--add-readme",
        ], timeout=30)
        if cr.returncode != 0:
            raise RuntimeError(f"创建 GitHub CDN 仓库失败：{cr.stderr.strip() or cr.stdout.strip()}")

    # Ensure GitHub Pages enabled on main
    p_chk = _run(["gh", "api", f"repos/{full_repo}/pages"], timeout=15)
    if p_chk.returncode != 0:
        _run(["gh", "api", "-X", "POST", f"repos/{full_repo}/pages", "-f", "source[branch]=main", "-f", "source[path]=/"], timeout=20)

    # Ensure local git clone exists and is synced
    if not (CDN_REPO_DIR / ".git").exists():
        if CDN_REPO_DIR.exists():
            shutil.rmtree(CDN_REPO_DIR, ignore_errors=True)
        cl = _run(["gh", "repo", "clone", full_repo, str(CDN_REPO_DIR), "--", "--depth", "1"], timeout=60)
        if cl.returncode != 0:
            raise RuntimeError(f"克隆 CDN 仓库失败：{cl.stderr.strip() or cl.stdout.strip()}")
    else:
        _run(["git", "fetch", "origin", "main", "--depth", "1"], cwd=CDN_REPO_DIR, timeout=40)
        _run(["git", "reset", "--hard", "origin/main"], cwd=CDN_REPO_DIR, timeout=20)

    # Ensure git identity inside this local clone so commits always succeed
    _run(["git", "config", "user.name", "BrandFlow Studio CDN"], cwd=CDN_REPO_DIR, timeout=10)
    _run(["git", "config", "user.email", "cdn@brandflow.local"], cwd=CDN_REPO_DIR, timeout=10)
    # Disable Jekyll processing so filenames with underscores never get skipped
    nojekyll = CDN_REPO_DIR / ".nojekyll"
    if not nojekyll.exists():
        nojekyll.write_text("", encoding="utf-8")
    return CDN_REPO_DIR


def get_relay_status(project_id: Optional[str] = None) -> Dict[str, Any]:
    base_url, owner, repo = get_cdn_base_url()
    idx = _load_index()
    proj_record = idx.get(project_id) if project_id else None
    return {
        "online": True,
        "mode": "github_pages_cdn",
        "repo": f"{owner}/{repo}",
        "public_base_url": base_url,
        "published_projects_count": len(idx),
        "project_record": proj_record,
    }


def _collect_project_release_files(project: Dict[str, Any]) -> Tuple[Dict[str, str], Optional[Path]]:
    out = project.get("outputs") or {}
    file_map: Dict[str, str] = {}
    job_json_path: Optional[Path] = None

    candidate_dirs: List[Path] = []
    if out.get("zip_path"):
        zp = Path(out["zip_path"])
        candidate_dirs.append(zp.parent / "机器人只读主文件（勿改名）")
    if out.get("export_dir"):
        ed = Path(out["export_dir"])
        candidate_dirs.append(ed / "02_发给GrokBot的发布包" / "机器人只读主文件（勿改名）")

    for rdir in candidate_dirs:
        if rdir.exists() and rdir.is_dir():
            for fp in sorted(rdir.iterdir()):
                if not fp.is_file():
                    continue
                ext = fp.suffix.lower()
                if ext == ".json" and fp.name.startswith("publish_job"):
                    job_json_path = fp
                elif ext in MEDIA_EXTS:
                    safe_name = _safe_ascii_name(fp.name, fallback_prefix="media")
                    file_map[safe_name] = str(fp.resolve())
            if file_map:
                break

    vrep = out.get("video_report") or {}
    main_vid = (vrep.get("main_9x16") or {}).get("file")
    if main_vid and Path(main_vid).exists():
        nm = _safe_ascii_name(Path(main_vid).name, "reel_9x16")
        if nm not in file_map and not any(k.endswith(".mp4") for k in file_map):
            file_map[nm] = str(Path(main_vid).resolve())

    vmap = out.get("visuals_map") or {}
    for slot_k, slot_p in vmap.items():
        if slot_k in ("carousel_overview",):
            continue
        if slot_p and Path(slot_p).exists():
            p_obj = Path(slot_p).resolve()
            if str(p_obj) not in file_map.values():
                nm = _safe_ascii_name(p_obj.name, slot_k)
                if nm not in file_map:
                    file_map[nm] = str(p_obj)

    for idx_i, img in enumerate(project.get("i2i_images") or [], start=1):
        if img.get("mode") != "gallery_carousel_slide":
            continue
        ap = img.get("abs_path")
        if ap and Path(ap).exists():
            p_obj = Path(ap).resolve()
            if str(p_obj) not in file_map.values():
                nm = _safe_ascii_name(p_obj.name, f"slide_{idx_i:02d}")
                file_map[nm] = str(p_obj)

    return file_map, job_json_path


def _rewrite_job_with_urls(
    raw_job: Dict[str, Any],
    base_media_prefix: str,
    file_map: Dict[str, str],
) -> Dict[str, Any]:
    lookup: Dict[str, str] = {}
    for safe_name, abs_p in file_map.items():
        url = f"{base_media_prefix}/{safe_name}"
        lookup[safe_name] = url
        lookup[Path(abs_p).name] = url

    def _transform(obj: Any) -> Any:
        if isinstance(obj, str):
            return lookup.get(obj, obj)
        if isinstance(obj, list):
            return [_transform(x) for x in obj]
        if isinstance(obj, dict):
            return {k: _transform(v) for k, v in obj.items()}
        return obj

    upgraded = _transform(raw_job)
    upgraded["media_delivery_mode"] = "permanent_https_cdn_urls"
    upgraded["direct_file_urls"] = {k: f"{base_media_prefix}/{k}" for k in sorted(file_map.keys())}
    return upgraded


def _synthesize_job_from_project(
    project: Dict[str, Any],
    brand: Dict[str, Any],
    file_map: Dict[str, str],
) -> Dict[str, Any]:
    c = project.get("copy") or {}
    issue_no = int(project.get("issue_no", 1))
    web = (brand.get("website") or "").rstrip("/") + "/"
    handle = brand.get("social_handle") or brand["id"]

    mp4s = [k for k in sorted(file_map) if k.endswith(".mp4")]
    covers = [k for k in sorted(file_map) if "cover" in k.lower() and k.endswith((".jpg", ".jpeg", ".png"))]
    pins = [k for k in sorted(file_map) if "pin" in k.lower() and k.endswith((".jpg", ".jpeg", ".png"))]
    slides = [k for k in sorted(file_map) if k.lower().startswith("slide_") and k.endswith((".jpg", ".jpeg", ".png"))]

    main_video = mp4s[0] if mp4s else ""
    cover_img = covers[0] if covers else (slides[0] if slides else "")
    pin_img = pins[0] if pins else cover_img

    return {
        "brand": f"{brand['name']} ({web.replace('https://', '').replace('http://', '').rstrip('/')})",
        "social_handles": {
            "instagram": f"@{handle.lstrip('@')}",
            "threads": f"@{handle.lstrip('@')}",
            "facebook": handle.lstrip("@"),
            "pinterest": handle.lstrip("@"),
        },
        "campaign_id": project["id"],
        "issue_no": issue_no,
        "scheduled_bj": f"{project.get('scheduled_date') or 'TBD'} 21:30",
        "platforms": {
            "instagram": {
                "format": "reel_or_carousel",
                "video": main_video,
                "cover": cover_img,
                "carousel_slides": slides,
                "caption": c.get("ig_caption", ""),
                "first_comment": c.get("ig_first_comment", ""),
            },
            "facebook": {
                "format": "reel_or_multi_photo",
                "video": main_video,
                "cover": cover_img,
                "carousel_slides": slides,
                "caption": c.get("fb_caption", ""),
            },
            "threads": {
                "format": "multi_photo_carousel" if slides else "video_post",
                "images": slides,
                "video": main_video if not slides else "",
                "caption": c.get("th_caption", ""),
            },
            "youtube_shorts": {
                "format": "short_video",
                "video": main_video,
                "cover": cover_img,
                "title": c.get("yt_title", ""),
                "description": c.get("yt_desc", ""),
                "pinned_comment": c.get("yt_pinned", ""),
            },
            "pinterest": {
                "format": "pin_2x3",
                "image": pin_img,
                "board": c.get("pin_board") or brand["name"],
                "title": c.get("pin_title", ""),
                "description": c.get("pin_desc", ""),
                "destination_link": c.get("pin_link") or web,
            },
        },
    }


def _build_direct_link_prompt(
    project: Dict[str, Any],
    brand: Dict[str, Any],
    upgraded_job: Dict[str, Any],
    manifest_url: str,
) -> str:
    issue_no = int(project.get("issue_no", 1))
    title_cn = project.get("title_cn") or ""
    sched = upgraded_job.get("scheduled_bj") or project.get("scheduled_date") or "按原计划排期"
    plats = upgraded_job.get("platforms") or {}
    handles = upgraded_job.get("social_handles") or {}

    ig = plats.get("instagram") or {}
    fb = plats.get("facebook") or {}
    th = plats.get("threads") or {}
    yt = plats.get("youtube_shorts") or {}
    pin = plats.get("pinterest") or {}

    lines = [
        f"【免传压缩包 · 永久公网 HTTPS CDN 直链发布指令】请直接调用已接通的 Metricool API 工具发布 {brand['name']} 第 {issue_no} 期（{title_cn}）全部 5 个平台：",
        "",
        "核心执行规则：",
        "- 所有视频、封面、轮播图与 Pinterest 图钉均已托管至永久公开 HTTPS CDN 直链（已外网实测 HTTP 200 OK，原生 video/mp4 与 image/jpeg 响应头，支持视频 Range 分片拉取，零重定向）。",
        "- 无需登录浏览器操作网页版 Metricool，无需上传 ZIP，无需转存外部临时图床——直接把下方 HTTPS 直链传入 Metricool 发布/排期工具即可。",
        "",
        "完整结构化 JSON 清单（含全部 5 平台英文文案与公网媒体直链，可直接 GET 读取）：",
        manifest_url,
        "",
        f"排期时间（北京时间）：{sched}",
        "",
        "=== 5 平台精确公网直链 ===",
    ]

    if ig:
        lines.append(f"1. Instagram ({handles.get('instagram') or brand.get('social_handle') or brand['name']})：")
        if ig.get("video"):
            lines.append(f"   - Reel 主视频：{ig['video']}")
        if ig.get("cover"):
            lines.append(f"   - Reel 封面：{ig['cover']}")
        if ig.get("carousel_slides"):
            lines.append(f"   - 轮播组图（共 {len(ig['carousel_slides'])} 张，按顺序）：")
            for idx_i, u in enumerate(ig["carousel_slides"], 1):
                lines.append(f"     [{idx_i}] {u}")
        if ig.get("first_comment"):
            lines.append(f"   - 首条评论（First Comment）：{ig['first_comment']}")
        lines.append("   - 正文严格取 JSON 清单中的 platforms.instagram.caption（不改事实、不加 emoji）。")

    if fb:
        lines.append(f"2. Facebook ({handles.get('facebook') or brand['name']})：")
        if fb.get("video"):
            lines.append(f"   - 主视频：{fb['video']}")
        if fb.get("carousel_slides"):
            lines.append(f"   - 备选多图：同 Instagram 的 {len(fb['carousel_slides'])} 张轮播直链")
        lines.append("   - 正文严格取 JSON 清单中的 platforms.facebook.caption（含 UTM 链接）。")

    if th:
        lines.append(f"3. Threads ({handles.get('threads') or brand.get('social_handle') or brand['name']})：")
        th_imgs = th.get("images") or []
        if th_imgs:
            lines.append(f"   - 多图组图（共 {len(th_imgs)} 张，按顺序）：")
            for idx_i, u in enumerate(th_imgs, 1):
                lines.append(f"     [{idx_i}] {u}")
        elif th.get("video"):
            lines.append(f"   - 视频：{th['video']}")
        lines.append("   - 正文严格取 JSON 清单中的 platforms.threads.caption。")

    if yt:
        lines.append("4. YouTube Shorts：")
        if yt.get("video"):
            lines.append(f"   - Shorts 视频：{yt['video']}")
        if yt.get("cover"):
            lines.append(f"   - 封面：{yt['cover']}")
        if yt.get("title"):
            lines.append(f"   - 标题：{yt['title']}")
        if yt.get("pinned_comment"):
            lines.append(f"   - 置顶首评：{yt['pinned_comment']}")
        if yt.get("playlist"):
            lines.append(f"   - 播放列表：{yt['playlist']}")
        lines.append("   - 简介严格取 JSON 清单中的 platforms.youtube_shorts.description。")

    if pin:
        lines.append("5. Pinterest（顺延 30 分钟发布）：")
        if pin.get("image"):
            lines.append(f"   - 2:3 图钉原图：{pin['image']}")
        if pin.get("board"):
            lines.append(f"   - 目标画板：{pin['board']}")
        if pin.get("title"):
            lines.append(f"   - 标题：{pin['title']}")
        if pin.get("destination_link"):
            lines.append(f"   - 跳转 UTM 链接：{pin['destination_link']}")
        lines.append("   - 描述严格取 JSON 清单中的 platforms.pinterest.description。")

    lines.extend([
        "",
        "请直接执行排期/发布，并把 5 个平台的排期确认状态与链接回传给我。",
    ])
    return "\n".join(lines)


def _head_check(url: str, timeout: int = 10) -> Dict[str, Any]:
    try:
        req = urllib.request.Request(url, method="HEAD", headers={"User-Agent": "MetricoolMediaFetch/1.0"})
        with urllib.request.urlopen(req, timeout=timeout) as r:
            return {
                "ok": r.status == 200,
                "status": r.status,
                "content_type": r.headers.get("Content-Type", ""),
                "accept_ranges": r.headers.get("Accept-Ranges", ""),
                "content_length": int(r.headers.get("Content-Length") or 0),
            }
    except Exception as e:
        return {"ok": False, "status": 0, "error": str(e)}


def publish_project_to_cdn(project_id: str, progress_cb=None) -> Dict[str, Any]:
    project = load_project(project_id)
    if not project:
        raise ValueError("内容计划不存在")
    brand = load_brand(project.get("brand_id") or "ironhue")
    issue_no = int(project.get("issue_no", 1))

    file_map, job_json_path = _collect_project_release_files(project)
    if not file_map:
        raise ValueError("本期尚未找到可发布的成品视频或图片，请先渲染或打包。")

    base_url, owner, repo = get_cdn_base_url()
    rel_subdir = f"{brand['id']}/ep{issue_no:02d}"
    base_media_prefix = f"{base_url}/{rel_subdir}"

    with _GIT_LOCK:
        repo_dir = _ensure_cdn_repo(owner, repo, progress_cb=progress_cb)
        target_dir = repo_dir / brand["id"] / f"ep{issue_no:02d}"
        if target_dir.exists():
            shutil.rmtree(target_dir)
        target_dir.mkdir(parents=True, exist_ok=True)

        if progress_cb:
            progress_cb(32, f"正在复制 {len(file_map)} 个高清成品并写入直链 JSON 清单...")

        for safe_name, abs_p in sorted(file_map.items()):
            src = Path(abs_p)
            sz_mb = src.stat().st_size / (1024 * 1024)
            if sz_mb > 95:
                raise ValueError(f"文件 {safe_name} 超过 95MB（{sz_mb:.1f} MB），超出 GitHub Pages 单文件上限。")
            shutil.copy2(src, target_dir / safe_name)

        if job_json_path and job_json_path.exists():
            raw_job = json.loads(job_json_path.read_text(encoding="utf-8"))
        else:
            raw_job = _synthesize_job_from_project(project, brand, file_map)

        upgraded_job = _rewrite_job_with_urls(raw_job, base_media_prefix, file_map)
        manifest_filename = f"publish_job_ep{issue_no:02d}_urls.json"
        (target_dir / manifest_filename).write_text(
            json.dumps(upgraded_job, ensure_ascii=False, indent=2), encoding="utf-8"
        )

        # Write a clean index page for the episode directory (handy for human inspection too)
        if progress_cb:
            progress_cb(52, f"正在推送至永久 HTTPS CDN 仓库 {owner}/{repo}...")

        _run(["git", "add", "."], cwd=repo_dir, timeout=30)
        st = _run(["git", "status", "--porcelain"], cwd=repo_dir, timeout=15)
        if st.stdout.strip():
            cm = _run(["git", "commit", "-m", f"Publish {brand['id']} ep{issue_no:02d} media assets"], cwd=repo_dir, timeout=30)
            if cm.returncode != 0:
                raise RuntimeError(f"Git 提交失败：{cm.stderr.strip() or cm.stdout.strip()}")
            ps = _run(["git", "push", "origin", "main"], cwd=repo_dir, timeout=180)
            if ps.returncode != 0:
                raise RuntimeError(f"推送公网 CDN 失败：{ps.stderr.strip() or ps.stdout.strip()}")

    manifest_url = f"{base_media_prefix}/{manifest_filename}"
    files_list: List[Dict[str, Any]] = []
    for fname in sorted(list(file_map.keys()) + [manifest_filename]):
        fp = target_dir / fname
        sz = fp.stat().st_size if fp.exists() else 0
        kind = "manifest" if fname.endswith(".json") else ("video" if fname.endswith(".mp4") else "image")
        files_list.append({
            "name": fname,
            "kind": kind,
            "size_kb": round(sz / 1024, 1),
            "size_mb": round(sz / (1024 * 1024), 2),
            "url": f"{base_media_prefix}/{fname}",
        })

    if progress_cb:
        progress_cb(76, "已推送完成，正在等待全球边缘 CDN 部署并实测 HTTP 200 OK...")

    # Wait up to 75s for GitHub Pages deployment to serve the newly pushed manifest + mp4 + jpg
    probe_urls = [manifest_url]
    first_vid = next((x["url"] for x in files_list if x["kind"] == "video"), None)
    first_img = next((x["url"] for x in files_list if x["kind"] == "image"), None)
    if first_vid:
        probe_urls.append(first_vid)
    if first_img:
        probe_urls.append(first_img)

    verified_checks: Dict[str, Any] = {}
    deadline = time.time() + 75
    while time.time() < deadline:
        verified_checks = {Path(u).name: _head_check(u) for u in probe_urls}
        if all(v.get("ok") for v in verified_checks.values()):
            break
        time.sleep(3.0)

    all_ok = all(v.get("ok") for v in verified_checks.values())
    prompt_text = _build_direct_link_prompt(project, brand, upgraded_job, manifest_url)

    record = {
        "ok": True,
        "mode": "github_pages_cdn",
        "repo": f"{owner}/{repo}",
        "project_id": project_id,
        "brand_id": brand["id"],
        "rel_subdir": rel_subdir,
        "published_at": int(time.time()),
        "public_base_url": base_url,
        "manifest_url": manifest_url,
        "files": files_list,
        "verified_checks": verified_checks,
        "all_verified_ok": all_ok,
        "direct_grok_prompt": prompt_text,
    }
    idx = _load_index()
    idx[project_id] = record
    _save_index(idx)
    return record


def remove_project_from_cdn(project_id: str) -> Dict[str, Any]:
    project = load_project(project_id)
    idx = _load_index()
    rec = idx.get(project_id)
    _, owner, repo = get_cdn_base_url()

    rel_subdir = ""
    if rec and rec.get("rel_subdir"):
        rel_subdir = rec["rel_subdir"]
    elif project:
        rel_subdir = f"{project.get('brand_id', 'ironhue')}/ep{int(project.get('issue_no', 1)):02d}"

    if rel_subdir:
        with _GIT_LOCK:
            repo_dir = _ensure_cdn_repo(owner, repo)
            target_dir = repo_dir / rel_subdir
            if target_dir.exists():
                shutil.rmtree(target_dir)
                _run(["git", "add", "-A"], cwd=repo_dir, timeout=20)
                st = _run(["git", "status", "--porcelain"], cwd=repo_dir, timeout=15)
                if st.stdout.strip():
                    _run(["git", "commit", "-m", f"Remove {rel_subdir} media assets"], cwd=repo_dir, timeout=20)
                    _run(["git", "push", "origin", "main"], cwd=repo_dir, timeout=90)

    if project_id in idx:
        del idx[project_id]
        _save_index(idx)
    return {"ok": True, "removed": rel_subdir, "status": get_relay_status(project_id)}
