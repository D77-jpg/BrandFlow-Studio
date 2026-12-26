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
    tmp = PUBLISH_INDEX_FILE.with_suffix(".tmp")
    try:
        tmp.write_text(json.dumps(data, ensure_ascii=False, indent=2), encoding="utf-8")
        tmp.replace(PUBLISH_INDEX_FILE)
    finally:
        tmp.unlink(missing_ok=True)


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


def _checked_git(repo_dir: Path, *args: str, timeout: int = 30):
    result = _run(["git", *args], cwd=repo_dir, timeout=timeout)
    if result.returncode:
        raise RuntimeError(f"Git {args[0]} 未完成，请检查分享服务后重试")
    return result.stdout.strip()


def _sync_release(repo_dir: Path, subdir: str, message: str):
    paths = [subdir]
    if (repo_dir / ".nojekyll").is_file():
        paths.append(".nojekyll")
    _checked_git(repo_dir, "add", "-A", "--", *paths)
    if _checked_git(repo_dir, "status", "--porcelain", "--", *paths):
        _checked_git(repo_dir, "commit", "-m", message, "--", *paths)
        _checked_git(repo_dir, "push", "origin", "main", timeout=180)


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
        origin = _checked_git(CDN_REPO_DIR, "remote", "get-url", "origin").removesuffix(".git")
        if not origin.lower().endswith(("/" + full_repo.lower(), ":" + full_repo.lower())):
            raise ValueError("分享服务与本地记录不一致，请检查 GitHub 账号和仓库")
        _checked_git(CDN_REPO_DIR, "fetch", "origin", "main", "--depth", "1", timeout=40)
        _checked_git(CDN_REPO_DIR, "reset", "--hard", "origin/main", timeout=20)

    # Ensure git identity inside this local clone so commits always succeed
    _run(["git", "config", "user.name", "BrandFlow Studio CDN"], cwd=CDN_REPO_DIR, timeout=10)
    _run(["git", "config", "user.email", "cdn@brandflow.local"], cwd=CDN_REPO_DIR, timeout=10)
    # Disable Jekyll processing so filenames with underscores never get skipped
    nojekyll = CDN_REPO_DIR / ".nojekyll"
    if not nojekyll.exists():
        nojekyll.write_text("", encoding="utf-8")
    return CDN_REPO_DIR


def get_relay_status(project_id: Optional[str] = None) -> Dict[str, Any]:
    # Status is read-only. Keep the local release history accessible when
    # GitHub CLI is missing or its account lookup times out.
    try:
        base_url, owner, repo = get_cdn_base_url()
    except (subprocess.TimeoutExpired, FileNotFoundError):
        base_url, owner, repo = "", "", ""
    idx = _load_index()
    proj_record = idx.get(project_id) if project_id else None
    return {
        "online": bool(owner and repo),
        "mode": "github_pages_cdn",
        "repo": f"{owner}/{repo}" if owner else "",
        "public_base_url": base_url if owner else "",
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
    vertical = next((k for k in covers if "9x16" in k.lower() or "1080x1920" in k.lower()), None)
    ig_clean_cover = next((k for k in covers if "ig_clean" in k.lower() and ("9x16" in k.lower() or "1080x1920" in k.lower())), None)
    cover_img = vertical or (covers[0] if covers else (slides[0] if slides else ""))
    ig_cover_img = ig_clean_cover or cover_img
    pin_img = pins[0] if pins else cover_img
    post_img = next((k for k in sorted(file_map) if "post_4x5" in k.lower()), cover_img)

    job = {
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
                "cover": ig_cover_img,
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
            "linkedin": {
                "format": "image",
                "image": post_img,
                "caption": c.get("li_caption", ""),
                "first_comment": c.get("li_comment", ""),
            },
            "tiktok": {
                "format": "video",
                "video": main_video,
                "caption": c.get("ig_caption", ""),
            },
        },
    }
    return _select_channels(job, brand)


