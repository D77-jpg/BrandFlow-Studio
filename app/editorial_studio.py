# -*- coding: utf-8 -*-
"""
BrandFlow Studio v3.2 — Editorial Minimal, Moodboard Collage & IG Highlights Kit Engine.
Zero external API dependencies: pure Pillow + Playwright pixel-accurate rendering.
"""
from __future__ import annotations

import base64
import html as html_lib
import re
import time
import uuid
import zipfile
from pathlib import Path
from typing import Any, Dict, List, Optional, Tuple

from PIL import Image, ImageOps
from playwright.sync_api import sync_playwright

from app.photo_retouch import COLOR_GRADE_PRESETS, _apply_photo_grade
from app.settings import I2I_DIR, _extract_brand_mark_svg, get_brand_svgs, load_brand

AESTHETIC_PRESETS: List[Dict[str, Any]] = [
    {
        "id": "editorial_minimal",
        "name": "极简画报（静奢风）",
        "desc": "对标欧美极简精品品牌主页：IG 封面与首图纯净无广告壳，仅保留自然光摄影或极轻居中字标，参数放后页与正文。",
        "recommended_for": ["luxury_packaging", "art_studio", "fashion", "beauty", "home"],
    },
    {
        "id": "studio_proof",
        "name": "纪实工程（强信息风）",
        "desc": "高对比标题、品牌强调色块与技术参数直出，适合重工业验厂、YouTube Shorts 与 Pinterest 搜索转化。",
        "recommended_for": ["fitness_oem", "industrial", "hardware"],
    },
    {
        "id": "editorial_card",
        "name": "轻盈公告卡",
        "desc": "无框居中细衬线文字搭配柔和暗角，适合节日问候、展会预告或档期通知，不破坏主页网格统一感。",
        "recommended_for": ["seasonal", "announcement"],
    },
]

DEFAULT_HIGHLIGHTS_BY_INDUSTRY: Dict[str, List[str]] = {
    "luxury_packaging": ["Workshop", "Pouches", "Rigid Boxes", "Color Match", "MOQ 100", "Clients"],
    "art_studio": ["Studio", "Painters", "Plein Air", "Originals", "Custom", "Crating"],
    "fitness_oem": ["Factory", "Urethane", "Plates", "Dumbbells", "OEM Logo", "Shipping"],
}


def get_brand_default_aesthetic(brand: Dict[str, Any]) -> str:
    explicit = (brand.get("aesthetic_preset") or "").strip()
    if explicit in {p["id"] for p in AESTHETIC_PRESETS}:
        return explicit
    ind = (brand.get("industry") or "").lower()
    if ind in ("luxury_packaging", "art_studio", "fashion", "beauty", "home"):
        return "editorial_minimal"
    return "studio_proof"


def _safe_file_stem(name: str) -> str:
    cleaned = re.sub(r"[^A-Za-z0-9\u4e00-\u9fff_-]+", "_", (name or "").strip()).strip("_")
    return cleaned[:40] or "item"


def _cover_crop(im: Image.Image, target_w: int, target_h: int) -> Image.Image:
    return ImageOps.fit(im.convert("RGB"), (target_w, target_h), method=Image.Resampling.LANCZOS, centering=(0.5, 0.5))


def _hex_to_rgb(hx: str, fallback: Tuple[int, int, int] = (248, 247, 244)) -> Tuple[int, int, int]:
    h = (hx or "").lstrip("#").strip()
    if len(h) != 6:
        return fallback
    try:
        return (int(h[0:2], 16), int(h[2:4], 16), int(h[4:6], 16))
    except ValueError:
        return fallback


