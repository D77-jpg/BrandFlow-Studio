import csv
import hashlib
import subprocess
from pathlib import Path
from typing import Any, Dict, List, Tuple
from PIL import Image

from app.settings import STRIPS_DIR, THUMBS_DIR, UPLOADS_DIR, load_brand

_INDEX_CACHE: Dict[str, Tuple[float, List[Dict[str, Any]]]] = {}


def _probe_duration(video_path: Path) -> float:
    try:
        out = subprocess.check_output(
            [
                "ffprobe", "-v", "error",
                "-show_entries", "format=duration",
                "-of", "default=noprint_wrappers=1:nokey=1",
                str(video_path),
            ],
            stderr=subprocess.DEVNULL,
            text=True,
            timeout=10,
        ).strip()
        return round(float(out), 2)
    except Exception:
        return 0.0


def invalidate_vault_cache(brand_id: str = ""):
    if brand_id:
        _INDEX_CACHE.pop(brand_id, None)
    else:
        _INDEX_CACHE.clear()


def load_vault_index(brand_id: str = "ironhue", force_reload: bool = False) -> List[Dict[str, Any]]:
    brand = load_brand(brand_id)
    csv_str = brand.get("paths", {}).get("manifest_csv") or ""
    vault_str = brand.get("paths", {}).get("vault_root") or ""
    csv_path = Path(csv_str) if csv_str else None
    vault_root = Path(vault_str) if vault_str else None
    upload_dir = UPLOADS_DIR / brand_id
    upload_dir.mkdir(parents=True, exist_ok=True)

    # Track mtime across manifest + uploads folder + vault_root so additions/deletions reflect immediately
    sig_parts = [
        csv_path.stat().st_mtime if (csv_path and csv_path.exists()) else 0.0,
        upload_dir.stat().st_mtime,
        vault_root.stat().st_mtime if (vault_root and vault_root.exists()) else 0.0,
    ]
    for sub in upload_dir.rglob("*"):
        if sub.is_dir():
            sig_parts.append(sub.stat().st_mtime)
    if vault_root and vault_root.exists() and not (csv_path and csv_path.exists()):
        for sub in vault_root.rglob("*"):
            if sub.is_dir():
                sig_parts.append(sub.stat().st_mtime)
    sig = sum(sig_parts)

    if not force_reload and brand_id in _INDEX_CACHE and _INDEX_CACHE[brand_id][0] == sig:
        return [x for x in _INDEX_CACHE[brand_id][1] if Path(x["abs_path"]).exists()]

    rows: List[Dict[str, Any]] = []
    seen_paths = set()

    # 1. Local operator-uploaded files (phone factory clips / sample photos) ALWAYS listed first!
    for full in sorted(upload_dir.rglob("*"), key=lambda x: x.stat().st_mtime, reverse=True):
        if not full.is_file():
            continue
        ext = full.suffix.lower()
        if ext not in {".jpg", ".jpeg", ".png", ".webp", ".mp4", ".mov", ".webm"}:
            continue
        seen_paths.add(str(full).lower())
        mtype = "video" if ext in {".mp4", ".mov", ".webm"} else "image"
        sku_guess = full.parent.name if full.parent != upload_dir else "UPLOAD"
        rows.append({
            "asset_id": f"UP-{full.stem[:24]}",
            "sku_code": sku_guess,
            "sku_name": "Uploaded Media",
            "sku_cn": "本地实拍上传",
            "category": "本地上传素材",
            "media_type": mtype,
            "file_name": full.name,
            "source_domain": "local_upload",
            "is_upload": True,
            "width": 0,
            "height": 0,
            "duration": 0.0,
            "abs_path": str(full),
            "rel_path": f"uploads/{brand_id}/{full.name}",
        })

    # 2. Structured Manifest CSV (if configured for this brand)
    if csv_path and csv_path.exists() and vault_root and vault_root.exists():
        with csv_path.open("r", encoding="utf-8-sig", newline="") as f:
            reader = csv.DictReader(f)
            for row in reader:
                rel = (row.get("relative_path") or "").replace("/", "\\")
                full = vault_root / rel
                if not full.exists() or str(full).lower() in seen_paths:
                    continue
                seen_paths.add(str(full).lower())
                mtype = (row.get("media_type") or "").lower()
                if mtype not in ("image", "video"):
                    mtype = "video" if full.suffix.lower() in {".mp4", ".mov", ".webm"} else "image"
                rows.append({
                    "asset_id": row.get("asset_id") or full.stem,
                    "sku_code": row.get("sku_line_code") or "OTHER",
                    "sku_name": row.get("sku_line_name") or "",
                    "sku_cn": row.get("sku_line_name_cn") or "",
                    "category": row.get("category_folder") or "",
                    "media_type": mtype,
                    "file_name": full.name,
                    "source_domain": row.get("source_domain") or "",
                    "is_upload": False,
                    "width": int(float(row.get("width") or 0)),
                    "height": int(float(row.get("height") or 0)),
                    "duration": float(row.get("duration_sec") or 0) if row.get("duration_sec") else 0.0,
                    "abs_path": str(full),
                    "rel_path": rel.replace("\\", "/"),
                })

    # 3. Trust refs or general vault folder scan (for new brands without CSV)
    if vault_root and vault_root.exists():
        scan_root = vault_root / "00_B2B_Trust_Refs_信任背书参考" if (vault_root / "00_B2B_Trust_Refs_信任背书参考").exists() else vault_root
        brand_lines = brand.get("product_lines") or []
        if scan_root != upload_dir:
            for full in sorted(scan_root.rglob("*")):
                if not full.is_file():
                    continue
                ext = full.suffix.lower()
                if ext not in {".jpg", ".jpeg", ".png", ".webp", ".mp4", ".mov", ".webm"}:
                    continue
                if str(full).lower() in seen_paths:
                    continue
                seen_paths.add(str(full).lower())
                mtype = "video" if ext in {".mp4", ".mov", ".webm"} else "image"
                rel = str(full.relative_to(vault_root))
                parent_nm = full.parent.name
                matched_line = next((pl for pl in brand_lines if parent_nm.upper().startswith(pl["code"].upper())), None)
                rows.append({
                    "asset_id": full.stem[:32],
                    "sku_code": matched_line["code"] if matched_line else ("TR-MFG" if "Trust_Refs" in str(scan_root) else "VAULT"),
                    "sku_name": matched_line["name"] if matched_line else "Brand Real Media",
                    "sku_cn": matched_line["cn"] if matched_line else "品牌实拍素材",
                    "category": parent_nm,
                    "media_type": mtype,
                    "file_name": full.name,
                    "source_domain": "official_site",
                    "is_upload": False,
                    "width": 0,
                    "height": 0,
                    "duration": 0.0,
                    "abs_path": str(full),
                    "rel_path": rel.replace("\\", "/"),
                })

    _INDEX_CACHE[brand_id] = (sig, rows)
    return rows