def _select_channels(job: dict, brand: dict) -> dict:
    # A deliberate empty list means manual delivery only.
    active = brand.get("active_platforms", ["instagram", "facebook", "threads", "youtube", "pinterest"])
    keys = {"youtube_shorts" if k == "youtube" else k for k in active}
    filtered = dict(job)
    if "platforms" in job:
        filtered["platforms"] = {k: v for k, v in job["platforms"].items() if k in keys}
    if "posts" in job:
        filtered["posts"] = [item for item in job["posts"] if item.get("platform") in active]
        filtered["active_platforms"] = [item["platform"] for item in filtered["posts"]]
        filtered["skipped_platforms"] = brand.get("skipped_platforms", [])
    return filtered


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

    posts = upgraded_job.get("posts") or []
    count = len(plats) or len(posts)
    if not count:
        return "本期未选择分发渠道。请仅核对素材，不要发布或排期。"
    lines = [
        f"请通过 Metricool 为 {brand['name']} 第 {issue_no} 期（{title_cn}）安排发布，仅限清单中的 {count} 个平台。",
        "请先核对账号和素材链接。缺少素材、文案或排期时间时请先向我确认。",
        "按清单里的原文发布，保留首评和链接。",
        manifest_url,
        f"排期时间（北京时间）为 {sched}",
        "",
    ]
    if not plats:
        lines.extend(f"· {post['platform']}" for post in posts)

    if ig:
        lines.append(f"· Instagram ({handles.get('instagram') or brand.get('social_handle') or brand['name']})：")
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
        lines.append(f"· Facebook ({handles.get('facebook') or brand['name']})：")
        if fb.get("video"):
            lines.append(f"   - 主视频：{fb['video']}")
        if fb.get("carousel_slides"):
            lines.append(f"   - 备选多图：见清单中的 platforms.facebook.carousel_slides")
        lines.append("   - 正文严格取 JSON 清单中的 platforms.facebook.caption（含 UTM 链接）。")

    if th:
        lines.append(f"· Threads ({handles.get('threads') or brand.get('social_handle') or brand['name']})：")
        th_imgs = th.get("images") or []
        if th_imgs:
            lines.append(f"   - 多图组图（共 {len(th_imgs)} 张，按顺序）：")
            for idx_i, u in enumerate(th_imgs, 1):
                lines.append(f"     [{idx_i}] {u}")
        elif th.get("video"):
            lines.append(f"   - 视频：{th['video']}")
        lines.append("   - 正文严格取 JSON 清单中的 platforms.threads.caption。")

    if yt:
        lines.append("· YouTube Shorts：")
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
        lines.append("· Pinterest（顺延 30 分钟发布）：")
        if pin.get("image"):
            lines.append(f"   - 2:3 图钉原图：{pin['image']}")
        if pin.get("board"):
            lines.append(f"   - 目标画板：{pin['board']}")
        if pin.get("title"):
            lines.append(f"   - 标题：{pin['title']}")
        if pin.get("destination_link"):
            lines.append(f"   - 跳转 UTM 链接：{pin['destination_link']}")
        lines.append("   - 描述严格取 JSON 清单中的 platforms.pinterest.description。")

    for key, name in (("linkedin", "LinkedIn"), ("tiktok", "TikTok")):
        if key in plats:
            lines.append(f"· {name} 请使用清单中 platforms.{key} 的素材和文案。")

    lines.append("完成后请回传各平台的排期状态和帖子链接。")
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
    # Serialize through verification and index update, including concurrent removal.
    with _GIT_LOCK:
        return _publish_project(project_id, progress_cb)


def _publish_project(project_id: str, progress_cb=None) -> Dict[str, Any]:
    project = load_project(project_id)
    if not project:
        raise ValueError("内容计划不存在")
    brand = load_brand(project.get("brand_id") or "ironhue")
    issue_no = int(project.get("issue_no", 1))

    file_map, job_json_path = _collect_project_release_files(project)
    if not file_map:
        raise ValueError("本期尚未找到可发布的成品视频或图片，请先渲染或打包。")

    base_url, owner, repo = get_cdn_base_url()
    index = _load_index()
    previous = index.get(project_id, {})
    if previous.get("repo") and previous["repo"] != f"{owner}/{repo}":
        raise ValueError("分享服务与原链接不一致，请检查 GitHub 账号和仓库")
    repo_dir = _ensure_cdn_repo(owner, repo, progress_cb=progress_cb)
    subdir = f"{brand['id']}/ep{issue_no:02d}"
    rel_subdir = previous.get("rel_subdir") or subdir
    used = {rec.get("rel_subdir") for pid, rec in index.items() if pid != project_id}
    if rel_subdir in used or (not previous and (repo_dir / rel_subdir).exists()):
        rel_subdir = f"{subdir}_{_safe_ascii_name(project_id)}"
        if rel_subdir in used or (repo_dir / rel_subdir).exists():
            raise ValueError("分享目录已被其他计划使用，请检查期号")
    target_dir = (repo_dir / rel_subdir).resolve()
    if target_dir.parent != (repo_dir / brand["id"]).resolve() or not target_dir.is_relative_to(repo_dir.resolve()):
        raise ValueError("分享目录与品牌不一致")
    base_media_prefix = f"{base_url}/{rel_subdir}"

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
        raw_job = _select_channels(json.loads(job_json_path.read_text(encoding="utf-8")), brand)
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

    _sync_release(repo_dir, rel_subdir, f"Publish {brand['id']} ep{issue_no:02d} media assets")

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
    with _GIT_LOCK:
        idx = _load_index()
        rec = idx.get(project_id) or {}
        rel_subdir = rec.get("rel_subdir")
        if not rel_subdir:
            raise ValueError("找不到原分享记录，无法确认链接是否已撤下")
        if any(other.get("rel_subdir") == rel_subdir for pid, other in idx.items() if pid != project_id):
            raise ValueError("该链接还被其他计划使用，请先检查期号")
        _, owner, repo = get_cdn_base_url()
        if rec.get("repo") and rec["repo"] != f"{owner}/{repo}":
            raise ValueError("分享服务与原链接不一致，请检查 GitHub 账号和仓库")
        repo_dir = _ensure_cdn_repo(owner, repo)
        target_dir = (repo_dir / rel_subdir).resolve()
        if (not target_dir.is_relative_to(repo_dir.resolve()) or not rec.get("brand_id")
                or target_dir.parent != (repo_dir / rec["brand_id"]).resolve()):
            raise ValueError("分享目录与品牌不一致")
        if target_dir.exists():
            shutil.rmtree(target_dir)
            _sync_release(repo_dir, rel_subdir, f"Remove {rel_subdir} media assets")
        del idx[project_id]
        _save_index(idx)
    return {"ok": True, "removed": rel_subdir, "status": get_relay_status(project_id)}