def _resolve_grade_params(grade_preset: str) -> Optional[Dict[str, float]]:
    if not grade_preset or grade_preset == "original":
        return None
    for p in COLOR_GRADE_PRESETS:
        if p["id"] == grade_preset:
            return {
                "brightness": float(p.get("brightness", 1.0)),
                "contrast": float(p.get("contrast", 1.0)),
                "saturation": float(p.get("saturation", 1.0)),
                "sharpness": float(p.get("sharpness", 1.05)),
                "warmth": float(p.get("warmth", 0.0)),
            }
    return None


def build_moodboard_collage(
    brand_id: str,
    image_paths: List[str],
    *,
    project_id: str = "shared",
    layout: str = "3x3",
    ratio: str = "4:5",
    gap_px: int = 10,
    outer_pad_px: int = 0,
    bg_color: str = "#F7F6F2",
    grade_preset: str = "original",
    center_mark: bool = False,
    label: str = "",
) -> Dict[str, Any]:
    """
    Build a high-resolution editorial Moodboard / Texture Collage (inspired by @bluesportswear 3x3 grids).
    Supported layouts:
      - '3x3': 9-tile grid (repeats gracefully if fewer than 9 supplied, minimum 2)
      - '2x2': 4-tile grid
      - '1+2': editorial asymmetric 3-tile grid (left tall hero + right 2 stacked macro shots)
      - '2x3': 6-tile grid
    """
    valid_paths = [Path(p) for p in image_paths if p and Path(p).is_file()]
    if len(valid_paths) < 2:
        raise ValueError("请至少选择 2 张图片再生成材质情绪板。")

    brand = load_brand(brand_id)
    if ratio == "1:1":
        W, H = 1080, 1080
    elif ratio == "9:16":
        W, H = 1080, 1920
    else:
        W, H = 1080, 1350

    gap = max(0, min(32, int(gap_px)))
    pad = max(0, min(64, int(outer_pad_px)))
    bg_rgb = _hex_to_rgb(bg_color, (247, 246, 242))
    grade_params = _resolve_grade_params(grade_preset)

    canvas = Image.new("RGB", (W, H), bg_rgb)
    inner_w = W - 2 * pad
    inner_h = H - 2 * pad

    def load_tile(p: Path, tw: int, th: int) -> Image.Image:
        im = Image.open(p).convert("RGB")
        if grade_params:
            im = _apply_photo_grade(im, flip_h=False, **grade_params)
        return _cover_crop(im, tw, th)

    rects: List[Tuple[int, int, int, int]] = []
    if layout == "2x2":
        cols, rows = 2, 2
        cw = (inner_w - gap * (cols - 1)) // cols
        ch = (inner_h - gap * (rows - 1)) // rows
        for r in range(rows):
            for c in range(cols):
                x = pad + c * (cw + gap)
                y = pad + r * (ch + gap)
                tw = (pad + inner_w - x) if c == cols - 1 else cw
                th = (pad + inner_h - y) if r == rows - 1 else ch
                rects.append((x, y, tw, th))
    elif layout == "2x3":
        cols, rows = 2, 3
        cw = (inner_w - gap * (cols - 1)) // cols
        ch = (inner_h - gap * (rows - 1)) // rows
        for r in range(rows):
            for c in range(cols):
                x = pad + c * (cw + gap)
                y = pad + r * (ch + gap)
                tw = (pad + inner_w - x) if c == cols - 1 else cw
                th = (pad + inner_h - y) if r == rows - 1 else ch
                rects.append((x, y, tw, th))
    elif layout == "1+2":
        left_w = int(round((inner_w - gap) * 0.56))
        right_w = inner_w - gap - left_w
        top_h = (inner_h - gap) // 2
        bot_h = inner_h - gap - top_h
        rects = [
            (pad, pad, left_w, inner_h),
            (pad + left_w + gap, pad, right_w, top_h),
            (pad + left_w + gap, pad + top_h + gap, right_w, bot_h),
        ]
    else:
        # Default 3x3 grid
        layout = "3x3"
        cols, rows = 3, 3
        cw = (inner_w - gap * (cols - 1)) // cols
        ch = (inner_h - gap * (rows - 1)) // rows
        for r in range(rows):
            for c in range(cols):
                x = pad + c * (cw + gap)
                y = pad + r * (ch + gap)
                tw = (pad + inner_w - x) if c == cols - 1 else cw
                th = (pad + inner_h - y) if r == rows - 1 else ch
                rects.append((x, y, tw, th))

    for idx, (x, y, tw, th) in enumerate(rects):
        src_p = valid_paths[idx % len(valid_paths)]
        tile = load_tile(src_p, tw, th)
        canvas.paste(tile, (x, y))

    # Save inside brand output folder if available, else BrandFlow_Studio I2I_DIR (always workspace-allowed!)
    out_root = Path(brand.get("paths", {}).get("output_root") or "")
    if out_root and out_root.parent.exists():
        save_dir = out_root / "00_情绪板与视觉资产"
    else:
        save_dir = I2I_DIR / project_id
    save_dir.mkdir(parents=True, exist_ok=True)

    uid = uuid.uuid4().hex[:8]
    out_path = save_dir / f"moodboard_{brand_id}_{layout}_{uid}.jpg"
    canvas.save(out_path, "JPEG", quality=94, subsampling=0)

    # Optional subtle center brand wordmark overlay (like @bluesportswear minimal editorial)
    if center_mark:
        svgs = get_brand_svgs(brand_id)
        logo_white = svgs.get("white") or ""
        if logo_white:
            b64 = "data:image/jpeg;base64," + base64.b64encode(out_path.read_bytes()).decode("ascii")
            html_str = f"""<!doctype html><html><head><meta charset="utf-8"><style>
            *{{box-sizing:border-box;margin:0;padding:0}}
            body{{width:{W}px;height:{H}px;overflow:hidden;position:relative;background:#111}}
            .bg{{position:absolute;inset:0;background:url('{b64}') center/cover no-repeat}}
            .scrim{{position:absolute;inset:0;background:radial-gradient(circle at 50% 50%,rgba(16,18,22,0.32) 0%,rgba(16,18,22,0) 56%)}}
            .mark{{position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);width:{int(W * 0.30)}px;opacity:0.94;filter:drop-shadow(0 6px 22px rgba(0,0,0,0.45))}}
            .mark svg{{display:block;width:100%;height:auto}}
            </style></head><body><div class="bg"></div><div class="scrim"></div><div class="mark">{logo_white}</div></body></html>"""
            with sync_playwright() as p:
                browser = p.chromium.launch(headless=True)
                page = browser.new_page(viewport={"width": W, "height": H}, device_scale_factor=1)
                page.set_content(html_str, wait_until="load")
                tmp_png = save_dir / f"_tmp_mb_{uid}.png"
                page.screenshot(path=str(tmp_png), full_page=False)
                page.close()
                browser.close()
            Image.open(tmp_png).convert("RGB").save(out_path, "JPEG", quality=94, subsampling=0)
            tmp_png.unlink(missing_ok=True)

    return {
        "id": f"mb_{uid}",
        "label": (label or f"材质情绪板 ({layout} · {len(valid_paths)}图)").strip(),
        "mode": "gallery_carousel_slide",
        "layout": layout,
        "ratio": ratio,
        "grade_preset": grade_preset,
        "source_path": str(valid_paths[0]),
        "abs_path": str(out_path),
        "width": W,
        "height": H,
        "size_kb": round(out_path.stat().st_size / 1024, 1),
        "created_at": int(time.time()),
    }


