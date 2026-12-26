import json
import re
import threading
import time
import uuid
from pathlib import Path
from typing import Any, Dict, List, Optional

STUDIO_ROOT = Path(__file__).resolve().parent.parent
CONFIG_PATH = STUDIO_ROOT / "config.json"
ASSETS_DIR = STUDIO_ROOT / "assets"
BRAND_ASSETS_DIR = ASSETS_DIR / "brand"
JIANYING_TPL_DIR = ASSETS_DIR / "jianying_template"
DATA_DIR = STUDIO_ROOT / "data"
BRANDS_DIR = DATA_DIR / "brands"
PROJECTS_DIR = DATA_DIR / "projects"
PROJECT_LOCK = threading.RLock()
CLIPS_DIR = DATA_DIR / "verified_clips"
UPLOADS_DIR = DATA_DIR / "uploads"
CACHE_DIR = DATA_DIR / "cache"
THUMBS_DIR = CACHE_DIR / "thumbs"
STRIPS_DIR = CACHE_DIR / "strips"
I2I_DIR = CACHE_DIR / "i2i"

for _d in [BRANDS_DIR, PROJECTS_DIR, CLIPS_DIR, UPLOADS_DIR, THUMBS_DIR, STRIPS_DIR, I2I_DIR]:
    _d.mkdir(parents=True, exist_ok=True)


IRONHUE_DEFAULT_PRODUCT_LINES: List[Dict[str, str]] = [
    {"code": "IH-DB-UR", "name": "Urethane Dumbbells", "cn": "聚氨酯哑铃", "batch": "Batch_1"},
    {"code": "IH-DB-TPU", "name": "TPU Dumbbells", "cn": "TPU哑铃", "batch": "Batch_1"},
    {"code": "IH-DB-RB", "name": "Rubber Dumbbells", "cn": "包胶哑铃", "batch": "Batch_1"},
    {"code": "IH-WP-URTG", "name": "Urethane Tri-Grip Plates", "cn": "聚氨酯三孔片", "batch": "Batch_1"},
    {"code": "IH-WP-CPBP", "name": "Competition Bumper Plates", "cn": "竞技缓冲片", "batch": "Batch_1"},
    {"code": "IH-WP-RBBP", "name": "Rubber Bumper Plates", "cn": "橡胶缓冲片", "batch": "Batch_1"},
    {"code": "IH-KB-UR", "name": "Urethane Kettlebells", "cn": "聚氨酯壶铃", "batch": "Batch_1"},
    {"code": "IH-KB-CP", "name": "Competition Kettlebells", "cn": "竞技壶铃", "batch": "Batch_1"},
    {"code": "IH-WP-TPUTG", "name": "TPU Tri-Grip Plates", "cn": "TPU三孔片", "batch": "Batch_2"},
    {"code": "IH-WP-RBTG", "name": "Rubber Tri-Grip Plates", "cn": "包胶三孔片", "batch": "Batch_2"},
    {"code": "IH-WP-URBP", "name": "Urethane Bumper Plates", "cn": "聚氨酯缓冲片", "batch": "Batch_2"},
    {"code": "IH-KB-RB", "name": "Rubber Coated Kettlebells", "cn": "包胶壶铃", "batch": "Batch_2"},
    {"code": "IH-DB-CR", "name": "Chrome Dumbbells", "cn": "电镀哑铃", "batch": "Batch_2"},
    {"code": "IH-WP-CRST", "name": "Chrome Steel Plates", "cn": "电镀钢片", "batch": "Batch_2"},
    {"code": "IH-BB-OLY", "name": "Olympic Barbells", "cn": "奥林匹克杠铃杆", "batch": "Batch_2"},
    {"code": "IH-BB-SP", "name": "Specialty Bars", "cn": "特种杆", "batch": "Batch_2"},
    {"code": "IH-BB-CA", "name": "Cable Attachments", "cn": "拉索配件", "batch": "Batch_2"},
    {"code": "IH-DB-VN", "name": "Vinyl & Neoprene Dumbbells", "cn": "浸塑哑铃", "batch": "Batch_3"},
    {"code": "IH-KB-VN", "name": "Vinyl Coated Kettlebells", "cn": "浸塑壶铃", "batch": "Batch_3"},
    {"code": "IH-AC-PB", "name": "Power Bags", "cn": "能量包", "batch": "Batch_3"},
    {"code": "IH-AC-BB", "name": "Bulgarian Bags", "cn": "保加利亚包", "batch": "Batch_3"},
    {"code": "IH-AC-WB", "name": "Wall Balls", "cn": "药球墙球", "batch": "Batch_3"},
    {"code": "IH-AC-TM", "name": "Training Mats", "cn": "训练垫", "batch": "Batch_3"},
    {"code": "IH-AC-PX", "name": "Plyo Boxes", "cn": "跳箱", "batch": "Batch_3"},
    {"code": "IH-AC-DP", "name": "Barbell Drop Pads", "cn": "减震缓冲垫", "batch": "Batch_3"},
    {"code": "IH-AC-CL", "name": "Barbell Collars", "cn": "杠铃卡扣", "batch": "Batch_3"},
    {"code": "TR-MFG", "name": "Factory & Mixed Container", "cn": "工厂工艺与混柜装柜", "batch": "Trust_Refs"},
]