def query_vault(
    brand_id: str = "ironhue",
    sku_code: str = "",
    media_type: str = "",
    source_scope: str = "all",
    q: str = "",
    page: int = 1,
    page_size: int = 32,
) -> Dict[str, Any]:
    items = load_vault_index(brand_id=brand_id)
    sku_u = sku_code.strip().upper()
    mtype_l = media_type.strip().lower()
    scope_l = source_scope.strip().lower()
    q_l = q.strip().lower()

    filtered = []
    for it in items:
        if scope_l == "upload" and not it.get("is_upload"):
            continue
        if scope_l == "vault" and it.get("is_upload"):
            continue
        if sku_u and sku_u != "ALL":
            # The live collection queue requests the exact directory, but the
            # product filter must include both uploads and collected files.
            code = it["sku_code"].upper()
            product = code.removeprefix("CRAWLED_") if it.get("is_upload") else code
            if sku_u == "TR-MFG":
                if not (product.startswith("TR") or "00_B2B_Trust_Refs" in it["rel_path"]):
                    continue
            elif sku_u not in (code, product):
                continue
        if mtype_l and mtype_l != "all" and it["media_type"] != mtype_l:
            continue
        if q_l:
            hay = f"{it['asset_id']} {it['file_name']} {it['sku_code']} {it['sku_name']} {it['sku_cn']} {it['source_domain']} {it['category']}".lower()
            if q_l not in hay:
                continue
        filtered.append(it)

    total = len(filtered)
    start = max(0, (page - 1) * page_size)
    end = start + page_size
    return {
        "total": total,
        "page": page,
        "page_size": page_size,
        "items": filtered[start:end],
    }


