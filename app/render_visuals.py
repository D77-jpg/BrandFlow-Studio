import base64
import html as html_lib
from pathlib import Path
from typing import Any, Dict, Tuple
from urllib.parse import quote
from PIL import Image, ImageEnhance
from playwright.sync_api import sync_playwright

from app.photo_retouch import COLOR_GRADE_PRESETS, _apply_photo_grade
from app.settings import CACHE_DIR, get_brand_svgs, load_brand


def _resolve_aesthetic(project: Dict[str, Any], brand: Dict[str, Any]) -> str:
    explicit = (project.get("aesthetic_preset") or brand.get("aesthetic_preset") or "").strip()
    if explicit in ("editorial_minimal", "studio_proof", "editorial_card"):
        return explicit
    ind = (brand.get("industry") or "").lower()
    if ind in ("luxury_packaging", "art_studio", "fashion", "beauty", "home"):
        return "editorial_minimal"
    return "studio_proof"


def _grade_css_filter(grade_preset: str) -> str:
    if not grade_preset or grade_preset == "original":
        return ""
    preset = next((p for p in COLOR_GRADE_PRESETS if p["id"] == grade_preset), None)
    if not preset:
        return ""
    bri = float(preset.get("brightness", 1.0))
    con = float(preset.get("contrast", 1.0))
    sat = float(preset.get("saturation", 1.0))
    warm = float(preset.get("warmth", 0.0))
    sepia = max(0.0, min(0.32, warm * 0.65)) if warm > 0 else 0.0
    hue = f" hue-rotate({int(warm * 14)}deg)" if warm < -0.05 else ""
    return f"filter: brightness({bri:.2f}) contrast({con:.2f}) saturate({sat:.2f}) sepia({sepia:.2f}){hue};"


def _img_uri(path_str: str, enhance_action: bool = False, for_browser_preview: bool = False, grade_preset: str = "original") -> str:
    if not path_str:
        return ""
    p = Path(path_str)
    if not p.exists():
        return ""
    if for_browser_preview:
        return f"/api/file?path={quote(str(p))}"
    preset = next((x for x in COLOR_GRADE_PRESETS if x["id"] == grade_preset), None) if grade_preset and grade_preset != "original" else None
    if preset or enhance_action:
        im = Image.open(p).convert("RGB")
        if preset:
            im = _apply_photo_grade(
                im,
                flip_h=False,
                brightness=float(preset.get("brightness", 1.0)),
                contrast=float(preset.get("contrast", 1.0)),
                saturation=float(preset.get("saturation", 1.0)),
                sharpness=float(preset.get("sharpness", 1.1)),
                warmth=float(preset.get("warmth", 0.0)),
            )
        elif enhance_action:
            im = ImageEnhance.Contrast(im).enhance(1.08)
            im = ImageEnhance.Color(im).enhance(1.06)
            im = ImageEnhance.Sharpness(im).enhance(1.18)
        tmp = CACHE_DIR / f"_enh_{p.stem}_{grade_preset or 'std'}.jpg"
        im.save(tmp, "JPEG", quality=94, subsampling=0)
        raw = tmp.read_bytes()
        tmp.unlink(missing_ok=True)
        return "data:image/jpeg;base64," + base64.b64encode(raw).decode("ascii")
    ext = "png" if p.suffix.lower() == ".png" else "jpeg"
    return f"data:image/{ext};base64," + base64.b64encode(p.read_bytes()).decode("ascii")


def _esc(s: str) -> str:
    return html_lib.escape(s or "").replace("\n", "<br>")


COMMON_CSS = """
* { box-sizing: border-box; margin: 0; padding: 0; }
body {
  font-family: 'Montserrat', 'Segoe UI', 'Arial Black', Arial, sans-serif;
  background: #111317;
  overflow: hidden;
  -webkit-font-smoothing: antialiased;
}
.logo-svg svg { display: block; width: 100%; height: auto; }
"""


def _ribbon_html(colors) -> str:
    cols = colors if (isinstance(colors, list) and len(colors) > 0) else ["#C8102E", "#17191D"]
    return "".join(f'<div style="background:{_esc(c)}"></div>' for c in cols)