CONTENT_TEMPLATES: List[Dict[str, Any]] = [
    {
        "id": "factory_process",
        "name": "车间工艺实拍（沉浸工序 + 成品收尾）",
        "bench": "对标工厂实拍爆款（去黑框沉浸节奏）",
        "hook_hint": "直击核心制造工序（浇注/压装/修边/热压/打磨）+ 结尾亮出定制成品细节",
        "cover_badge": "FACTORY PROCESS",
        "cover_kicker": "INSIDE THE OEM PRODUCTION LINE",
    },
    {
        "id": "custom_oem_logo",
        "name": "私标定制与品牌质感（模内 Logo / 配色）",
        "bench": "对标高端商用定制标杆",
        "hook_hint": "主打模内嵌入 Logo、Pantone 全色系定制、耐用度对比（不掉标、不起皮）",
        "cover_badge": "PRIVATE LABEL OEM",
        "cover_kicker": "CUSTOM MOULDED-IN BRANDING",
    },
    {
        "id": "qc_tolerance_test",
        "name": "实测质检与参数对比（电子秤 / 卡尺 / 硬度）",
        "bench": "对标硬核实测信任背书",
        "hook_hint": "电子秤称重公差、数显卡尺量孔径、邵氏硬度测试、材质结构拆解对比",
        "cover_badge": "FACTORY QC TEST",
        "cover_kicker": "MEASURED BEFORE SHIPMENT",
    },
    {
        "id": "mixed_container_fitout",
        "name": "整柜交付与场馆落地（混柜方案 / 实景阵列）",
        "bench": "对标大客户装柜与整馆铺装",
        "hook_hint": "多品类按重量与体积配平装柜、整馆铺装实景、一站式源头交付",
        "cover_badge": "MIXED CONTAINER",
        "cover_kicker": "ONE FACTORY · FULL ZONE DELIVERY",
    },
]

CAMPAIGN_STATUSES = [
    {"id": "draft", "label": "草稿"},
    {"id": "producing", "label": "生产中"},
    {"id": "pending_review", "label": "待审核"},
    {"id": "approved", "label": "已批准"},
    {"id": "published", "label": "已发布"},
]

ALL_PLATFORMS = [
    {"id": "instagram", "name": "Instagram Reels"},
    {"id": "facebook", "name": "Facebook Reels"},
    {"id": "threads", "name": "Threads"},
    {"id": "youtube", "name": "YouTube Shorts"},
    {"id": "pinterest", "name": "Pinterest Pin"},
    {"id": "linkedin", "name": "LinkedIn"},
    {"id": "tiktok", "name": "TikTok"},
]


def _default_config() -> Dict[str, Any]:
    default_ws = (STUDIO_ROOT / "data" / "workspace").resolve()
    return {
        "brand": {
            "name": "BRANDFLOW DEMO",
            "website": "https://example.com/",
            "email": "sales@example.com",
            "primary_dark": "#17191D",
            "accent_red": "#C8102E",
            "iwf_colors": ["#C8102E", "#0052B4", "#F0B400", "#168A45"],
        },
        "paths": {
            "workspace_root": str(default_ws),
            "vault_root": str(default_ws / "vault"),
            "manifest_csv": str(default_ws / "vault" / "manifest.csv"),
            "output_root": str(default_ws / "outputs"),
            "jianying_root": str(default_ws / "jianying_drafts"),
        },
        "apis": {
            "deepseek_base_url": "https://api.deepseek.com",
            "deepseek_api_key": "",
            "deepseek_model": "deepseek-chat",
            "image_base_url": "https://api.openai.com/v1",
            "image_api_key": "",
            "image_model": "gpt-image-1",
        },
        "publish": {
            "active_platforms": ["instagram", "facebook", "threads", "youtube", "pinterest"],
            "skipped_platforms": ["linkedin"],
            "utm_campaign": "social_launch",
            "compliance_text": "",
        },
        "server": {"host": "127.0.0.1", "port": 8765},
        "active_brand_id": "ironhue",
        "integrations": {
            "metricool_enabled": False,
            "metricool_api_token": "",
            "metricool_blog_id": "",
            "webhook_url": "",
            "public_base_url": "",
            "cdn_gh_repo": "",
        },
    }