def get_or_create_thumb(abs_path: str, size: int = 360) -> Path:
    src = Path(abs_path)
    key = hashlib.md5(f"{src}|{src.stat().st_mtime}|{size}".encode("utf-8")).hexdigest()
    out = THUMBS_DIR / f"{key}.jpg"
    if out.exists():
        return out

    ext = src.suffix.lower()
    if ext in {".mp4", ".mov", ".webm"}:
        tmp = THUMBS_DIR / f"_{key}_raw.jpg"
        dur = _probe_duration(src)
        seek = min(1.5, max(0.1, dur * 0.2)) if dur > 0 else 0.5
        subprocess.run(
            ["ffmpeg", "-y", "-ss", f"{seek:.2f}", "-i", str(src), "-frames:v", "1", "-q:v", "4", str(tmp)],
            stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL,
        )
        if not tmp.exists():
            subprocess.run(
                ["ffmpeg", "-y", "-i", str(src), "-frames:v", "1", "-q:v", "4", str(tmp)],
                stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL,
            )
        if tmp.exists():
            im = Image.open(tmp).convert("RGB")
            im.thumbnail((size, size))
            im.save(out, "JPEG", quality=82)
            tmp.unlink(missing_ok=True)
            return out
    else:
        im = Image.open(src).convert("RGB")
        im.thumbnail((size, size))
        im.save(out, "JPEG", quality=82)
        return out

    Image.new("RGB", (320, 180), (28, 31, 37)).save(out, "JPEG", quality=80)
    return out


def extract_video_filmstrip(abs_path: str, max_frames: int = 16) -> Dict[str, Any]:
    src = Path(abs_path)
    dur = _probe_duration(src)
    if dur <= 0:
        dur = 10.0

    key = hashlib.md5(f"{src}|{src.stat().st_mtime}|{max_frames}".encode("utf-8")).hexdigest()
    strip_dir = STRIPS_DIR / key
    strip_dir.mkdir(parents=True, exist_ok=True)

    count = min(max_frames, max(6, int(dur) if dur <= max_frames else max_frames))
    step = dur / count
    frames = []
    for i in range(count):
        ts = round(min(max(0.1, i * step + step * 0.25), max(0.1, dur - 0.15)), 2)
        out = strip_dir / f"f_{i:02d}_{int(ts*100)}.jpg"
        if not out.exists():
            subprocess.run(
                [
                    "ffmpeg", "-y", "-ss", f"{ts:.2f}", "-i", str(src),
                    "-frames:v", "1", "-vf", "scale=320:-2", "-q:v", "4", str(out),
                ],
                stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL,
            )
        if out.exists():
            frames.append({
                "index": i,
                "ts": ts,
                "rel_cache": f"strips/{key}/{out.name}",
            })
    return {
        "abs_path": str(src),
        "file_name": src.name,
        "duration": dur,
        "frames": frames,
    }


def extract_single_frame(abs_path: str, ts: float, tag: str = "frame") -> Path:
    src = Path(abs_path)
    key = hashlib.md5(f"{src}|{ts:.2f}|{tag}".encode("utf-8")).hexdigest()[:12]
    out = STRIPS_DIR / f"still_{tag}_{key}.jpg"
    if not out.exists():
        subprocess.run(
            ["ffmpeg", "-y", "-ss", f"{ts:.2f}", "-i", str(src), "-frames:v", "1", "-q:v", "2", str(out)],
            check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL,
        )
    return out
