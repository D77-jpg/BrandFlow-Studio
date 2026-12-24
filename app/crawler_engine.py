# -*- coding: utf-8 -*-
"""
BrandFlow Studio — Multi-Brand Automated Asset Crawler Engine
Supports:
  1. Shopify /products.json high-res benchmark store harvesting (any Shopify domain!)
  2. Keyword web image search via DuckDuckGo (ddgs) with >=1000px quality gate
  3. YouTube / YouTube Shorts HD video harvesting via yt-dlp + ffprobe (>=720p, <=180s)
  4. Direct URL harvesting (paste any YouTube/Shorts link or Shopify/image URL)
Built-in compliance blacklist filter (reads active Brand Kit exclusions), MD5 + perceptual dHash deduplication,
and optional 1-click Auto-Purify OEM pipeline right after crawling.
"""
from __future__ import annotations

import hashlib
import io
import json
import random
import re
import subprocess
import time
from pathlib import Path
from typing import Any, Callable, Dict, List, Optional
from urllib.parse import urlparse

import requests
from PIL import Image

from app.settings import UPLOADS_DIR, load_brand

USER_AGENTS = [
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
    "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Safari/605.1.15",
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64; rv:133.0) Gecko/20100101 Firefox/133.0",
]

BENCHMARK_STORES = [
    {"domain": "americanbarbell.com", "name": "American Barbell (美系商用标杆 · Shopify)"},
    {"domain": "repfitness.com", "name": "REP Fitness (全线自由重量 · Shopify)"},
    {"domain": "againfaster.com", "name": "Again Faster (竞技缓冲片/壶铃 · Shopify)"},
    {"domain": "primalstrength.com", "name": "Primal Strength (欧系定制商用 · Shopify)"},
    {"domain": "blkboxfitness.com", "name": "BLK BOX (英系商业场馆 · Shopify)"},
    {"domain": "bulldoggear.com", "name": "Bulldog Gear (CrossFit/自由重量 · Shopify)"},
    {"domain": "fringesport.com", "name": "Fringe Sport (缓冲片/杠铃 · Shopify)"},
    {"domain": "troyfitness.com", "name": "Troy Barbell (聚氨酯/包胶哑铃 · Shopify)"},
]

CRAWL_HISTORY_PATH = UPLOADS_DIR.parent / "crawl_history.json"


def _headers(referer: str = "") -> dict[str, str]:
    h = {
        "User-Agent": random.choice(USER_AGENTS),
        "Accept": "text/html,application/xhtml+xml,application/xml;q=0.9,application/json,image/*,*/*;q=0.8",
        "Accept-Language": "en-US,en;q=0.9",
    }
    if referer:
        h["Referer"] = referer
    return h


def _slug(s: str, maxlen: int = 24) -> str:
    v = re.sub(r"[^a-zA-Z0-9_-]+", "_", (s or "item")).strip("_").lower()
    return v[:maxlen] or "item"


def _dhash(im: Image.Image) -> str:
    g = im.convert("L").resize((9, 8), Image.Resampling.LANCZOS)
    px = list(g.getdata())
    bits = []
    for row in range(8):
        for col in range(8):
            bits.append("1" if px[row * 9 + col] > px[row * 9 + col + 1] else "0")
    return f"{int(''.join(bits), 2):016x}"


def _hamming(h1: str, h2: str) -> int:
    try:
        return bin(int(h1, 16) ^ int(h2, 16)).count("1")
    except Exception:
        return 64


def _build_blacklist(brand: Dict[str, Any], extra_excl: str = "") -> List[str]:
    raw = f"{brand.get('exclusions', '')},{extra_excl}"
    return [t.strip().lower() for t in re.split(r"[,，;\n]+", raw) if len(t.strip()) >= 3]


def _hits_blacklist(text: str, blacklist: List[str]) -> Optional[str]:
    low = (text or "").lower()
    for term in blacklist:
        if term in low:
            return term
    return None