def load_config() -> Dict[str, Any]:
    if not CONFIG_PATH.exists():
        example_path = STUDIO_ROOT / "config.example.json"
        if example_path.exists():
            cfg = json.loads(example_path.read_text(encoding="utf-8"))
        else:
            cfg = _default_config()
        # Resolve relative default paths against STUDIO_ROOT so fresh clones boot cleanly
        paths = cfg.setdefault("paths", {})
        for k, rel in (
            ("workspace_root", "data/workspace"),
            ("vault_root", "data/workspace/vault"),
            ("manifest_csv", "data/workspace/vault/manifest.csv"),
            ("output_root", "data/workspace/outputs"),
            ("jianying_root", "data/workspace/jianying_drafts"),
        ):
            val = (paths.get(k) or "").strip()
            if not val or val.startswith("./"):
                resolved = (STUDIO_ROOT / (val[2:] if val.startswith("./") else rel)).resolve()
                if k != "manifest_csv":
                    resolved.mkdir(parents=True, exist_ok=True)
                paths[k] = str(resolved)
        save_config(cfg)
    else:
        cfg = json.loads(CONFIG_PATH.read_text(encoding="utf-8"))
    cfg.setdefault("active_brand_id", "ironhue")
    cfg.setdefault("integrations", {
        "metricool_enabled": False,
        "metricool_api_token": "",
        "metricool_blog_id": "",
        "webhook_url": "",
    })
    return cfg


def save_config(cfg: Dict[str, Any]) -> Dict[str, Any]:
    CONFIG_PATH.write_text(json.dumps(cfg, ensure_ascii=False, indent=2), encoding="utf-8")
    return cfg


def safe_slug(text: str) -> str:
    s = re.sub(r"[^a-zA-Z0-9]+", "_", (text or "").strip()).strip("_").lower()
    return s or f"item_{int(time.time())}"


def _default_logo_svg(brand_name: str, color: str = "#FFFFFF", accent: str = "#C8102E") -> str:
    clean = re.sub(r"[<>&\"']", "", (brand_name or "BRAND").upper())[:18]
    width = max(140, len(clean) * 20 + 44)
    return (
        f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {width} 36" fill="none">'
        f'<rect x="0" y="6" width="8" height="24" rx="2" fill="{accent}"/>'
        f'<text x="18" y="26" fill="{color}" font-family="Montserrat, Arial Black, sans-serif" '
        f'font-size="24" font-weight="900" letter-spacing="1.5">{clean}</text></svg>'
    )


def ensure_default_ironhue_brand() -> Dict[str, Any]:
    """Guarantee the primary IRONHUE brand space exists cleanly with official SVGs and paths."""
    p = BRANDS_DIR / "ironhue.json"
    if p.exists():
        return json.loads(p.read_text(encoding="utf-8"))

    cfg = load_config()
    logo_dark = (BRAND_ASSETS_DIR / "logo_dark.svg").read_text(encoding="utf-8") if (BRAND_ASSETS_DIR / "logo_dark.svg").exists() else _default_logo_svg("IRONHUE", "#17191D", "#C8102E")
    logo_white = (BRAND_ASSETS_DIR / "logo_white.svg").read_text(encoding="utf-8") if (BRAND_ASSETS_DIR / "logo_white.svg").exists() else _default_logo_svg("IRONHUE", "#FFFFFF", "#C8102E")

    brand = {
        "id": "ironhue",
        "name": "IRONHUE",
        "tagline": "B2B 自由重量纯 OEM/ODM 源头工厂 · 赋能全球客户自有品牌，推动全球全民健康",
        "business_model": "B2B_OEM",
        "oem_only": True,
        "language": "en",
        "website": "https://ironhue.com/",
        "email": "sales@ironhue.com",
        "positioning": (
            "Pure B2B OEM & ODM contract manufacturer in China — we do NOT compete with our clients by selling a consumer retail brand. "
            "We exist to build free weights carrying YOUR brand logo and Pantone colours for fitness brands, full-container distributors, "
            "and commercial gym chains worldwide. Core capabilities: Cast Urethane & TPU flush moulded-in YOUR LOGO tooling, "
            "full Pantone custom colours, IWF specs, ±1% weight tolerance, CNC stainless steel hubs, and heavy+light mixed-container loading."
        ),
        "mission": (
            "Your Brand, Built at the Source — empowering global fitness brands and gyms with durable, reliable strength equipment "
            "to support healthier lives and fitness accessibility worldwide."
        ),
        "exclusions": "power rack, squat cage, weight bench, cable machine, smith machine, treadmill, elliptical, rowing machine, exercise bike",
        "compliance_text": "",
        "utm_campaign": "ironhue_launch",
        "active_platforms": ["instagram", "facebook", "threads", "youtube", "pinterest"],
        "skipped_platforms": ["linkedin"],
        "theme": {
            "primary_dark": "#17191D",
            "accent_color": "#C8102E",
            "ribbon_colors": ["#C8102E", "#0052B4", "#F0B400", "#168A45"],
            "logo_dark_svg": logo_dark,
            "logo_white_svg": logo_white,
        },
        "paths": {
            "vault_root": cfg["paths"]["vault_root"],
            "manifest_csv": cfg["paths"]["manifest_csv"],
            "output_root": cfg["paths"]["output_root"],
            "jianying_root": cfg["paths"]["jianying_root"],
        },
        "product_lines": IRONHUE_DEFAULT_PRODUCT_LINES,
        "created_at": int(time.time()),
        "updated_at": int(time.time()),
    }
    p.write_text(json.dumps(brand, ensure_ascii=False, indent=2), encoding="utf-8")
    return brand


