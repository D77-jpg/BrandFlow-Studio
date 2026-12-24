import base64
import json
import time
import urllib.request
import uuid
from pathlib import Path
from typing import Any, Dict, List
from PIL import Image

from app.settings import I2I_DIR, load_brand, load_config


def get_brand_refresh_presets(brand_id: str = "ironhue") -> List[Dict[str, str]]:
    brand = load_brand(brand_id)
    bname = brand["name"].upper()
    accent = brand.get("theme", {}).get("accent_color", "#C8102E")
    oem_only = bool(brand.get("oem_only", brand.get("business_model") == "B2B_OEM"))
    industry = (brand.get("industry") or "").lower()

    if industry == "luxury_packaging":
        return [
            {
                "id": "pkg_quiet_luxury_suite",
                "name": "静奢袋盒套装棚拍升级（去杂标/深祖母绿暖石材侧光）",
                "size": "1024x1536",
                "prompt": (
                    "Transform this reference packaging photo into an ultra-refined vertical 2:3 quiet-luxury editorial studio photograph for a bespoke jewelry and cosmetics packaging manufacturer. "
                    "COMPLETELY REMOVE any third-party brand logos, labels or text. Style the color-matched drawstring pouch and rigid gift box neatly on warm travertine stone or pale limestone with soft directional morning window light, "
                    "highlighting dense velvet/cotton fabric weave, crisp 90-degree rigid board edges, and woven satin ribbon detail. Calm European luxury aesthetic, zero CGI gloss, zero watermarks."
                ),
            },
            {
                "id": "pkg_your_logo_foil",
                "name": "私标定制位「YOUR LOGO」香槟金热烫金特写（B2B 强转化图）",
                "size": "1024x1536",
                "prompt": (
                    "Transform this reference packaging photo into a razor-sharp macro vertical 2:3 showcase of custom hot champagne-gold foil stamping on a luxury velvet drawstring pouch or matte rigid gift box. "
                    "COMPLETELY REMOVE all original third-party logos and cleanly stamp crisp metallic champagne-gold uppercase lettering reading 'YOUR LOGO' in the centered branding area so B2B brand founders immediately visualize their own mark. "
                    "Authentic directional raking light, real fabric nap and matte paperboard texture, shallow depth of field, zero watermarks."
                ),
            },
            {
                "id": "pkg_fabric_macro_editorial",
                "name": "六大面料微距触感增强（丝绒/超纤/缎面/有机棉麻）",
                "size": "1024x1536",
                "prompt": (
                    "Natural daylight macro commercial enhancement of this custom fabric drawstring pouch, highlighting authentic textile weave, plush velvet pile or raw organic cotton slub, tightly braided double drawstrings, and neat perimeter stitching. "
                    "Remove any distracting logos or cluttered backgrounds, placing the pouch on warm neutral travertine stone with soft organic shadows. Honest tactile realism, zero text, zero watermarks."
                ),
            },
            {
                "id": "pkg_eco_ppwr_clean",
                "name": "FSC / GRS 环保与欧盟 PPWR 合规自然光大片",
                "size": "1024x1536",
                "prompt": (
                    "Transform this packaging reference into a bright European minimalist sustainable-luxury studio photograph celebrating plastic-free eco packaging: uncoated FSC rigid paperboard boxes, unbleached recycled/organic cotton fabric pouches, molded paper pulp inserts, and natural cotton twill drawstrings on light ash wood in sunlit daylight. "
                    "Zero third-party logos, zero plastic sheen, honest matte natural material textures, zero watermarks."
                ),
            },
        ]

    if industry == "art_studio":
        return [
            {
                "id": "art_clean_gallery_wall",
                "name": "纯实拍画作精修（去边缘杂物/保留真实笔触肌理）",
                "size": "1024x1536",
                "prompt": (
                    "Clean archival-grade documentary photograph cleanup of this real hand-painted acrylic canvas artwork. "
                    "Preserve 100% of the authentic hand-painted brushwork, impasto palette-knife ridges, raw canvas weave, and exact pigment colours without altering the painting composition. "
                    "Only clean subtle background distractions or corner watermarks while keeping natural daylight gallery realism. Zero CGI sheen, zero added text or logos."
                ),
            },
            {
                "id": "art_interior_staging_ref",
                "name": "室内挂画场景氛围参考（仅作排版/视觉参考）",
                "size": "1024x1536",
                "prompt": (
                    "Place this exact hand-painted canvas artwork neutrally on a quiet warm linen plaster wall inside a minimalist European residence or boutique hotel corridor with soft natural side window light. "
                    "Keep the painting brushwork and proportions faithful, natural cast shadow behind the stretched canvas edge, calm editorial interior photography, zero watermarks, zero logos."
                ),
            },
            {
                "id": "art_raking_light_macro",
                "name": "侧光笔触与亚麻画布细节增强（手绘鉴别用）",
                "size": "1024x1536",
                "prompt": (
                    "Natural daylight macro documentary enhancement of this hand-painted acrylic canvas detail showing authentic raking-light paint ridges, layered dark underpainting, and real hand-painted edges. "
                    "Keep exact original brushwork and pigment honesty, realistic 50mm lens sharpness, zero AI smoothing, zero logos."
                ),
            },
        ]

    if oem_only:
        return [
            {
                "id": "oem_blank_sample",
                "name": "纯净无标 OEM 工厂样件（默认推荐 · 零第三方商标）",
                "size": "1024x1536",
                "prompt": (
                    "Transform this reference product photo into an authentic vertical 2:3 commercial documentary photograph of an unbranded blank OEM factory sample ready for private-label customization. "
                    "COMPLETELY REMOVE every original third-party brand logo, slogan, corner badge, and trademark text while keeping standard weight numerals (e.g. 20 KG / 45 LB) clean. "
                    "Keep ultra-realistic fine matte urethane/rubber texture, authentic machined stainless steel hardware, honest workshop/gym overhead lighting, and natural camera sensor grain. "
                    "Zero AI plastic gloss, zero watermarks, zero third-party logos."
                ),
            },
            {
                "id": "oem_your_logo_macro",
                "name": "客户定制位「YOUR LOGO」模内嵌入特写（私标卖点大图）",
                "size": "1024x1536",
                "prompt": (
                    "Transform this reference photo into a crisp vertical 2:3 B2B private-label customization showcase close-up. "
                    "COMPLETELY REMOVE all original third-party brand logos, emblems, and trademarks. "
                    "In the primary branding zone on the product face, seamlessly embed clean flush moulded-in white uppercase lettering reading 'YOUR LOGO' (so global B2B buyers instantly see where their own brand goes), keeping standard weight markings crisp. "
                    "Authentic directional lighting, honest surface texture and micro-grain, shallow depth of field, zero CGI plastic look, zero other brand logos."
                ),
            },
            {
                "id": "oem_pantone_lineup",
                "name": "全 Pantone 定制色 OEM 阵列实景（Pinterest 高搜美学图）",
                "size": "1024x1536",
                "prompt": (
                    "Transform this reference photo into a commercial showroom vertical 2:3 photograph showcasing custom Pantone-matched OEM free weights for private-label gym brands. "
                    "COMPLETELY REMOVE all third-party logos and leave clean unbranded or subtle flush 'YOUR LOGO' custom branding zones with accurate weight markings. "
                    "Arrange the vibrant matte colour-matched units neatly on dark commercial gym flooring against a minimalist dark architectural concrete wall with soft directional overhead lighting. "
                    "Leave the upper 22% clean for headline breathing space. Shot on full-frame 50mm f/2.8, authentic shadows and real surface grain, zero watermarks."
                ),
            },
            {
                "id": "oem_workshop_candid",
                "name": "工厂车间真实随手拍（无标裸件 · 水泥地/出口托盘）",
                "size": "1024x1536",
                "prompt": (
                    "Transform this reference product photo into an authentic smartphone documentary photograph inside a bright modern free-weights manufacturing workshop. "
                    "COMPLETELY REMOVE all original third-party brand logos and trademarks, leaving clean unbranded OEM factory finish ready for client branding. "
                    "Place the product naturally on a clean light-grey industrial concrete floor or wooden export pallet with subtle real workshop background and bright overhead LEDs. "
                    "Natural candid smartphone photography look, honest industrial lighting, zero overly polished CGI ad glow, zero watermarks, zero third-party logos."
                ),
            },
        ]

    return [
        {
            "id": "moulded_product_macro",
            "name": f"模内嵌入 {bname} 品牌标识微距（高端产品特写）",
            "size": "1024x1536",
            "prompt": (
                f"Transform this commercial product reference photo into a crisp vertical 2:3 editorial showcase macro shot for {bname}. "
                f"COMPLETELY REMOVE every original third-party brand logo, slogan, and trademark text. "
                f"Keep ultra-realistic fine matte surface texture and precision machined metal hardware. "
                f"Embed crisp white flush moulded-in branding cleanly onto the product face: bold geometric sans-serif '{bname}' with accurate clean spec/weight markings. "
                f"Natural directional commercial studio lighting, authentic surface grain, razor-sharp reflections, zero CGI plastic look, zero watermarks, zero other brand logos."
            ),
        },
        {
            "id": "custom_endcap_detail",
            "name": f"端盖/局部定制 {bname} 标志特写",
            "size": "1024x1536",
            "prompt": (
                f"Transform this reference photo into a crisp vertical 2:3 branding showcase close-up for {bname}. "
                f"COMPLETELY REMOVE all original brand logos, emblems, and third-party text. "
                f"Keep authentic commercial material texture and precision hardware. "
                f"In the clean focal branding zone, embed a crisp flush moulded-in custom logo: a minimalist geometric accent icon ({accent}) above bold white uppercase '{bname}', with clean spec markings beneath it. "
                f"Moody natural overhead commercial lighting, shallow depth of field, authentic photographic grain, zero AI plastic gloss, zero other logos."
            ),
        },
        {
            "id": "clean_factory_unbranded",
            "name": "纯无标真实实拍（彻底抹除第三方商标）",
            "size": "1024x1536",
            "prompt": (
                "Transform this reference product photo into an authentic smartphone documentary photograph inside a bright modern workshop. "
                "COMPLETELY REMOVE all original third-party brand logos and trademarks, leaving clean unbranded commercial finish. "
                "Natural candid smartphone photography look, honest industrial lighting, zero overly polished CGI ad glow, zero watermarks, zero third-party logos."
            ),
        },
    ]