def build_slot_html(project: Dict[str, Any], slot: str, for_browser_preview: bool = False) -> Tuple[str, int, int]:
    """Build pixel-identical HTML for either instant browser live-canvas preview OR headless Playwright high-res export."""
    brand_id = project.get("brand_id") or "ironhue"
    brand = load_brand(brand_id)
    theme = brand.get("theme", {})
    accent = theme.get("accent_color") or "#C8102E"
    dark = theme.get("primary_dark") or "#17191D"
    ribbon = _ribbon_html(theme.get("ribbon_colors"))
    svgs = get_brand_svgs(brand_id)
    logo_white = svgs["white"]
    logo_dark = svgs["dark"]
    bname = brand["name"]
    domain_short = (brand.get("website") or f"https://{brand_id}.com/").replace("https://", "").replace("http://", "").rstrip("/")
    email = brand.get("email") or f"sales@{domain_short}"

    copy = project.get("copy", {})
    picks = project.get("visual_picks", {})
    i2i_list = project.get("i2i_images", [])
    fallback_imgs = [x["abs_path"] for x in i2i_list if x.get("abs_path") and Path(x["abs_path"]).exists()]
    first_img = fallback_imgs[0] if fallback_imgs else ""
    second_img = fallback_imgs[1] if len(fallback_imgs) > 1 else first_img
    third_img = fallback_imgs[2] if len(fallback_imgs) > 2 else second_img

    cover_bg_path = picks.get("cover_bg") or first_img
    pin_bg_path = picks.get("pin_bg") or second_img or first_img
    post45_bg_path = picks.get("post45_bg") or first_img
    yt_left_path = picks.get("yt169_left") or cover_bg_path
    yt_right_path = picks.get("yt169_right") or post45_bg_path
    bonus_bg_path = picks.get("bonus45_bg") or third_img

    cx = picks.get("cover_bg_x", 55)
    cy = picks.get("cover_bg_y", 50)
    cover_pos = f"{cx}% {cy}%"

    steps_parts = [s.strip() for s in (copy.get("cover_steps") or "PROCESS · QUALITY · CUSTOM · DIRECT").split("·") if s.strip()]
    steps_html = "<span>·</span>".join(_esc(s) for s in steps_parts)
    aesthetic = _resolve_aesthetic(project, brand)
    minimal_mark = (project.get("minimal_mark") or "center_logo").strip()
    grade_preset = (project.get("grade_preset") or "original").strip()
    css_filter = _grade_css_filter(grade_preset) if for_browser_preview else ""

    def _editorial_minimal_html(img_path: str, w: int, h: int, bg_pos: str, sub_line: str) -> str:
        u = _img_uri(img_path, for_browser_preview=for_browser_preview, grade_preset=grade_preset)
        bg_style = f"background-image: url('{u}');" if u else f"background: linear-gradient(160deg, #25272b, {dark});"
        mark_block = ""
        if minimal_mark == "center_logo":
            mark_w = int(w * 0.42)
            mark_block = (
                f'<div class="center-scrim"></div>'
                f'<div class="center-mark logo-svg" style="width:{mark_w}px">{logo_white}</div>'
            )
        elif minimal_mark == "subtle_caption":
            mark_block = (
                f'<div class="soft-foot-grad"></div>'
                f'<div class="soft-foot">'
                f'  <div class="soft-line">{_esc(sub_line)}</div>'
                f'  <div class="soft-brand">{_esc(bname.upper())}</div>'
                f'</div>'
            )
        return f"""<!doctype html><html><head><meta charset="utf-8"><style>{COMMON_CSS}
.canvas {{ position: relative; width: {w}px; height: {h}px; overflow: hidden; background: {dark}; }}
.bg {{ position: absolute; inset: 0; {bg_style} background-size: cover; background-position: {bg_pos}; {css_filter} }}
.center-scrim {{ position: absolute; inset: 0; background: radial-gradient(circle at 50% 50%, rgba(12,14,18,0.28) 0%, rgba(12,14,18,0) 56%); }}
.center-mark {{ position: absolute; left: 50%; top: 50%; transform: translate(-50%, -50%); opacity: 0.94; filter: drop-shadow(0 6px 24px rgba(0,0,0,0.42)); }}
.soft-foot-grad {{ position: absolute; bottom: 0; left: 0; right: 0; height: {int(h*0.24)}px; background: linear-gradient(0deg, rgba(12,14,18,0.58) 0%, rgba(12,14,18,0) 100%); }}
.soft-foot {{ position: absolute; bottom: {int(h*0.045)}px; left: 64px; right: 64px; display: flex; justify-content: space-between; align-items: baseline; font-family: 'Georgia', 'Times New Roman', serif; color: rgba(255,255,255,0.92); }}
.soft-line {{ font-size: 26px; font-weight: 400; letter-spacing: 1.4px; text-shadow: 0 2px 12px rgba(0,0,0,0.55); }}
.soft-brand {{ font-family: 'Montserrat', sans-serif; font-size: 16px; font-weight: 600; letter-spacing: 4px; opacity: 0.85; }}
</style></head><body><div class="canvas"><div class="bg"></div>{mark_block}</div></body></html>"""

    def _editorial_card_html(img_path: str, w: int, h: int, bg_pos: str, kicker: str, headline: str, sub: str) -> str:
        u = _img_uri(img_path, for_browser_preview=for_browser_preview, grade_preset=grade_preset)
        bg_style = f"background-image: url('{u}');" if u else f"background: radial-gradient(circle at 50% 45%, #232a26, {dark});"
        h_size = 70 if w == 1080 and h == 1920 else 58
        return f"""<!doctype html><html><head><meta charset="utf-8"><style>{COMMON_CSS}
.canvas {{ position: relative; width: {w}px; height: {h}px; overflow: hidden; background: {dark}; }}
.bg {{ position: absolute; inset: 0; {bg_style} background-size: cover; background-position: {bg_pos}; {css_filter} }}
.veil {{ position: absolute; inset: 0; background: radial-gradient(circle at 50% 50%, rgba(12,14,18,0.52) 0%, rgba(12,14,18,0.68) 100%); }}
.center {{ position: absolute; inset: 120px 88px; display: flex; flex-direction: column; align-items: center; justify-content: center; text-align: center; color: #FFFFFF; }}
.logo-svg {{ width: 170px; opacity: 0.92; margin-bottom: 42px; filter: drop-shadow(0 4px 16px rgba(0,0,0,0.45)); }}
.kicker {{ font-family: 'Montserrat', sans-serif; font-size: 18px; font-weight: 600; letter-spacing: 5px; color: rgba(255,255,255,0.82); text-transform: uppercase; margin-bottom: 24px; }}
.h1 {{ font-family: 'Georgia', 'Times New Roman', serif; font-size: {h_size}px; font-weight: 400; line-height: 1.14; letter-spacing: 1px; color: #FFFFFF; text-shadow: 0 6px 28px rgba(0,0,0,0.45); }}
.rule {{ width: 52px; height: 2px; background: rgba(255,255,255,0.65); margin: 30px 0 26px; }}
.sub {{ font-family: 'Montserrat', sans-serif; font-size: 21px; font-weight: 500; letter-spacing: 2.2px; color: rgba(255,255,255,0.88); line-height: 1.5; max-width: 780px; text-transform: uppercase; }}
.foot {{ position: absolute; bottom: 64px; left: 0; right: 0; text-align: center; font-family: 'Montserrat', sans-serif; font-size: 16px; font-weight: 600; letter-spacing: 4px; color: rgba(255,255,255,0.72); text-transform: uppercase; }}
</style></head><body><div class="canvas"><div class="bg"></div><div class="veil"></div>
  <div class="center">
    <div class="logo-svg">{logo_white}</div>
    <div class="kicker">{_esc(kicker)}</div>
    <div class="h1">{_esc(headline)}</div>
    <div class="rule"></div>
    <div class="sub">{_esc(sub)}</div>
  </div>
  <div class="foot">{_esc(domain_short)}</div>
</div></body></html>"""

    if slot == "ig_clean_cover_9x16":
        return _editorial_minimal_html(cover_bg_path, 1080, 1920, cover_pos, copy.get("cover_kicker") or bname), 1080, 1920

    if slot == "ig_clean_post_4x5":
        return _editorial_minimal_html(post45_bg_path, 1080, 1350, "center 48%", copy.get("post45_sub") or bname), 1080, 1350

    if slot == "cover_9x16":
        if aesthetic == "editorial_minimal":
            return _editorial_minimal_html(cover_bg_path, 1080, 1920, cover_pos, copy.get("cover_kicker") or bname), 1080, 1920
        if aesthetic == "editorial_card":
            return _editorial_card_html(
                cover_bg_path, 1080, 1920, cover_pos,
                copy.get("cover_kicker") or bname,
                copy.get("cover_headline") or bname,
                copy.get("cover_steps") or copy.get("cover_badge") or domain_short,
            ), 1080, 1920
        u_cover = _img_uri(cover_bg_path, enhance_action=not for_browser_preview, for_browser_preview=for_browser_preview, grade_preset=grade_preset)
        bg_style = f"background-image: url('{u_cover}');" if u_cover else f"background: radial-gradient(circle at 50% 60%, #2a303b, {dark});"
        html = f"""<!doctype html><html><head><meta charset="utf-8"><style>{COMMON_CSS}
.canvas {{ position: relative; width: 1080px; height: 1920px; overflow: hidden; background: {dark}; }}
.bg {{ position: absolute; inset: 0; {bg_style} background-size: cover; background-position: {cover_pos}; transform: scale(1.02); {css_filter} }}
.vignette {{ position: absolute; inset: 0; background: linear-gradient(180deg, rgba(12,14,18,0.82) 0%, rgba(12,14,18,0.56) 28%, rgba(12,14,18,0.12) 52%, rgba(12,14,18,0.08) 76%, rgba(12,14,18,0.48) 100%); }}
.top-brand {{ position: absolute; top: 236px; left: 108px; right: 108px; display: flex; align-items: center; justify-content: space-between; }}
.top-brand .logo-svg {{ width: 175px; filter: drop-shadow(0 4px 12px rgba(0,0,0,0.65)); }}
.top-tag {{ font-size: 20px; font-weight: 700; letter-spacing: 3px; color: rgba(255,255,255,0.9); text-transform: uppercase; text-shadow: 0 2px 10px rgba(0,0,0,0.8); }}
.hero-type {{ position: absolute; top: 485px; left: 108px; right: 108px; }}
.kicker {{ display: inline-flex; align-items: center; gap: 12px; font-size: 22px; font-weight: 800; letter-spacing: 3.5px; color: #FFFFFF; text-transform: uppercase; margin-bottom: 18px; text-shadow: 0 3px 14px rgba(0,0,0,0.85); }}
.kicker::before {{ content: ''; width: 38px; height: 5px; background: {accent}; display: inline-block; }}
.h1-line1 {{ font-size: 94px; font-weight: 900; line-height: 0.98; letter-spacing: -2px; color: #FFFFFF; text-transform: uppercase; text-shadow: 0 10px 30px rgba(0,0,0,0.78), 0 2px 6px rgba(0,0,0,0.9); }}
.h1-badge {{ display: inline-block; margin-top: 16px; background: {accent}; color: #FFFFFF; padding: 14px 26px 12px 26px; font-size: 70px; font-weight: 900; line-height: 1.0; letter-spacing: -1px; text-transform: uppercase; box-shadow: 0 14px 36px rgba(0,0,0,0.52); }}
.sub-steps {{ margin-top: 24px; font-size: 24px; font-weight: 700; letter-spacing: 2px; color: rgba(255,255,255,0.95); text-transform: uppercase; text-shadow: 0 4px 16px rgba(0,0,0,0.92); }}
.sub-steps span {{ color: {accent}; font-weight: 900; margin: 0 8px; }}
</style></head><body><div class="canvas">
  <div class="bg"></div><div class="vignette"></div>
  <div class="top-brand"><div class="logo-svg">{logo_white}</div><div class="top-tag">{_esc(bname)} OFFICIAL</div></div>
  <div class="hero-type">
    <div class="kicker">{_esc(copy.get('cover_kicker') or 'INSIDE THE PRODUCTION LINE')}</div>
    <div class="h1-line1">{_esc(copy.get('cover_headline') or bname)}</div>
    <div class="h1-badge">{_esc(copy.get('cover_badge') or 'FACTORY PROCESS')}</div>
    <div class="sub-steps">{steps_html}</div>
  </div>
</div></body></html>"""
        return html, 1080, 1920

    if slot == "pin_2x3":
        u_pin = _img_uri(pin_bg_path, for_browser_preview=for_browser_preview)
        bg_style = f"background-image: url('{u_pin}');" if u_pin else f"background: linear-gradient(160deg, #22262f, {dark});"
        html = f"""<!doctype html><html><head><meta charset="utf-8"><style>{COMMON_CSS}
.canvas {{ position: relative; width: 1000px; height: 1500px; overflow: hidden; background: {dark}; }}
.bg {{ position: absolute; inset: 0; {bg_style} background-size: cover; background-position: center 54%; }}
.top-shade {{ position: absolute; top: 0; left: 0; right: 0; height: 500px; background: linear-gradient(180deg, rgba(14,16,20,0.74) 0%, rgba(14,16,20,0.28) 65%, rgba(14,16,20,0) 100%); }}
.bot-shade {{ position: absolute; bottom: 0; left: 0; right: 0; height: 220px; background: linear-gradient(0deg, rgba(12,14,18,0.82) 0%, rgba(12,14,18,0) 100%); }}
.header {{ position: absolute; top: 56px; left: 60px; right: 60px; display: flex; align-items: center; justify-content: space-between; }}
.header .logo-svg {{ width: 156px; }}
.header-tag {{ font-size: 15px; font-weight: 700; letter-spacing: 3px; color: rgba(255,255,255,0.84); text-transform: uppercase; }}
.title-block {{ position: absolute; top: 152px; left: 60px; right: 60px; }}
.title-main {{ font-size: 60px; font-weight: 900; line-height: 1.04; letter-spacing: -1.2px; color: #FFFFFF; text-transform: uppercase; text-shadow: 0 6px 24px rgba(0,0,0,0.55); }}
.accent-rule {{ width: 72px; height: 4px; background: {accent}; margin: 20px 0 18px 0; }}
.title-sub {{ font-size: 20px; font-weight: 600; letter-spacing: 2px; color: rgba(255,255,255,0.9); text-transform: uppercase; }}
.footer {{ position: absolute; bottom: 48px; left: 60px; right: 60px; display: flex; align-items: center; justify-content: space-between; border-top: 1px solid rgba(255,255,255,0.22); padding-top: 20px; }}
.footer-left {{ font-size: 18px; font-weight: 700; letter-spacing: 1.5px; color: #FFFFFF; }}
.footer-right {{ font-size: 15px; font-weight: 600; letter-spacing: 1.8px; color: rgba(255,255,255,0.82); text-transform: uppercase; }}
.ribbon-bar {{ position: absolute; bottom: 0; left: 0; right: 0; height: 7px; display: flex; }}
.ribbon-bar div {{ flex: 1; }}
</style></head><body><div class="canvas">
  <div class="bg"></div><div class="top-shade"></div><div class="bot-shade"></div>
  <div class="header"><div class="logo-svg">{logo_white}</div><div class="header-tag">{_esc(brand.get('business_model', 'B2B OEM').replace('_',' '))}</div></div>
  <div class="title-block">
    <div class="title-main">{_esc(copy.get('pin_headline') or f'CUSTOM {bname}\nRANGE')}</div>
    <div class="accent-rule"></div>
    <div class="title-sub">{_esc(copy.get('pin_sub') or 'CUSTOM BRANDING · COMMERCIAL GRADE · DIRECT SUPPLY')}</div>
  </div>
  <div class="footer"><div class="footer-left">{_esc(domain_short)}</div><div class="footer-right">FACTORY-DIRECT PRIVATE LABEL</div></div>
  <div class="ribbon-bar">{ribbon}</div>
</div></body></html>"""
        return html, 1000, 1500

    if slot == "post_4x5":
        if aesthetic == "editorial_minimal":
            return _editorial_minimal_html(post45_bg_path, 1080, 1350, "center 48%", copy.get("post45_sub") or bname), 1080, 1350
        if aesthetic == "editorial_card":
            return _editorial_card_html(
                post45_bg_path, 1080, 1350, "center 48%",
                copy.get("cover_kicker") or bname,
                copy.get("post45_headline") or copy.get("cover_headline") or bname,
                copy.get("post45_sub") or domain_short,
            ), 1080, 1350
        u_45 = _img_uri(post45_bg_path, for_browser_preview=for_browser_preview, grade_preset=grade_preset)
        bg_style = f"background-image: url('{u_45}');" if u_45 else f"background: linear-gradient(155deg, #252b34, {dark});"
        html = f"""<!doctype html><html><head><meta charset="utf-8"><style>{COMMON_CSS}
.canvas {{ position: relative; width: 1080px; height: 1350px; overflow: hidden; background: {dark}; }}
.bg {{ position: absolute; inset: 0; {bg_style} background-size: cover; background-position: center 45%; {css_filter} }}
.bot-grad {{ position: absolute; bottom: 0; left: 0; right: 0; height: 390px; background: linear-gradient(0deg, rgba(10,12,16,0.92) 0%, rgba(10,12,16,0.52) 55%, rgba(10,12,16,0) 100%); }}
.top-grad {{ position: absolute; top: 0; left: 0; right: 0; height: 180px; background: linear-gradient(180deg, rgba(10,12,16,0.65) 0%, rgba(10,12,16,0) 100%); }}
.top-bar {{ position: absolute; top: 44px; left: 54px; right: 54px; display: flex; align-items: center; justify-content: space-between; }}
.top-bar .logo-svg {{ width: 148px; filter: drop-shadow(0 3px 10px rgba(0,0,0,0.6)); }}
.pill {{ background: {accent}; color: #fff; font-size: 16px; font-weight: 800; letter-spacing: 2.2px; padding: 9px 18px; text-transform: uppercase; }}
.bottom-copy {{ position: absolute; bottom: 52px; left: 54px; right: 54px; }}
.h1 {{ font-size: 54px; font-weight: 900; line-height: 1.05; letter-spacing: -1px; color: #FFFFFF; text-transform: uppercase; text-shadow: 0 4px 18px rgba(0,0,0,0.7); }}
.sub-row {{ margin-top: 16px; display: flex; align-items: center; justify-content: space-between; }}
.sub-left {{ font-size: 19px; font-weight: 600; letter-spacing: 1.4px; color: rgba(255,255,255,0.88); text-transform: uppercase; }}
.sub-right {{ font-size: 20px; font-weight: 800; letter-spacing: 1.2px; color: #FFFFFF; }}
</style></head><body><div class="canvas">
  <div class="bg"></div><div class="top-grad"></div><div class="bot-grad"></div>
  <div class="top-bar"><div class="logo-svg">{logo_white}</div><div class="pill">{_esc(copy.get('cover_badge') or 'OEM DIRECT')}</div></div>
  <div class="bottom-copy">
    <div class="h1">{_esc(copy.get('post45_headline') or 'CUSTOM BRANDING.\nCOMMERCIAL GRADE.')}</div>
    <div class="sub-row"><div class="sub-left">{_esc(copy.get('post45_sub') or 'PRECISION FINISH · PANTONE CUSTOM')}</div><div class="sub-right">{_esc(domain_short)}</div></div>
  </div>
</div></body></html>"""
        return html, 1080, 1350

    if slot == "cover_16x9":
        u_l = _img_uri(yt_left_path, enhance_action=not for_browser_preview, for_browser_preview=for_browser_preview)
        u_r = _img_uri(yt_right_path, for_browser_preview=for_browser_preview)
        bg_l = f"background-image: url('{u_l}');" if u_l else f"background: #232730;"
        bg_r = f"background-image: url('{u_r}');" if u_r else f"background: #1a1e26;"
        html = f"""<!doctype html><html><head><meta charset="utf-8"><style>{COMMON_CSS}
.canvas {{ position: relative; width: 1920px; height: 1080px; overflow: hidden; background: {dark}; }}
.left-img {{ position: absolute; top: 0; bottom: 0; left: 0; width: 62%; {bg_l} background-size: cover; background-position: 48% 50%; }}
.right-img {{ position: absolute; top: 0; bottom: 0; right: 0; width: 49%; {bg_r} background-size: cover; background-position: center 45%; clip-path: polygon(14% 0, 100% 0, 100% 100%, 0% 100%); }}
.divider-line {{ position: absolute; top: -40px; bottom: -40px; left: 54.4%; width: 10px; background: {accent}; transform: rotate(7.2deg); box-shadow: 0 0 28px rgba(0,0,0,0.8); }}
.shade {{ position: absolute; inset: 0; background: linear-gradient(90deg, rgba(10,12,16,0.86) 0%, rgba(10,12,16,0.48) 42%, rgba(10,12,16,0.08) 70%, rgba(10,12,16,0.22) 100%); }}
.brand {{ position: absolute; top: 62px; left: 76px; width: 190px; filter: drop-shadow(0 4px 12px rgba(0,0,0,0.7)); }}
.copy {{ position: absolute; bottom: 95px; left: 76px; width: 1020px; }}
.kicker {{ font-size: 26px; font-weight: 800; letter-spacing: 3.5px; color: #FFFFFF; text-transform: uppercase; margin-bottom: 14px; text-shadow: 0 3px 14px rgba(0,0,0,0.85); }}
.big1 {{ font-size: 106px; font-weight: 900; line-height: 0.96; letter-spacing: -2.5px; color: #FFFFFF; text-transform: uppercase; text-shadow: 0 10px 30px rgba(0,0,0,0.85); }}
.badge {{ display: inline-block; margin-top: 18px; background: {accent}; color: #FFFFFF; padding: 14px 28px 12px 28px; font-size: 60px; font-weight: 900; letter-spacing: -1px; text-transform: uppercase; box-shadow: 0 12px 32px rgba(0,0,0,0.55); }}
.sub {{ margin-top: 22px; font-size: 24px; font-weight: 700; letter-spacing: 2px; color: rgba(255,255,255,0.92); text-transform: uppercase; text-shadow: 0 3px 12px rgba(0,0,0,0.9); }}
</style></head><body><div class="canvas">
  <div class="left-img"></div><div class="right-img"></div><div class="divider-line"></div><div class="shade"></div>
  <div class="brand logo-svg">{logo_white}</div>
  <div class="copy">
    <div class="kicker">{_esc(copy.get('yt169_kicker') or f'{bname} FACTORY PROCESS')}</div>
    <div class="big1">{_esc(copy.get('yt169_headline') or copy.get('cover_headline') or bname)}</div>
    <div class="badge">{_esc(copy.get('yt169_badge') or copy.get('cover_badge') or 'FACTORY DIRECT')}</div>
    <div class="sub">{_esc(copy.get('yt169_sub') or copy.get('cover_steps') or 'CUSTOM OEM · QUALITY VERIFIED')}</div>
  </div>
</div></body></html>"""
        return html, 1920, 1080

    if slot == "bonus_4x5":
        u_b = _img_uri(bonus_bg_path, for_browser_preview=for_browser_preview)
        bg_style = f"background-image: url('{u_b}');" if u_b else f"background: {dark};"
        html = f"""<!doctype html><html><head><meta charset="utf-8"><style>{COMMON_CSS}
.canvas {{ position: relative; width: 1080px; height: 1350px; overflow: hidden; background: {dark}; }}
.bg {{ position: absolute; inset: 0; {bg_style} background-size: cover; background-position: center 48%; }}
.top-grad {{ position: absolute; top: 0; left: 0; right: 0; height: 320px; background: linear-gradient(180deg, rgba(10,12,16,0.82) 0%, rgba(10,12,16,0.25) 68%, rgba(10,12,16,0) 100%); }}
.bot-grad {{ position: absolute; bottom: 0; left: 0; right: 0; height: 160px; background: linear-gradient(0deg, rgba(10,12,16,0.8) 0%, rgba(10,12,16,0) 100%); }}
.top {{ position: absolute; top: 52px; left: 56px; right: 56px; }}
.top-row {{ display: flex; align-items: center; justify-content: space-between; margin-bottom: 24px; }}
.top-row .logo-svg {{ width: 148px; }}
.tag {{ font-size: 16px; font-weight: 800; letter-spacing: 2.5px; color: rgba(255,255,255,0.88); text-transform: uppercase; }}
.h1 {{ font-size: 52px; font-weight: 900; line-height: 1.05; letter-spacing: -1px; color: #FFFFFF; text-transform: uppercase; text-shadow: 0 6px 20px rgba(0,0,0,0.75); }}
.rule {{ width: 68px; height: 4px; background: {accent}; margin-top: 16px; }}
.bot {{ position: absolute; bottom: 44px; left: 56px; right: 56px; display: flex; justify-content: space-between; align-items: center; font-size: 19px; font-weight: 700; letter-spacing: 1.5px; color: rgba(255,255,255,0.9); }}
</style></head><body><div class="canvas">
  <div class="bg"></div><div class="top-grad"></div><div class="bot-grad"></div>
  <div class="top">
    <div class="top-row"><div class="logo-svg">{logo_white}</div><div class="tag">PRIVATE LABEL EDITION</div></div>
    <div class="h1">{_esc(copy.get('post45_headline') or 'CUSTOM BRANDING.\nCOMMERCIAL FINISH.')}</div>
    <div class="rule"></div>
  </div>
  <div class="bot"><div>{_esc(project.get('sku_name') or bname)} · DIRECT SUPPLY</div><div>{_esc(domain_short)}</div></div>
</div></body></html>"""
        return html, 1080, 1350

    # Catalog cards 1..4
    idx = max(0, min(3, int(slot.split("_")[-1]) - 1)) if slot.startswith("catalog_") else 0
    catalog_specs = copy.get("catalog_cards") or [
        {"tag": "SPEC 01", "title": f"{project.get('sku_name', bname)} Process", "subtitle": "Direct manufacturing & quality verification", "bullets": ["Precision tooling & consistent finish", "Custom logo & colour matching", "Verified inspection before dispatch", "Export packing & container loading"]},
        {"tag": "SPEC 02", "title": f"Standard vs {bname} Spec", "subtitle": "Key differences commercial buyers check before ordering", "bullets": ["Branding: Surface print vs Flush custom logo", "Colourways: Stock only vs Custom Pantone", "Finish: Basic vs Heavy commercial durability", "Logistics: Single item vs Mixed container"]},
        {"tag": "SPEC 03", "title": "5 Inputs That Shape Your Quote", "subtitle": "Share these details for accurate first-pass quoting", "bullets": ["1. Exact material & core construction", "2. Target spec range & tolerance band", "3. Colourway & vector logo artwork", "4. Surface finish & application", "5. Container mix & target order volume"]},
        {"tag": "SPEC 04", "title": "Private-Label Ready Range", "subtitle": "Consistent finish across your complete product line", "bullets": ["Full core product range support", "Pantone & custom branding options", "Pre-shipment inspection records", "Direct factory engineering support"]},
    ]
    card = catalog_specs[idx % len(catalog_specs)]
    photo_pool = [post45_bg_path, pin_bg_path, bonus_bg_path or cover_bg_path, cover_bg_path]
    hero_u = _img_uri(photo_pool[idx % len(photo_pool)], for_browser_preview=for_browser_preview)
    bullets_html = "".join(
        f'<div class="b-item"><div class="b-bar"></div><div class="b-txt">{_esc(b)}</div></div>'
        for b in (card.get("bullets") or [])[:5]
    )
    c_html = f"""<!doctype html><html><head><meta charset="utf-8"><style>{COMMON_CSS}
body {{ background: #FFFFFF; color: {dark}; font-family: 'Segoe UI', 'Montserrat', Arial, sans-serif; }}
.card {{ position: relative; width: 1080px; height: 1350px; background: #FFFFFF; padding: 54px 62px 58px 62px; display: flex; flex-direction: column; }}
.top-strip {{ position: absolute; top: 0; left: 0; right: 0; height: 8px; display: flex; }}
.top-strip div {{ flex: 1; }}
.hdr {{ display: flex; justify-content: space-between; align-items: center; padding-bottom: 22px; border-bottom: 2px solid {dark}; }}
.hdr .logo-svg {{ width: 162px; }}
.hdr-tag {{ font-size: 16px; font-weight: 800; letter-spacing: 2.5px; color: {accent}; text-transform: uppercase; }}
.title {{ margin-top: 32px; font-size: 46px; font-weight: 900; line-height: 1.1; color: {dark}; letter-spacing: -0.8px; }}
.sub {{ margin-top: 12px; font-size: 21px; color: #525965; line-height: 1.4; }}
.photo-box {{ margin-top: 28px; height: 470px; border-radius: 6px; overflow: hidden; border: 1px solid #E2E5EB; background: #14161A; }}
.photo-box img {{ width: 100%; height: 100%; object-fit: cover; object-position: center; }}
.bullets {{ margin-top: 30px; display: flex; flex-direction: column; gap: 14px; flex: 1; }}
.b-item {{ display: flex; align-items: center; gap: 16px; background: #F7F8FA; border: 1px solid #E5E8EE; border-radius: 6px; padding: 15px 20px; }}
.b-bar {{ width: 6px; height: 30px; background: {accent}; flex-shrink: 0; }}
.b-txt {{ font-size: 21px; font-weight: 600; color: {dark}; line-height: 1.3; }}
.ftr {{ margin-top: 20px; padding-top: 18px; border-top: 1px solid #DDE1E8; display: flex; justify-content: space-between; font-size: 15px; color: #6B7280; }}
.ftr b {{ color: {dark}; }}
</style></head><body><div class="card">
  <div class="top-strip">{ribbon}</div>
  <div class="hdr"><div class="logo-svg">{logo_dark}</div><div class="hdr-tag">{_esc(card.get('tag') or f'SPEC 0{idx+1}')} · {_esc(project.get('sku_code','OEM'))}</div></div>
  <div class="title">{_esc(card.get('title') or '')}</div>
  <div class="sub">{_esc(card.get('subtitle') or '')}</div>
  <div class="photo-box">{f'<img src="{hero_u}" />' if hero_u else ''}</div>
  <div class="bullets">{bullets_html}</div>
  <div class="ftr"><div><b>{_esc(domain_short)}</b> · {_esc(email)}</div><div>Specifications & custom tooling vary by SKU.</div></div>
</div></body></html>"""
    return c_html, 1080, 1350