def _extract_brand_mark_svg(brand: Dict[str, Any]) -> str:
    """Extract a clean square-friendly official website logo mark SVG from the brand's own Theme SVGs."""
    th = brand.get("theme") or {}
    explicit = (th.get("logo_mark_svg") or "").strip()
    if explicit:
        return explicit

    vert = (th.get("logo_vertical_white_svg") or "").strip()
    dark = (th.get("logo_dark_svg") or "").strip()
    white = (th.get("logo_white_svg") or "").strip()

    # Case 1: Vertical lockup has an embedded standalone icon <image> + separate <text> (e.g. Genesis official golden G mark)
    if vert and "<image" in vert and "<text" in vert:
        m = re.search(r'<image\b[^>]*href="([^"]+)"[^>]*/?>', vert)
        if m:
            href = m.group(1)
            return (
                '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">'
                f'<image x="6" y="6" width="88" height="88" preserveAspectRatio="xMidYMid meet" href="{href}"/>'
                '</svg>'
            )

    # Case 2: Horizontal dark logo has an embedded standalone left icon <image> + separate <text> (e.g. Velaturo official painter mark)
    if dark and "<image" in dark and "<text" in dark:
        m = re.search(r'<image\b[^>]*href="([^"]+)"[^>]*/?>', dark)
        if m:
            href = m.group(1)
            return (
                '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">'
                f'<image x="4" y="8" width="92" height="84" preserveAspectRatio="xMidYMid meet" href="{href}"/>'
                '</svg>'
            )

    # Case 3: Pure vector horizontal logo whose first top-level <g> is the standalone left symbol (e.g. IRONHUE barbell plate ring)
    if dark and "<image" not in dark and 'translate(76.5 50)' in dark:
        m = re.search(r'(<g transform="translate\(76\.5 50\)[^"]*">.*?</g></g>)', dark, re.S)
        if m:
            return (
                '<svg xmlns="http://www.w3.org/2000/svg" viewBox="-12 -22 177 144">'
                f'{m.group(1)}'
                '</svg>'
            )

    # Fallback: use official dark SVG (or white SVG) directly so any future brand always renders its real website logo
    return dark or white


def list_brands() -> List[Dict[str, Any]]:
    ensure_default_ironhue_brand()
    out = []
    for f in sorted(BRANDS_DIR.glob("*.json")):
        try:
            b = json.loads(f.read_text(encoding="utf-8"))
            th = b.get("theme") or {}
            out.append({
                "id": b["id"],
                "name": b["name"],
                "tagline": b.get("tagline", ""),
                "business_model": b.get("business_model", "B2B_OEM"),
                "website": b.get("website", ""),
                "accent_color": th.get("accent_color", "#C8102E"),
                "primary_dark": th.get("primary_dark", "#17191D"),
                "logo_mark_svg": _extract_brand_mark_svg(b),
                "active_platforms": b.get("active_platforms", []),
                "product_lines_count": len(b.get("product_lines", [])),
            })
        except Exception:
            continue
    return out


def load_brand(brand_id: str = "ironhue") -> Dict[str, Any]:
    ensure_default_ironhue_brand()
    p = BRANDS_DIR / f"{brand_id}.json"
    if not p.exists():
        p = BRANDS_DIR / "ironhue.json"
    return json.loads(p.read_text(encoding="utf-8"))