def _encode_image_uri(path: Path) -> str:
    im = Image.open(path).convert("RGB")
    im.thumbnail((1536, 1536))
    tmp = I2I_DIR / f"_enc_{uuid.uuid4().hex[:8]}.jpg"
    im.save(tmp, "JPEG", quality=92)
    b64 = base64.b64encode(tmp.read_bytes()).decode("ascii")
    tmp.unlink(missing_ok=True)
    return f"data:image/jpeg;base64,{b64}"


def run_i2i_transform(
    source_abs_path: str,
    prompt: str,
    size: str = "1024x1536",
    project_id: str = "shared",
    label: str = "品牌焕新成图",
) -> Dict[str, Any]:
    cfg = load_config()
    api_base = cfg["apis"]["image_base_url"].rstrip("/")
    api_key = cfg["apis"]["image_api_key"].strip()
    model = cfg["apis"].get("image_model") or "gpt-image-2.6-flare"

    src = Path(source_abs_path)
    if not src.exists():
        raise FileNotFoundError(f"参考原图不存在: {source_abs_path}")

    proj_dir = I2I_DIR / project_id
    proj_dir.mkdir(parents=True, exist_ok=True)
    out_name = f"refresh_{int(time.time())}_{uuid.uuid4().hex[:6]}.jpg"
    out_path = proj_dir / out_name

    data_uri = _encode_image_uri(src)
    payload = json.dumps({
        "model": model,
        "prompt": prompt,
        "images": [{"image_url": data_uri}],
        "size": size,
        "n": 1,
    }).encode("utf-8")

    last_err = None
    for attempt in range(1, 5):
        try:
            req = urllib.request.Request(
                f"{api_base}/images/edits",
                data=payload,
                headers={
                    "Authorization": f"Bearer {api_key}",
                    "Content-Type": "application/json",
                },
                method="POST",
            )
            with urllib.request.urlopen(req, timeout=180) as resp:
                body = json.loads(resp.read().decode("utf-8"))
            item = body["data"][0]
            if item.get("b64_json"):
                raw = base64.b64decode(item["b64_json"])
            elif item.get("url"):
                with urllib.request.urlopen(item["url"], timeout=120) as ir:
                    raw = ir.read()
            else:
                raise RuntimeError(f"图像接口返回字段异常: {list(item.keys())}")

            tmp_raw = proj_dir / f"_raw_{out_name}.bin"
            tmp_raw.write_bytes(raw)
            img = Image.open(tmp_raw).convert("RGB")
            img.save(out_path, "JPEG", quality=94, subsampling=0)
            tmp_raw.unlink(missing_ok=True)
            return {
                "id": uuid.uuid4().hex[:8],
                "label": label,
                "source_path": str(src),
                "abs_path": str(out_path),
                "rel_cache": f"i2i/{project_id}/{out_name}",
                "width": img.width,
                "height": img.height,
                "size_kb": round(out_path.stat().st_size / 1024, 1),
                "prompt": prompt,
                "created_at": int(time.time()),
            }
        except Exception as e:
            last_err = e
            time.sleep(3)

    raise RuntimeError(f"品牌焕新改图重试 4 次后仍失败: {last_err}")