def _load_existing_hashes(save_dir: Path) -> tuple[set[str], list[str]]:
    md5s: set[str] = set()
    dhashes: list[str] = []
    if not save_dir.exists():
        return md5s, dhashes
    for f in save_dir.rglob("*"):
        if not f.is_file():
            continue
        if f.suffix.lower() in (".jpg", ".jpeg", ".png", ".webp"):
            try:
                raw = f.read_bytes()
                md5s.add(hashlib.md5(raw).hexdigest())
                with Image.open(io.BytesIO(raw)) as im:
                    dhashes.append(_dhash(im))
            except Exception:
                pass
    return md5s, dhashes


def _download_clean_image(
    url: str,
    save_dir: Path,
    prefix: str,
    min_width: int,
    seen_md5: set[str],
    seen_dhash: list[str],
    referer: str = "",
) -> tuple[Optional[Path], str]:
    try:
        r = requests.get(url, headers=_headers(referer), timeout=18, stream=False)
        if r.status_code != 200:
            return None, f"HTTP {r.status_code}"
        raw = r.content
        if len(raw) < 18_000:
            return None, "文件过小(<18KB)"
        md5 = hashlib.md5(raw).hexdigest()
        if md5 in seen_md5:
            return None, "MD5重复跳过"
        im = Image.open(io.BytesIO(raw)).convert("RGB")
        w, h = im.size
        if w < min_width or h < 450:
            return None, f"分辨率不足({w}x{h})"
        ratio = max(w / max(1, h), h / max(1, w))
        if ratio > 2.6:
            return None, f"异常条幅比例({w}x{h})"
        dh = _dhash(im)
        for old_h in seen_dhash:
            if _hamming(dh, old_h) <= 5:
                return None, "相似图去重跳过"
        seen_md5.add(md5)
        seen_dhash.append(dh)

        save_dir.mkdir(parents=True, exist_ok=True)
        fname = f"{prefix}_{w}x{h}_{md5[:6]}.jpg"
        out_path = save_dir / fname
        im.save(out_path, "JPEG", quality=93, subsampling=0)
        return out_path, "ok"
    except Exception as exc:
        return None, str(exc)[:60]


def _ffprobe_video(path: Path) -> tuple[int, int, float]:
    try:
        out = subprocess.check_output(
            [
                "ffprobe", "-v", "error", "-select_streams", "v:0",
                "-show_entries", "stream=width,height:format=duration",
                "-of", "json", str(path),
            ],
            stderr=subprocess.DEVNULL, timeout=15,
        )
        data = json.loads(out.decode("utf-8", errors="ignore"))
        st = (data.get("streams") or [{}])[0]
        w = int(st.get("width") or 0)
        h = int(st.get("height") or 0)
        dur = float((data.get("format") or {}).get("duration") or 0.0)
        return w, h, dur
    except Exception:
        return 0, 0, 0.0


def load_crawl_history(brand_id: str) -> List[Dict[str, Any]]:
    if not CRAWL_HISTORY_PATH.exists():
        return []
    try:
        items = json.loads(CRAWL_HISTORY_PATH.read_text(encoding="utf-8"))
        return [x for x in items if x.get("brand_id") == brand_id][:20]
    except Exception:
        return []


def _append_crawl_history(record: Dict[str, Any]) -> None:
    items = []
    if CRAWL_HISTORY_PATH.exists():
        try:
            items = json.loads(CRAWL_HISTORY_PATH.read_text(encoding="utf-8"))
        except Exception:
            items = []
    items.insert(0, record)
    CRAWL_HISTORY_PATH.parent.mkdir(parents=True, exist_ok=True)
    CRAWL_HISTORY_PATH.write_text(json.dumps(items[:40], ensure_ascii=False, indent=2), encoding="utf-8")