def save_brand(brand: Dict[str, Any]) -> Dict[str, Any]:
    bid = safe_slug(brand.get("id") or brand.get("name") or "brand")
    brand["id"] = bid
    brand["updated_at"] = int(time.time())
    theme = brand.setdefault("theme", {})
    accent = theme.get("accent_color") or "#C8102E"
    dark = theme.get("primary_dark") or "#17191D"
    if not theme.get("logo_white_svg"):
        theme["logo_white_svg"] = _default_logo_svg(brand["name"], "#FFFFFF", accent)
    if not theme.get("logo_dark_svg"):
        theme["logo_dark_svg"] = _default_logo_svg(brand["name"], dark, accent)
    if not theme.get("ribbon_colors"):
        theme["ribbon_colors"] = [accent, dark]
    p = BRANDS_DIR / f"{bid}.json"
    p.write_text(json.dumps(brand, ensure_ascii=False, indent=2), encoding="utf-8")
    (UPLOADS_DIR / bid).mkdir(parents=True, exist_ok=True)
    return brand


def create_new_brand(payload: Dict[str, Any]) -> Dict[str, Any]:
    cfg = load_config()
    name = (payload.get("name") or "NewBrand").strip()
    bid = safe_slug(payload.get("id") or name)
    if (BRANDS_DIR / f"{bid}.json").exists():
        bid = f"{bid}_{uuid.uuid4().hex[:4]}"

    accent = payload.get("accent_color") or "#C8102E"
    dark = payload.get("primary_dark") or "#17191D"
    ws_root = Path(cfg["paths"]["workspace_root"])
    brand_out = ws_root / name.upper() / "01_每期发布成品"
    brand_vault = UPLOADS_DIR / bid
    brand_vault.mkdir(parents=True, exist_ok=True)

    lines = payload.get("product_lines") or [
        {"code": f"{bid[:3].upper()}-01", "name": "Core Product Line", "cn": "主力产品线", "batch": "Core"},
    ]
    active_plats = payload.get("active_platforms") or ["instagram", "facebook", "threads", "youtube", "pinterest"]
    skipped = [x["id"] for x in ALL_PLATFORMS if x["id"] not in active_plats]

    brand = {
        "id": bid,
        "name": name,
        "tagline": payload.get("tagline") or f"{name} 社媒内容空间",
        "business_model": payload.get("business_model") or "B2B_OEM",
        "oem_only": bool(payload.get("oem_only", (payload.get("business_model") or "B2B_OEM") == "B2B_OEM")),
        "language": payload.get("language") or "en",
        "website": payload.get("website") or f"https://{bid}.com/",
        "email": payload.get("email") or f"sales@{bid}.com",
        "positioning": payload.get("positioning") or f"{name} commercial & brand social media content workspace.",
        "mission": payload.get("mission") or "",
        "exclusions": payload.get("exclusions") or "",
        "compliance_text": payload.get("compliance_text") or "",
        "utm_campaign": f"{bid}_social",
        "active_platforms": active_plats,
        "skipped_platforms": skipped,
        "theme": {
            "primary_dark": dark,
            "accent_color": accent,
            "ribbon_colors": payload.get("ribbon_colors") or [accent, dark],
            "logo_dark_svg": payload.get("logo_dark_svg") or _default_logo_svg(name, dark, accent),
            "logo_white_svg": payload.get("logo_white_svg") or _default_logo_svg(name, "#FFFFFF", accent),
        },
        "paths": {
            "vault_root": payload.get("vault_root") or str(brand_vault),
            "manifest_csv": payload.get("manifest_csv") or "",
            "output_root": payload.get("output_root") or str(brand_out),
            "jianying_root": cfg["paths"]["jianying_root"],
        },
        "product_lines": lines,
        "created_at": int(time.time()),
        "updated_at": int(time.time()),
    }
    return save_brand(brand)


def get_brand_svgs(brand_id: str = "ironhue") -> Dict[str, str]:
    b = load_brand(brand_id)
    th = b.get("theme", {})
    return {
        "dark": th.get("logo_dark_svg") or _default_logo_svg(b["name"], "#17191D", "#C8102E"),
        "white": th.get("logo_white_svg") or _default_logo_svg(b["name"], "#FFFFFF", "#C8102E"),
    }


# --- Verified Clean Clips Library (reusable across campaigns per brand) ---
def _clips_file(brand_id: str) -> Path:
    return CLIPS_DIR / f"{brand_id}_clips.json"