def generate_highlights_kit(
    brand_id: str,
    titles: Optional[List[str]] = None,
    *,
    style: str = "minimal_light",
    progress_cb=None,
) -> Dict[str, Any]:
    """
    Generate a unified Instagram Profile Avatar + 6-8 Highlights Circular Covers Kit + ZIP.
    Inspired by @bluesportswear's clean, cohesive magazine-index highlight covers.
    Styles:
      - 'minimal_light': Crisp white/ivory card with dark official logo mark & fine serif title
      - 'warm_linen': Soft warm linen/oatmeal background with subtle hairline ring & brand accent
      - 'quiet_dark': Matte obsidian dark luxury background with white official mark & gold/accent line
    """
    brand = load_brand(brand_id)
    theme = brand.get("theme") or {}
    dark_hex = theme.get("primary_dark") or "#17191D"
    accent_hex = theme.get("accent_color") or "#C79D56"
    bname = brand.get("name") or brand_id.upper()
    svgs = get_brand_svgs(brand_id)
    mark_svg = _extract_brand_mark_svg(brand) or svgs.get("dark") or svgs.get("white") or ""

    clean_titles = [t.strip() for t in (titles or []) if t and t.strip()]
    if not clean_titles:
        ind = (brand.get("industry") or "").lower()
        clean_titles = list(DEFAULT_HIGHLIGHTS_BY_INDUSTRY.get(ind, ["Factory", "Craft", "Collection", "Custom", "Quality", "Contact"]))
    clean_titles = clean_titles[:10]

    out_root = Path(brand.get("paths", {}).get("output_root") or (I2I_DIR / brand_id))
    kit_dir = out_root / "00_品牌主页视觉套件" / f"IG_Highlights_{style}"
    kit_dir.mkdir(parents=True, exist_ok=True)

    if style == "quiet_dark":
        bg_css = f"radial-gradient(circle at 50% 35%, #232731 0%, {dark_hex} 100%)"
        fg_css = "#FFFFFF"
        sub_css = "rgba(255,255,255,0.68)"
        ring_css = "rgba(255,255,255,0.16)"
        logo_for_card = svgs.get("white") or mark_svg
        mark_filter = ""
    elif style == "warm_linen":
        bg_css = "radial-gradient(circle at 50% 35%, #FAF7F2 0%, #EFEAE0 100%)"
        fg_css = dark_hex
        sub_css = "rgba(24,28,34,0.58)"
        ring_css = "rgba(24,28,34,0.12)"
        logo_for_card = svgs.get("dark") or mark_svg
        mark_filter = ""
    else:
        style = "minimal_light"
        bg_css = "#FFFFFF"
        fg_css = dark_hex
        sub_css = "rgba(24,28,34,0.52)"
        ring_css = "rgba(24,28,34,0.10)"
        logo_for_card = svgs.get("dark") or mark_svg
        mark_filter = ""

    items_out: List[Dict[str, Any]] = []
    total_steps = len(clean_titles) + 1

    with sync_playwright() as p:
        browser = p.chromium.launch(headless=True)
        page = browser.new_page(viewport={"width": 1080, "height": 1080}, device_scale_factor=1)

        # 1. Profile Avatar (1080x1080, optically centered inside Instagram circular crop)
        avatar_inner = logo_for_card if (logo_for_card and "<svg" in logo_for_card.lower()) else f"<span class='wordmark'>{html_lib.escape(bname)}</span>"
        avatar_html = f"""<!doctype html><html><head><meta charset="utf-8"><style>
        *{{box-sizing:border-box;margin:0;padding:0}}
        body{{width:1080px;height:1080px;background:{bg_css};display:flex;align-items:center;justify-content:center;position:relative;overflow:hidden;font-family:'Georgia','Times New Roman',serif}}
        .ring{{position:absolute;inset:74px;border-radius:50%;border:2px solid {ring_css}}}
        .logo{{width:640px;max-height:360px;display:flex;align-items:center;justify-content:center;text-align:center}}
        .logo svg{{display:block;max-width:100%;max-height:360px;width:auto;height:auto}}
        .wordmark{{font-size:84px;letter-spacing:14px;text-transform:uppercase;color:{fg_css};font-weight:400}}
        </style></head><body><div class="ring"></div><div class="logo">{avatar_inner}</div></body></html>"""
        page.set_content(avatar_html, wait_until="load")
        av_path = kit_dir / "00_IG_Avatar_1080x1080.jpg"
        page.screenshot(path=str(av_path), type="jpeg", quality=94)
        items_out.append({"title": "主页头像", "kind": "avatar", "abs_path": str(av_path), "file_name": av_path.name})
        if progress_cb:
            progress_cb(int(1 / total_steps * 85), "已生成统一主页头像")

        # 2. Highlights Circular Covers (each 1080x1080 with generous safe circle margins)
        mark_for_hl = (
            brand.get("theme", {}).get("logo_vertical_white_svg") or svgs.get("white")
            if style == "quiet_dark"
            else (mark_svg or logo_for_card)
        )
        for idx, title in enumerate(clean_titles, start=1):
            hl_html = f"""<!doctype html><html><head><meta charset="utf-8"><style>
            *{{box-sizing:border-box;margin:0;padding:0}}
            body{{width:1080px;height:1080px;background:{bg_css};display:flex;flex-direction:column;align-items:center;justify-content:center;position:relative;overflow:hidden;font-family:'Georgia','Times New Roman','Songti SC',serif}}
            .ring{{position:absolute;inset:124px;border-radius:50%;border:2px solid {ring_css}}}
            .inner{{display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center;max-width:720px;padding:0 30px}}
            .mark{{width:168px;height:126px;display:flex;align-items:center;justify-content:center;margin-bottom:30px;opacity:0.94;{mark_filter}}}
            .mark svg{{display:block;max-width:100%;max-height:100%;width:auto;height:auto}}
            .rule{{width:64px;height:3px;background:{accent_hex};margin-bottom:28px;border-radius:2px}}
            .title{{font-size:{'82px' if len(title) <= 8 else ('68px' if len(title) <= 11 else '56px')};font-weight:400;letter-spacing:4.5px;color:{fg_css};text-transform:uppercase;line-height:1.12}}
            .sub{{margin-top:24px;font-family:'Montserrat','Segoe UI',sans-serif;font-size:22px;font-weight:600;letter-spacing:5px;color:{sub_css};text-transform:uppercase}}
            </style></head><body>
            <div class="ring"></div>
            <div class="inner">
              <div class="mark">{mark_for_hl}</div>
              <div class="rule"></div>
              <div class="title">{html_lib.escape(title)}</div>
              <div class="sub">{html_lib.escape(bname)}</div>
            </div></body></html>"""
            page.set_content(hl_html, wait_until="load")
            fn = f"{idx:02d}_Highlight_{_safe_file_stem(title)}.jpg"
            fp = kit_dir / fn
            page.screenshot(path=str(fp), type="jpeg", quality=94)
            items_out.append({"title": title, "kind": "highlight", "abs_path": str(fp), "file_name": fn})
            if progress_cb:
                progress_cb(int((idx + 1) / total_steps * 85), f"已生成精选封面：{title}")
        browser.close()

    zip_path = kit_dir / f"{_safe_file_stem(bname)}_IG_Highlights_{style}.zip"
    with zipfile.ZipFile(zip_path, "w", compression=zipfile.ZIP_DEFLATED, compresslevel=6) as zf:
        for it in items_out:
            zf.write(it["abs_path"], arcname=it["file_name"])
    with zipfile.ZipFile(zip_path, "r") as zf:
        if zf.testzip() is not None:
            raise RuntimeError("Highlights ZIP CRC 校验失败")

    if progress_cb:
        progress_cb(100, "IG 精选封面套件已打包完成")

    return {
        "brand_id": brand_id,
        "style": style,
        "count": len(items_out),
        "kit_dir": str(kit_dir),
        "zip_path": str(zip_path),
        "zip_size_mb": round(zip_path.stat().st_size / 1024 / 1024, 2),
        "items": items_out,
        "generated_at": int(time.time()),
    }