def run_crawl_job(
    *,
    brand_id: str,
    sku_code: str = "CRAWL",
    source_mode: str = "shopify",      # shopify | web_image | youtube | direct_url
    keywords: str = "",
    domains: Optional[List[str]] = None,
    direct_urls: Optional[List[str]] = None,
    limit: int = 12,
    min_width: int = 1000,
    max_video_sec: int = 120,
    extra_exclusions: str = "",
    progress_cb: Optional[Callable[[int, str], None]] = None,
) -> Dict[str, Any]:
    brand = load_brand(brand_id)
    blacklist = _build_blacklist(brand, extra_exclusions)
    sku_safe = re.sub(r"[^A-Za-z0-9_-]+", "_", (sku_code or "CRAWL").strip()) or "CRAWL"
    save_dir = UPLOADS_DIR / brand_id / f"crawled_{sku_safe}"
    save_dir.mkdir(parents=True, exist_ok=True)

    seen_md5, seen_dhash = _load_existing_hashes(save_dir)
    saved_items: List[Dict[str, Any]] = []
    stats = {"scanned": 0, "saved": 0, "blocked_blacklist": 0, "skipped_quality_or_dup": 0, "errors": 0}
    logs: List[str] = []

    def log(pct: int, msg: str):
        logs.append(msg)
        if progress_cb:
            progress_cb(pct, msg)

    # Derive sensible search terms from SKU if keywords blank
    sku_obj = next((p for p in (brand.get("product_lines") or []) if p.get("code") == sku_code), None)
    kw_list = [k.strip() for k in re.split(r"[\n,;，；]+", keywords or "") if k.strip()]
    if not kw_list and sku_obj:
        kw_list = [sku_obj["name"]]
    if not kw_list:
        kw_list = [brand.get("name") or sku_safe]

    target_limit = max(1, min(40, int(limit or 12)))

    # ==================== MODE 1: SHOPIFY BENCHMARK STORES ====================
    if source_mode == "shopify":
        target_domains = [
            re.sub(r"^https?://", "", d.strip()).split("/")[0].lower()
            for d in (domains or ["americanbarbell.com", "repfitness.com"])
            if d.strip()
        ]
        kw_tokens = [w.lower() for k in kw_list for w in re.split(r"\s+", k) if len(w) >= 3]
        log(8, f"正在连接 {len(target_domains)} 个欧美标杆 Shopify 站点采集高清原图...")

        for d_idx, dom in enumerate(target_domains):
            if len(saved_items) >= target_limit:
                break
            url = f"https://{dom}/products.json?limit=250&page=1"
            log(12 + int(d_idx * 20 / max(1, len(target_domains))), f"探测 {dom}/products.json ...")
            try:
                r = requests.get(url, headers=_headers(f"https://{dom}/"), timeout=16)
                if r.status_code != 200:
                    stats["errors"] += 1
                    logs.append(f"[跳过] {dom} 返回 HTTP {r.status_code}")
                    continue
                products = r.json().get("products") or []
            except Exception as exc:
                stats["errors"] += 1
                logs.append(f"[异常] {dom}: {str(exc)[:60]}")
                continue

            # Rank products: exact all-token match first, then partial token match
            matched_prods = []
            partial_prods = []
            for prod in products:
                title = (prod.get("title") or "").strip()
                ptype = (prod.get("product_type") or "").strip()
                hay = f"{title} {ptype}".lower()
                stats["scanned"] += 1

                bad = _hits_blacklist(hay, blacklist)
                if bad:
                    stats["blocked_blacklist"] += 1
                    continue
                if not kw_tokens:
                    matched_prods.append((prod, title))
                elif all(tok in hay for tok in kw_tokens):
                    matched_prods.append((prod, title))
                elif any(tok in hay for tok in kw_tokens):
                    partial_prods.append((prod, title))

            ordered_prods = matched_prods + partial_prods
            for prod, title in ordered_prods:
                if len(saved_items) >= target_limit:
                    break

                for im_obj in (prod.get("images") or [])[:3]:
                    if len(saved_items) >= target_limit:
                        break
                    src_url = (im_obj.get("src") or "").strip()
                    if not src_url:
                        continue
                    prefix = f"{sku_safe}_{_slug(dom.split('.')[0], 10)}_{_slug(title, 16)}"
                    saved_p, reason = _download_clean_image(
                        src_url, save_dir, prefix, min_width, seen_md5, seen_dhash, referer=f"https://{dom}/"
                    )
                    if saved_p:
                        stats["saved"] += 1
                        saved_items.append({
                            "abs_path": str(saved_p),
                            "file_name": saved_p.name,
                            "media_type": "image",
                            "source": dom,
                            "title": title,
                        })
                        pct = min(92, 25 + int(65 * len(saved_items) / target_limit))
                        log(pct, f"已入库 ({len(saved_items)}/{target_limit})：{saved_p.name}")
                    else:
                        stats["skipped_quality_or_dup"] += 1

    # ==================== MODE 2: KEYWORD WEB IMAGE SEARCH (DDGS) ====================
    elif source_mode == "web_image":
        from ddgs import DDGS

        log(10, f"全网高清图搜索：{', '.join(kw_list)}（画质门禁 ≥{min_width}px + 黑名单过滤）...")
        candidates: List[Dict[str, str]] = []
        with DDGS() as ddgs:
            for q in kw_list[:3]:
                try:
                    res = list(ddgs.images(q, max_results=max(25, target_limit * 3)))
                    for it in res:
                        candidates.append({
                            "url": it.get("image") or "",
                            "title": it.get("title") or q,
                            "source": urlparse(it.get("url") or it.get("image") or "").netloc or "web",
                        })
                except Exception as exc:
                    stats["errors"] += 1
                    logs.append(f"[搜索异常] {q}: {str(exc)[:60]}")

        log(25, f"检索到 {len(candidates)} 张候选图，开始画质清洗、黑名单过滤与去重...")
        for idx, cand in enumerate(candidates):
            if len(saved_items) >= target_limit:
                break
            stats["scanned"] += 1
            bad = _hits_blacklist(f"{cand['title']} {cand['url']}", blacklist)
            if bad:
                stats["blocked_blacklist"] += 1
                continue
            prefix = f"{sku_safe}_{_slug(cand['source'].split('.')[0], 10)}_{idx:02d}"
            saved_p, reason = _download_clean_image(
                cand["url"], save_dir, prefix, min_width, seen_md5, seen_dhash
            )
            if saved_p:
                stats["saved"] += 1
                saved_items.append({
                    "abs_path": str(saved_p),
                    "file_name": saved_p.name,
                    "media_type": "image",
                    "source": cand["source"],
                    "title": cand["title"],
                })
                pct = min(94, 28 + int(66 * len(saved_items) / target_limit))
                log(pct, f"已入库 ({len(saved_items)}/{target_limit})：{saved_p.name}")
            else:
                stats["skipped_quality_or_dup"] += 1

    # ==================== MODE 3: YOUTUBE / SHORTS HD VIDEO HARVESTER ====================
    elif source_mode == "youtube":
        import yt_dlp

        vid_limit = max(1, min(10, target_limit))
        query = kw_list[0]
        log(10, f"YouTube 高清视频检索：{query}（筛选 ≥720p · ≤{max_video_sec}s · 剔除黑名单大器械）...")
        search_opts = {"quiet": True, "no_warnings": True, "extract_flat": True, "skip_download": True}
        entries = []
        with yt_dlp.YoutubeDL(search_opts) as ydl:
            info = ydl.extract_info(f"ytsearch{vid_limit * 4}:{query}", download=False)
            entries = info.get("entries") or []

        for idx, ent in enumerate(entries):
            if len(saved_items) >= vid_limit:
                break
            if not ent:
                continue
            stats["scanned"] += 1
            title = (ent.get("title") or "").strip()
            dur = float(ent.get("duration") or 0)
            vid_url = ent.get("url") or f"https://www.youtube.com/watch?v={ent.get('id')}"
            if not vid_url.startswith("http"):
                vid_url = f"https://www.youtube.com/watch?v={ent.get('id')}"

            bad = _hits_blacklist(title, blacklist)
            if bad:
                stats["blocked_blacklist"] += 1
                continue
            if dur and (dur < 5 or dur > max_video_sec):
                stats["skipped_quality_or_dup"] += 1
                continue

            out_tpl = str(save_dir / f"{sku_safe}_yt_{_slug(title, 18)}_{ent.get('id','')[:6]}.%(ext)s")
            dl_opts = {
                "quiet": True,
                "no_warnings": True,
                "format": "bestvideo[height>=720][height<=1080][ext=mp4]+bestaudio[ext=m4a]/best[height>=720][ext=mp4]/best[ext=mp4]",
                "merge_output_format": "mp4",
                "outtmpl": out_tpl,
                "max_filesize": 80 * 1024 * 1024,
            }
            pct = min(90, 20 + int(68 * len(saved_items) / vid_limit))
            log(pct, f"下载高清视频 ({len(saved_items)+1}/{vid_limit})：{title[:36]}...")
            try:
                with yt_dlp.YoutubeDL(dl_opts) as ydl:
                    info_dl = ydl.extract_info(vid_url, download=True)
                    fpath = Path(ydl.prepare_filename(info_dl)).with_suffix(".mp4")
                if not fpath.exists():
                    continue
                w, h, real_dur = _ffprobe_video(fpath)
                if max(w, h) < 720 or real_dur > max_video_sec + 5:
                    fpath.unlink(missing_ok=True)
                    stats["skipped_quality_or_dup"] += 1
                    continue
                stats["saved"] += 1
                saved_items.append({
                    "abs_path": str(fpath),
                    "file_name": fpath.name,
                    "media_type": "video",
                    "source": "youtube.com",
                    "title": f"{title} ({w}x{h}, {real_dur:.0f}s)",
                })
            except Exception as exc:
                stats["errors"] += 1
                logs.append(f"[视频跳过] {title[:24]}: {str(exc)[:60]}")

    # ==================== MODE 4: DIRECT URL PASTE (YT / IMAGE / SHOPIFY) ====================
    elif source_mode == "direct_url":
        import yt_dlp

        urls = [u.strip() for u in (direct_urls or []) if u.strip().startswith("http")]
        log(10, f"开始直采 {len(urls)} 个指定链接...")
        for idx, u in enumerate(urls[:15]):
            if len(saved_items) >= target_limit:
                break
            stats["scanned"] += 1
            low = u.lower()
            if "youtube.com" in low or "youtu.be" in low:
                out_tpl = str(save_dir / f"{sku_safe}_url_{idx:02d}_%(id)s.%(ext)s")
                dl_opts = {
                    "quiet": True, "no_warnings": True, "noplaylist": True,
                    "format": "bestvideo[height<=1080][ext=mp4]+bestaudio[ext=m4a]/best[ext=mp4]",
                    "merge_output_format": "mp4", "outtmpl": out_tpl,
                }
                try:
                    with yt_dlp.YoutubeDL(dl_opts) as ydl:
                        info_dl = ydl.extract_info(u, download=True)
                        fpath = Path(ydl.prepare_filename(info_dl)).with_suffix(".mp4")
                    if fpath.exists():
                        stats["saved"] += 1
                        saved_items.append({
                            "abs_path": str(fpath), "file_name": fpath.name,
                            "media_type": "video", "source": "direct_url", "title": info_dl.get("title") or fpath.name,
                        })
                except Exception as exc:
                    stats["errors"] += 1
                    logs.append(f"[链接失败] {u}: {str(exc)[:60]}")
            else:
                saved_p, reason = _download_clean_image(
                    u, save_dir, f"{sku_safe}_url_{idx:02d}", max(600, min_width), seen_md5, seen_dhash
                )
                if saved_p:
                    stats["saved"] += 1
                    saved_items.append({
                        "abs_path": str(saved_p), "file_name": saved_p.name,
                        "media_type": "image", "source": urlparse(u).netloc, "title": saved_p.name,
                    })
                else:
                    stats["skipped_quality_or_dup"] += 1
            log(min(94, 20 + int(74 * (idx + 1) / max(1, len(urls)))), f"已处理链接 {idx+1}/{len(urls)}")

    record = {
        "id": f"crawl_{int(time.time())}",
        "brand_id": brand_id,
        "sku_code": sku_safe,
        "source_mode": source_mode,
        "keywords": ", ".join(kw_list),
        "created_at": int(time.time()),
        "stats": stats,
        "items": saved_items,
        "save_dir": str(save_dir),
    }
    _append_crawl_history(record)
    log(100, f"采集完成：成功入库 {stats['saved']} 个（黑名单拦截 {stats['blocked_blacklist']} · 去重/画质筛除 {stats['skipped_quality_or_dup']}）")
    return {**record, "logs": logs[-25:]}