def _seed_ironhue_verified_clips() -> List[Dict[str, Any]]:
    vault = Path(load_brand("ironhue")["paths"]["vault_root"])
    candidates = [
        (
            "绿液态聚氨酯浇注拉丝（无标黄金开场）",
            vault / r"00_B2B_Trust_Refs_信任背书参考\C_Manufacturing_Container_Ref_工厂工艺与装柜\TR-MFG-VID-0006_工厂装柜参考_chinesefactory_1920x1080_14s.mp4",
            0.45, 3.15, 3.2, "center", 1.05, "01 / LIQUID PU CASTING", "Pouring around CNC steel hub", "浇注工艺",
        ),
        (
            "蓝液态聚氨酯热压排模浇注（无标）",
            vault / r"00_B2B_Trust_Refs_信任背书参考\C_Manufacturing_Container_Ref_工厂工艺与装柜\TR-MFG-VID-0005_工厂装柜参考_chinesefactory_1280x720_17s.mp4",
            2.30, 6.60, 3.6, "center", 1.05, "02 / HEATED MOULD POURING", "Multi-station temperature control", "浇注工艺",
        ),
        (
            "液压冲压不锈钢中芯钢圈（100%无标实拍）",
            vault / r"02_Weight_Plates_杠铃片\IH-WP-URBP_聚氨酯缓冲片\IH-WP-URBP-VID-0010_聚氨酯缓冲片_fannywu_1280x720_37s.mp4",
            10.5, 17.0, 4.2, "center", 1.04, "03 / HYDRAULIC HUB PRESS", "Stainless steel center lock-in", "核心结构",
        ),
        (
            "绿聚氨酯片脱模美工刀修边（避开ULTERON）",
            vault / r"00_B2B_Trust_Refs_信任背书参考\C_Manufacturing_Container_Ref_工厂工艺与装柜\TR-MFG-VID-0006_工厂装柜参考_chinesefactory_1920x1080_14s.mp4",
            5.45, 8.45, 3.4, "center", 1.25, "04 / DEMOULD & HAND TRIM", "Clean edge & matte finish", "精修质检",
        ),
        (
            "戴手套工业数显卡尺实测钢圈内径（无标）",
            vault / r"00_B2B_Trust_Refs_信任背书参考\C_Manufacturing_Container_Ref_工厂工艺与装柜\TR-MFG-VID-0004_工厂装柜参考_luxiaojunsport_1920x1080_156s.mp4",
            125.6, 131.6, 3.4, "center", 1.06, "05 / 50.4mm HUB CALIPER QC", "Bore & finish inspection", "质检测量",
        ),
    ]
    seeded = []
    for name, path, s, e, dur, foc, zm, st, sub, tag in candidates:
        if path.exists():
            seeded.append({
                "id": f"vc_{uuid.uuid4().hex[:8]}",
                "brand_id": "ironhue",
                "name": name,
                "tag": tag,
                "abs_path": str(path),
                "file_name": path.name,
                "start": s,
                "end": e,
                "duration": dur,
                "focus": foc,
                "zoom": zm,
                "step_title": st,
                "step_sub": sub,
                "created_at": int(time.time()),
            })
    return seeded


def list_verified_clips(brand_id: str = "ironhue") -> List[Dict[str, Any]]:
    fp = _clips_file(brand_id)
    if not fp.exists():
        if brand_id == "ironhue":
            items = _seed_ironhue_verified_clips()
            fp.write_text(json.dumps(items, ensure_ascii=False, indent=2), encoding="utf-8")
            return items
        return []
    raw = json.loads(fp.read_text(encoding="utf-8"))
    if isinstance(raw, dict):
        return raw.get("clips") if isinstance(raw.get("clips"), list) else []
    return raw if isinstance(raw, list) else []


def save_verified_clip(brand_id: str, clip: Dict[str, Any]) -> Dict[str, Any]:
    items = list_verified_clips(brand_id)
    rec = {
        "id": clip.get("id") or f"vc_{uuid.uuid4().hex[:8]}",
        "brand_id": brand_id,
        "name": clip.get("name") or clip.get("step_title") or "干净实拍镜头",
        "tag": clip.get("tag") or "已核验无标",
        "abs_path": clip["abs_path"],
        "file_name": Path(clip["abs_path"]).name,
        "start": float(clip.get("start", 0.0)),
        "end": float(clip.get("end", 3.5)),
        "duration": float(clip.get("duration", 3.2)),
        "focus": clip.get("focus", "center"),
        "zoom": float(clip.get("zoom", 1.05)),
        "step_title": clip.get("step_title", ""),
        "step_sub": clip.get("step_sub", ""),
        "created_at": int(time.time()),
    }
    items.insert(0, rec)
    _clips_file(brand_id).write_text(json.dumps(items, ensure_ascii=False, indent=2), encoding="utf-8")
    return rec