def render_all_visuals(project: Dict[str, Any], out_dir: Path, progress_cb=None) -> Dict[str, str]:
    out_dir.mkdir(parents=True, exist_ok=True)
    picks = project.get("visual_picks", {})
    i2i_list = project.get("i2i_images", [])
    fallback_imgs = [x["abs_path"] for x in i2i_list if x.get("abs_path") and Path(x["abs_path"]).exists()]
    if not (picks.get("cover_bg") or fallback_imgs):
        raise ValueError("请先至少生成或上传 1 张底图，再渲染高清视觉图。")

    issue_no = int(project.get("issue_no", 1))
    slug = project.get("slug") or f"post{issue_no:02d}"
    pin_name = f"PIN_{issue_no:02d}_{slug}_2x3_1000x1500.jpg"

    slots = [
        ("cover_9x16", out_dir / "FINAL_03_cover_1080x1920.jpg"),
        ("pin_2x3", out_dir / pin_name),
        ("post_4x5", out_dir / "FINAL_01_post_4x5_1080x1350.jpg"),
        ("cover_16x9", out_dir / "COVER_16x9_1920x1080.jpg"),
    ]
    # Dual-track IG Editorial Clean outputs (always generated when enabled or when editorial_minimal is active)
    brand = load_brand(project.get("brand_id") or "ironhue")
    aesthetic = _resolve_aesthetic(project, brand)
    if project.get("dual_track_ig_clean") or aesthetic == "editorial_minimal":
        slots.append(("ig_clean_cover_9x16", out_dir / "IG_CLEAN_cover_1080x1920.jpg"))
        slots.append(("ig_clean_post_4x5", out_dir / "IG_CLEAN_post_4x5_1080x1350.jpg"))
    if picks.get("bonus45_bg") or len(fallback_imgs) >= 3:
        slots.append(("bonus_4x5", out_dir / "BONUS_02_4x5_1080x1350.jpg"))
    for i in range(1, 5):
        slots.append((f"catalog_0{i}", out_dir / f"CATALOG_0{i}_1080x1350.jpg"))

    results: Dict[str, str] = {}
    with sync_playwright() as p:
        browser = p.chromium.launch(headless=True)
        for i, (slot, dest) in enumerate(slots):
            html_str, w, h = build_slot_html(project, slot, for_browser_preview=False)
            page = browser.new_page(viewport={"width": w, "height": h}, device_scale_factor=1)
            page.set_content(html_str, wait_until="networkidle")
            tmp_png = out_dir / f"_tmp_{slot}.png"
            page.screenshot(path=str(tmp_png), full_page=False)
            page.close()
            Image.open(tmp_png).convert("RGB").save(dest, "JPEG", quality=93, subsampling=0)
            tmp_png.unlink(missing_ok=True)
            results[slot] = str(dest)
            if progress_cb:
                progress_cb(int((i + 1) / len(slots) * 100), f"已渲染 {dest.name}")
        browser.close()
    return results