def delete_verified_clip(brand_id: str, clip_id: str) -> bool:
    items = list_verified_clips(brand_id)
    n_items = [x for x in items if x.get("id") != clip_id]
    if len(n_items) == len(items):
        return False
    _clips_file(brand_id).write_text(json.dumps(n_items, ensure_ascii=False, indent=2), encoding="utf-8")
    return True


# --- Campaigns / Projects CRUD (Multi-brand isolated) ---
def default_project_payload(
    brand_id: str = "ironhue",
    issue_no: int = 4,
    title_cn: str = "OEM私标定制Logo",
    sku_code: str = "",
    template_id: str = "custom_oem_logo",
    topic_brief: str = "",
    scheduled_date: str = "",
) -> Dict[str, Any]:
    brand = load_brand(brand_id)
    lines = brand.get("product_lines") or [{"code": "CORE", "name": "Core Line", "cn": "主力线"}]
    sku = next((p for p in lines if p["code"] == sku_code), lines[0])
    tpl = next((t for t in CONTENT_TEMPLATES if t["id"] == template_id), CONTENT_TEMPLATES[0])
    pid = f"{brand_id}_p{issue_no:02d}_{uuid.uuid4().hex[:6]}"
    return {
        "id": pid,
        "brand_id": brand_id,
        "issue_no": issue_no,
        "title_cn": title_cn,
        "folder_name": f"第{issue_no}期_{title_cn}",
        "slug": f"post{issue_no:02d}_{safe_slug(sku['name'])}",
        "sku_code": sku["code"],
        "sku_name": sku["name"],
        "sku_cn": sku["cn"],
        "template_id": template_id,
        "topic_brief": topic_brief,
        "status": "draft",
        "scheduled_date": scheduled_date or "",
        "published_links": {},
        "created_at": int(time.time()),
        "updated_at": int(time.time()),
        "copy": {
            "cover_kicker": tpl["cover_kicker"],
            "cover_headline": "BUILT FOR YOUR BRAND",
            "cover_badge": tpl["cover_badge"],
            "cover_steps": "YOUR LOGO · PANTONE · ZERO PEELING · OEM FACTORY",
            "pin_headline": "YOUR BRAND.\nBUILT AT THE SOURCE.",
            "pin_sub": "MOULDED-IN YOUR LOGO · PANTONE COLORS · OEM FACTORY",
            "post45_headline": "YOUR LOGO.\nMOULDED TO LAST.",
            "post45_sub": "PURE B2B OEM · PANTONE MATCH · GLOBAL SUPPLY",
            "yt169_kicker": f"{brand['name']} · PURE OEM FACTORY",
            "yt169_headline": "BUILT FOR YOUR BRAND",
            "yt169_badge": tpl["cover_badge"],
            "yt169_sub": "YOUR LOGO · PANTONE COLORS · MIXED CONTAINER",
            "ig_caption": "",
            "fb_caption": "",
            "th_caption": "",
            "yt_title": "",
            "yt_desc": "",
            "yt_pinned": "",
            "pin_title": "",
            "pin_desc": "",
            "wa_caption": "",
            "li_caption": "",
            "li_comment": "",
            "catalog_cards": [],
        },
        "i2i_images": [],
        "timeline_clips": [],
        "visual_picks": {
            "cover_bg": "",
            "cover_bg_x": 55,
            "cover_bg_y": 50,
            "cover_bg_pos": "55% 50%",
            "pin_bg": "",
            "post45_bg": "",
            "yt169_left": "",
            "yt169_right": "",
            "bonus45_bg": "",
        },
        "outputs": {
            "last_render_at": None,
            "last_video_at": None,
            "last_export_at": None,
            "export_dir": "",
            "zip_path": "",
            "zip_size_mb": 0,
            "draft_dir": "",
            "video_report": {},
            "visuals_map": {},
            "dashboard_path": "",
        },
    }


def _normalize_project(data: Dict[str, Any]) -> Dict[str, Any]:
    data.setdefault("brand_id", "ironhue")
    data.setdefault("status", "draft")
    data.setdefault("scheduled_date", "")
    data.setdefault("published_links", {})
    vp = data.setdefault("visual_picks", {})
    if "cover_bg_x" not in vp:
        pos = (vp.get("cover_bg_pos") or "55% 50%").replace("%", "").split()
        try:
            vp["cover_bg_x"] = int(float(pos[0]))
            vp["cover_bg_y"] = int(float(pos[1])) if len(pos) > 1 else 50
        except Exception:
            vp["cover_bg_x"], vp["cover_bg_y"] = 55, 50
    vp["cover_bg_pos"] = f"{vp['cover_bg_x']}% {vp['cover_bg_y']}%"
    return data


def list_projects(brand_id: Optional[str] = None) -> List[Dict[str, Any]]:
    with PROJECT_LOCK:
        return _project_summaries(brand_id)


def _project_summaries(brand_id: Optional[str]) -> List[Dict[str, Any]]:
    items = []
    for f in sorted(PROJECTS_DIR.glob("*.json"), key=lambda x: x.stat().st_mtime, reverse=True):
        try:
            data = _normalize_project(json.loads(f.read_text(encoding="utf-8")))
            if brand_id and data.get("brand_id") != brand_id:
                continue
            vp = data.get("visual_picks") or {}
            vmap = (data.get("outputs") or {}).get("visuals_map") or {}
            i2i_list = data.get("i2i_images") or []
            clean_i2i = next(
                (x.get("abs_path") for x in i2i_list if x.get("abs_path") and x.get("mode") == "gallery_carousel_slide" and Path(x["abs_path"]).is_file()),
                "",
            ) or next(
                (x.get("abs_path") for x in i2i_list if x.get("abs_path") and Path(x["abs_path"]).is_file()),
                "",
            )
            # Prefer clean text-free photography for gallery cards & week schedule thumbnails
            # so landscape cards never crop text-heavy 9:16 posters mid-headline.
            candidates = [
                vp.get("cover_bg"),
                vp.get("post45_bg"),
                clean_i2i,
                vp.get("pin_bg"),
                vmap.get("post_4x5"),
                vmap.get("cover_9x16"),
            ]
            cover_thumb = next((p for p in candidates if p and Path(p).is_file()), "") or next((p for p in candidates if p), "")
            items.append({
                "id": data["id"],
                "brand_id": data["brand_id"],
                "issue_no": data.get("issue_no", 0),
                "title_cn": data.get("title_cn", ""),
                "folder_name": data.get("folder_name", ""),
                "sku_code": data.get("sku_code", ""),
                "sku_cn": data.get("sku_cn", ""),
                "template_id": data.get("template_id", ""),
                "status": data.get("status", "draft"),
                "scheduled_date": data.get("scheduled_date", ""),
                "published_links": data.get("published_links", {}),
                "updated_at": data.get("updated_at", 0),
                "clips_count": len(data.get("timeline_clips", [])),
                "i2i_count": len(data.get("i2i_images", [])),
                "has_export": bool(data.get("outputs", {}).get("zip_path")),
                "cover_thumb": cover_thumb or "",
                "ig_grid_thumb": next(
                    (p for p in [vmap.get("ig_clean_post_4x5"), vmap.get("ig_clean_cover_9x16"), cover_thumb] if p and Path(p).is_file()),
                    cover_thumb or "",
                ),
                "aesthetic_preset": data.get("aesthetic_preset") or "",
                "minimal_mark": data.get("minimal_mark") or "center_logo",
                "grade_preset": data.get("grade_preset") or "original",
                "grid_order": data.get("grid_order"),
                "has_video": bool((data.get("outputs") or {}).get("video_report", {}).get("main_9x16", {}).get("file")),
            })
        except Exception:
            continue
    return items


def load_project(project_id: str) -> Optional[Dict[str, Any]]:
    with PROJECT_LOCK:
        p = PROJECTS_DIR / f"{project_id}.json"
        if not p.exists():
            return None
        return _normalize_project(json.loads(p.read_text(encoding="utf-8")))


def save_project(project: Dict[str, Any]) -> Dict[str, Any]:
    with PROJECT_LOCK:
        project = _normalize_project(project)
        project["updated_at"] = int(time.time())
        project["revision"] = uuid.uuid4().hex
        project["folder_name"] = f"第{project['issue_no']}期_{project['title_cn']}"
        p = PROJECTS_DIR / f"{project['id']}.json"
        tmp = p.with_suffix(f".{project['revision']}.tmp")
        try:
            tmp.write_text(json.dumps(project, ensure_ascii=False, indent=2), encoding="utf-8")
            tmp.replace(p)
        finally:
            tmp.unlink(missing_ok=True)
        return project


def delete_project(project_id: str) -> bool:
    with PROJECT_LOCK:
        p = PROJECTS_DIR / f"{project_id}.json"
        if p.exists():
            p.unlink()
            return True
        return False
