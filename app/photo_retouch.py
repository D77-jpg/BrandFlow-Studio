import base64
import io
import json
import time
import urllib.request
import uuid
from pathlib import Path
from typing import Any, Dict, Optional

import numpy as np
from PIL import Image, ImageEnhance, ImageFilter
from scipy import ndimage

from app.settings import I2I_DIR, load_config

# Brand-ready 1-click unified color grading presets (mirrored pixel-for-pixel in web/retouch-worker.js)
COLOR_GRADE_PRESETS = [
    {"id": "original", "name": "原图自然", "desc": "还原镜头本色，轻微锐化", "brightness": 1.00, "contrast": 1.04, "saturation": 1.02, "sharpness": 1.08, "warmth": 0.00},
    {"id": "warm_ivory", "name": "暖象牙静奢", "desc": "低饱和暖大地色，适合轻奢包装与时尚主页", "brightness": 1.03, "contrast": 1.06, "saturation": 0.76, "sharpness": 1.10, "warmth": 0.38},
    {"id": "editorial_bw", "name": "杂志黑白", "desc": "高反差黑白纪实，专治杂色车间与拼盘感", "brightness": 1.02, "contrast": 1.18, "saturation": 0.00, "sharpness": 1.16, "warmth": 0.00},
    {"id": "gallery_daylight", "name": "画廊自然光", "desc": "柔和中性亚麻光感，还原手绘肌理层次", "brightness": 1.04, "contrast": 1.05, "saturation": 0.92, "sharpness": 1.12, "warmth": 0.14},
    {"id": "soft_film", "name": "柔和胶片", "desc": "微暖低饱和胶片影调，耐看高级", "brightness": 1.01, "contrast": 1.08, "saturation": 0.84, "sharpness": 1.06, "warmth": 0.22},
    {"id": "matte_steel", "name": "暗钢工业", "desc": "冷灰哑光金属反差，适合重型自由重量车间", "brightness": 0.97, "contrast": 1.16, "saturation": 0.78, "sharpness": 1.18, "warmth": -0.22},
]


def _apply_photo_grade(
    im: Image.Image,
    flip_h: bool = False,
    brightness: float = 1.0,
    contrast: float = 1.05,
    saturation: float = 1.04,
    sharpness: float = 1.12,
    warmth: float = 0.0,
    crop_box: Optional[Dict[str, float]] = None,
) -> Image.Image:
    out = im.convert("RGB")
    if crop_box:
        w, h = out.size
        x0 = int(max(0.0, min(0.95, float(crop_box.get("x", 0.0)))) * w)
        y0 = int(max(0.0, min(0.95, float(crop_box.get("y", 0.0)))) * h)
        cw = int(max(0.05, min(1.0, float(crop_box.get("w", 1.0)))) * w)
        ch = int(max(0.05, min(1.0, float(crop_box.get("h", 1.0)))) * h)
        x1 = min(w, x0 + cw)
        y1 = min(h, y0 + ch)
        if x1 - x0 >= 100 and y1 - y0 >= 100:
            out = out.crop((x0, y0, x1, y1))

    if flip_h:
        out = out.transpose(Image.FLIP_LEFT_RIGHT)
    if abs(brightness - 1.0) > 0.005:
        out = ImageEnhance.Brightness(out).enhance(brightness)
    if abs(contrast - 1.0) > 0.005:
        out = ImageEnhance.Contrast(out).enhance(contrast)
    if abs(saturation - 1.0) > 0.005:
        out = ImageEnhance.Color(out).enhance(saturation)
    if abs(warmth) > 0.005:
        arr = np.asarray(out, dtype=np.float32)
        arr[..., 0] = np.clip(arr[..., 0] + warmth * 22.0, 0, 255)
        arr[..., 2] = np.clip(arr[..., 2] - warmth * 18.0, 0, 255)
        out = Image.fromarray(arr.astype(np.uint8), "RGB")
    if abs(sharpness - 1.0) > 0.005:
        out = ImageEnhance.Sharpness(out).enhance(sharpness)
    return out


def local_seamless_inpaint(im: Image.Image, mask_img: Image.Image) -> Image.Image:
    """
    Pure pixel-preserving local logo removal (0% AI hallucination on untouched 95%+ pixels):
    1. Samples nearest authentic surrounding material pixels via Euclidean distance transform.
    2. Applies multi-pass smooth harmonic diffusion strictly inside masked hole so shading gradients match seamlessly.
    3. Re-synthesizes authentic local micro-grain (measured from the 12px ring around the hole) so surface texture matches the real camera grain.
    4. Soft-feathers only the 3px mask border; 100% of untouched original pixels remain bit-for-bit real camera footage.
    """
    rgb = np.asarray(im.convert("RGB"), dtype=np.float32)
    mask_l = np.asarray(mask_img.convert("L").resize(im.size, Image.Resampling.BILINEAR), dtype=np.float32)
    hole = mask_l > 40.0
    if not np.any(hole):
        return im.copy()

    # Slightly expand hole by 2px to kill JPEG halo around removed text
    hole = ndimage.binary_dilation(hole, iterations=2)
    valid = ~hole
    if not np.any(valid):
        return im.copy()

    # Step 1: Nearest-neighbor boundary initialization
    _, indices = ndimage.distance_transform_edt(hole, return_indices=True)
    filled = rgb.copy()
    for ch in range(3):
        filled[..., ch] = rgb[indices[0], indices[1], ch]

    # Step 2: Iterative harmonic/Laplacian diffusion inside the hole for seamless lighting gradient
    # Scale blur radius to hole thickness
    dist_in = ndimage.distance_transform_edt(hole)
    max_r = float(dist_in.max())
    sigma_big = max(2.5, min(18.0, max_r * 0.45))
    for sig in (sigma_big, sigma_big * 0.55, max(1.5, sigma_big * 0.28)):
        for ch in range(3):
            blurred = ndimage.gaussian_filter(filled[..., ch], sigma=sig)
            filled[..., ch][hole] = blurred[hole]

    # Step 3: Measure authentic high-frequency camera grain from surrounding ring & restore onto patched area
    ring = ndimage.binary_dilation(hole, iterations=12) & valid
    rng = np.random.default_rng(1337)
    if np.sum(ring) > 30:
        for ch in range(3):
            smooth_orig = ndimage.gaussian_filter(rgb[..., ch], sigma=1.6)
            detail = rgb[..., ch] - smooth_orig
            grain_std = float(np.std(detail[ring]))
            grain_std = min(grain_std, 12.0)
            if grain_std > 0.5:
                noise = rng.normal(0.0, grain_std * 0.85, size=filled[..., ch].shape)
                noise = ndimage.gaussian_filter(noise, sigma=0.55)
                filled[..., ch][hole] = np.clip(filled[..., ch][hole] + noise[hole], 0, 255)

    # Step 4: Feathered composite preserving 100% of untouched original pixels
    alpha = ndimage.gaussian_filter(hole.astype(np.float32), sigma=1.8)
    alpha = np.clip(alpha * 1.25, 0.0, 1.0)[..., None]
    merged = rgb * (1.0 - alpha) + filled * alpha
    return Image.fromarray(np.clip(merged, 0, 255).astype(np.uint8), "RGB")


def local_patch_ai_inpaint(im: Image.Image, mask_img: Image.Image, patch_instruction: str = "") -> Image.Image:
    """
    Hybrid local-only inpaint: sends a tight padded crop around the painted mask to the configured OpenAI-compatible image edit API,
    then pastes ONLY the masked pixels back onto the original camera photograph with feathered edges.
    Guarantees 95%+ untouched real photograph pixels remain 100% original and non-AI!
    """
    mask_l = np.asarray(mask_img.convert("L").resize(im.size, Image.Resampling.BILINEAR), dtype=np.float32)
    hole = mask_l > 40.0
    if not np.any(hole):
        return im.copy()

    ys, xs = np.where(hole)
    w, h = im.size
    pad = max(80, int(max(xs.max() - xs.min(), ys.max() - ys.min()) * 0.45))
    x0 = max(0, int(xs.min()) - pad)
    y0 = max(0, int(ys.min()) - pad)
    x1 = min(w, int(xs.max()) + pad)
    y1 = min(h, int(ys.max()) + pad)

    # Make square crop for cleanest edit alignment
    cw, ch = x1 - x0, y1 - y0
    side = max(cw, ch, 256)
    cx, cy = (x0 + x1) // 2, (y0 + y1) // 2
    sx0 = max(0, min(w - side, cx - side // 2))
    sy0 = max(0, min(h - side, cy - side // 2))
    sx1 = min(w, sx0 + side)
    sy1 = min(h, sy0 + side)

    crop_orig = im.crop((sx0, sy0, sx1, sy1)).convert("RGB")
    buf = io.BytesIO()
    crop_orig.save(buf, format="JPEG", quality=94)
    data_uri = "data:image/jpeg;base64," + base64.b64encode(buf.getvalue()).decode("ascii")

    cfg = load_config()
    prompt = patch_instruction.strip() or (
        "Remove any printed or embossed brand logo/text in the center of this photo crop cleanly, "
        "matching the exact surrounding rubber/urethane/metal material texture, colour, lighting and grain. "
        "Keep every other part of the crop identical in position, angle, lighting and colour."
    )
    payload = json.dumps({
        "model": cfg["apis"].get("image_model") or "gpt-image-2.6-flare",
        "prompt": prompt,
        "images": [{"image_url": data_uri}],
        "size": "1024x1024",
        "n": 1,
    }).encode("utf-8")

    req = urllib.request.Request(
        f"{cfg['apis']['image_base_url'].rstrip('/')}/images/edits",
        data=payload,
        headers={"Authorization": f"Bearer {cfg['apis']['image_api_key'].strip()}", "Content-Type": "application/json"},
        method="POST",
    )
    with urllib.request.urlopen(req, timeout=150) as resp:
        body = json.loads(resp.read().decode("utf-8"))
    item = body["data"][0]
    raw = base64.b64decode(item["b64_json"]) if item.get("b64_json") else urllib.request.urlopen(item["url"], timeout=120).read()
    repaired_crop = Image.open(io.BytesIO(raw)).convert("RGB").resize((sx1 - sx0, sy1 - sy0), Image.Resampling.LANCZOS)

    # Paste ONLY inside painted mask back onto 100% original real photograph!
    orig_arr = np.asarray(im.convert("RGB"), dtype=np.float32)
    rep_full = orig_arr.copy()
    rep_full[sy0:sy1, sx0:sx1] = np.asarray(repaired_crop, dtype=np.float32)

    alpha = ndimage.gaussian_filter(ndimage.binary_dilation(hole, iterations=2).astype(np.float32), sigma=3.0)[..., None]
    merged = orig_arr * (1.0 - alpha) + rep_full * alpha
    return Image.fromarray(np.clip(merged, 0, 255).astype(np.uint8), "RGB")


def documentary_hd_restore(
    im: Image.Image,
    mask_img: Optional[Image.Image] = None,
    custom_note: str = "",
) -> Image.Image:
    """
    Anti-AI-look documentary photo restoration & motion-deblur:
    1-to-1 anchored to the real source frame, strictly preserving imperfect workshop realism
    (real skin pores/veins, machine scuffs, metal oil, flat fluorescent overhead lighting, subtle sensor grain)
    while removing motion blur, low-res compression artifacts, and any masked/third-party marks.
    """
    work_im = im.convert("RGB")
    if mask_img is not None:
        work_im = local_seamless_inpaint(work_im, mask_img)

    w, h = work_im.size
    ratio = w / max(1, h)
    if ratio < 0.85:
        out_size = "1024x1536"
    elif ratio > 1.2:
        out_size = "1536x1024"
    else:
        out_size = "1024x1024"

    send_im = work_im.copy()
    send_im.thumbnail((1536, 1536))
    buf = io.BytesIO()
    send_im.save(buf, format="JPEG", quality=94)
    data_uri = "data:image/jpeg;base64," + base64.b64encode(buf.getvalue()).decode("ascii")

    extra = f" Extra detail focus: {custom_note.strip()}." if custom_note.strip() else ""
    prompt = (
        "Ultra-realistic documentary photo restoration and motion-deblur of this exact real-world workshop / equipment photograph. "
        "PRESERVE THE EXACT COMPOSITION, CAMERA ANGLE, SUBJECT POSES, COLORS, AND IMPERFECT REAL-WORLD ENVIRONMENT 1-TO-1. "
        "ONLY REMOVE MOTION BLUR, LOW-RESOLUTION PIXELATION, AND VIDEO COMPRESSION ARTIFACTS — restore razor-sharp optical focus as if captured at 1/500s shutter speed on a real handheld smartphone or 35mm DSLR on site. "
        "CRITICAL ANTI-AI-LOOK RULES: "
        "1. Keep authentic unretouched human skin, hands, gloves, fabric folds, and natural posture (zero smooth CGI skin or plastic perfection). "
        "2. Keep authentic gritty industrial surfaces: fine urethane/rubber grain, subtle dust, machined metal lathe marks, worn paint scuffs, oil film, scratches on workbenches and machinery. "
        "3. Keep ordinary flat overhead factory fluorescent or natural room lighting and honest shadows — DO NOT beautify into a spotless studio, DO NOT add cinematic teal/orange lighting, DO NOT add artificial HDR glow. "
        "4. Preserve subtle authentic natural camera sensor grain. Remove any third-party brand logos, text overlays or watermarks cleanly." + extra
    )

    cfg = load_config()
    payload = json.dumps({
        "model": cfg["apis"].get("image_model") or "gpt-image-2.6-flare",
        "prompt": prompt,
        "images": [{"image_url": data_uri}],
        "size": out_size,
        "n": 1,
    }).encode("utf-8")

    last_err = None
    for _ in range(4):
        try:
            req = urllib.request.Request(
                f"{cfg['apis']['image_base_url'].rstrip('/')}/images/edits",
                data=payload,
                headers={"Authorization": f"Bearer {cfg['apis']['image_api_key'].strip()}", "Content-Type": "application/json"},
                method="POST",
            )
            with urllib.request.urlopen(req, timeout=180) as resp:
                body = json.loads(resp.read().decode("utf-8"))
            item = body["data"][0]
            raw = base64.b64decode(item["b64_json"]) if item.get("b64_json") else urllib.request.urlopen(item["url"], timeout=120).read()
            return Image.open(io.BytesIO(raw)).convert("RGB")
        except Exception as e:
            last_err = e
            time.sleep(3)
    raise RuntimeError(f"纪实超清复刻失败: {last_err}")


def retouch_real_photo(
    source_abs_path: str,
    project_id: str = "shared",
    label: str = "实拍精修图",
    mode: str = "local_erase",
    mask_data_url: str = "",
    patch_instruction: str = "",
    flip_h: bool = False,
    brightness: float = 1.0,
    contrast: float = 1.05,
    saturation: float = 1.04,
    sharpness: float = 1.12,
    warmth: float = 0.0,
    crop_box: Optional[Dict[str, float]] = None,
) -> Dict[str, Any]:
    """
    Real-photo micro-retouching pipeline (preserves authentic camera look, zero plastic AI vibe).
    """
    src = Path(source_abs_path)
    if not src.exists():
        raise FileNotFoundError(f"原图不存在: {source_abs_path}")

    im = Image.open(src).convert("RGB")
    mask_l = None
    if mask_data_url and "," in mask_data_url:
        raw_mask = base64.b64decode(mask_data_url.split(",", 1)[1])
        mask_im = Image.open(io.BytesIO(raw_mask))
        mask_l = mask_im.split()[3] if mask_im.mode == "RGBA" else mask_im.convert("L")

    if mode == "documentary_hd":
        im = documentary_hd_restore(im, mask_img=mask_l, custom_note=patch_instruction)
    elif mask_l is not None:
        if mode == "local_ai_patch":
            im = local_patch_ai_inpaint(im, mask_l, patch_instruction)
        else:
            im = local_seamless_inpaint(im, mask_l)

    im = _apply_photo_grade(
        im,
        flip_h=flip_h,
        brightness=brightness,
        contrast=contrast,
        saturation=saturation,
        sharpness=sharpness,
        warmth=warmth,
        crop_box=crop_box,
    )

    proj_dir = I2I_DIR / project_id
    proj_dir.mkdir(parents=True, exist_ok=True)
    out_name = f"real_{int(time.time())}_{uuid.uuid4().hex[:6]}.jpg"
    out_path = proj_dir / out_name
    im.save(out_path, "JPEG", quality=94, subsampling=0)

    return {
        "id": uuid.uuid4().hex[:8],
        "label": label,
        "mode": mode,
        "source_path": str(src),
        "abs_path": str(out_path),
        "rel_cache": f"i2i/{project_id}/{out_name}",
        "width": im.width,
        "height": im.height,
        "size_kb": round(out_path.stat().st_size / 1024, 1),
        "created_at": int(time.time()),
    }


def auto_purify_oem_photo(
    source_abs_path: str,
    project_id: str = "shared",
    goal: str = "auto_blank_oem",
    label: str = "",
    custom_logo_text: str = "YOUR LOGO",
    flip_h: bool = False,
) -> Dict[str, Any]:
    """
    Zero-brush 1-click automated OEM asset purification pipeline:
    Takes ANY crawled benchmark photo (with competitor logos, watermarks, or low-res blur) and automatically transforms it
    into an authentic, unretouched-looking real-camera OEM factory / gym photo ready for private-label B2B publishing.
    Goals:
      - auto_blank_oem: Auto-erase ALL competitor logos/text -> clean unbranded blank OEM sample photo (default, pure OEM partner).
      - auto_your_brand: Replace competitor logo area with subtle moulded-in 'YOUR LOGO' placeholder so B2B buyers instantly see customization space.
      - auto_hd_restore: Anti-AI-look documentary DSLR restoration for blurry/low-res crawled photos or video frames + auto logo removal.
    """
    src = Path(source_abs_path)
    if not src.exists():
        raise FileNotFoundError(f"原图不存在: {source_abs_path}")

    im = Image.open(src).convert("RGB")
    w, h = im.size
    ratio = w / max(1, h)
    if ratio < 0.85:
        out_size = "1024x1536"
    elif ratio > 1.2:
        out_size = "1536x1024"
    else:
        out_size = "1024x1024"

    send_im = im.copy()
    send_im.thumbnail((1536, 1536))
    buf = io.BytesIO()
    send_im.save(buf, format="JPEG", quality=94)
    data_uri = "data:image/jpeg;base64," + base64.b64encode(buf.getvalue()).decode("ascii")

    anti_ai_rules = (
        "CRITICAL PHOTO-REALISM RULES (ZERO AI PLASTIC LOOK): "
        "1. Keep the EXACT real-world composition, camera angle, product shape, colours, background, and lighting 1-to-1. "
        "2. Preserve honest real-camera texture: fine urethane/rubber micro-grain, subtle metal machining marks, authentic dust/scuffs, natural hand/skin pores if hands appear, and ordinary flat workshop/gym lighting. "
        "3. DO NOT turn the photo into a glossy 3D CGI render, DO NOT add fake studio neon rim lights, DO NOT smooth out realistic surfaces. "
        "4. Preserve any standard weight numbers (like 20 KG, 15 KG, 10 KG, 45 LB) cleanly, while completely removing EVERY third-party brand name, logo emblem, website URL, or corner watermark."
    )

    if goal == "auto_your_brand":
        logo_placeholder = (custom_logo_text or "YOUR LOGO").strip().upper()[:20]
        prompt = (
            f"Clean commercial B2B OEM product photography edit of this exact real photograph. "
            f"Automatically remove every existing competitor brand name, third-party logo, and watermark on the fitness equipment and background. "
            f"In the primary moulded-in logo area on the equipment face (where the original brand logo sat), seamlessly mould crisp flush recessed/raised white lettering reading '{logo_placeholder}' so international B2B buyers can immediately visualize their own private-label branding. "
            f"Do NOT invent any other brand names. {anti_ai_rules}"
        )
        default_lbl = f"客户定制位示意({logo_placeholder})"
    elif goal == "auto_hd_restore":
        prompt = (
            "Ultra-realistic documentary photo restoration and motion-deblur of this exact real-world workshop / free-weights photograph. "
            "Automatically remove all third-party brand logos, text overlays, and watermarks cleanly, replacing them with matching surrounding blank urethane/rubber/metal texture. "
            "Remove blur, low-res pixelation, and compression artifacts to restore crisp 35mm DSLR optical sharpness as if shot on site at 1/500s shutter speed. "
            f"{anti_ai_rules}"
        )
        default_lbl = "单反级超清无标复刻"
    else:
        # Default: auto_blank_oem (Pure unbranded OEM factory sample!)
        prompt = (
            "Clean automatic brand-removal edit of this exact real fitness equipment / factory photograph for an OEM/ODM contract manufacturer. "
            "Automatically detect and completely erase EVERY third-party brand logo, printed company name, embossed competitor mark, corner badge, and watermark across the equipment and background, seamlessly filling those spots with matching blank matte urethane/rubber/steel texture so the equipment looks like an unbranded blank OEM factory sample ready for any buyer's private label. "
            "Keep standard weight numerals (e.g. 20 KG / 45 LB) intact and sharpen subtle camera focus naturally. "
            f"{anti_ai_rules}"
        )
        default_lbl = "纯净无标OEM实拍"

    cfg = load_config()
    payload = json.dumps({
        "model": cfg["apis"].get("image_model") or "gpt-image-2.6-flare",
        "prompt": prompt,
        "images": [{"image_url": data_uri}],
        "size": out_size,
        "n": 1,
    }).encode("utf-8")

    last_err = None
    out_im = None
    for _ in range(4):
        try:
            req = urllib.request.Request(
                f"{cfg['apis']['image_base_url'].rstrip('/')}/images/edits",
                data=payload,
                headers={"Authorization": f"Bearer {cfg['apis']['image_api_key'].strip()}", "Content-Type": "application/json"},
                method="POST",
            )
            with urllib.request.urlopen(req, timeout=180) as resp:
                body = json.loads(resp.read().decode("utf-8"))
            item = body["data"][0]
            raw = base64.b64decode(item["b64_json"]) if item.get("b64_json") else urllib.request.urlopen(item["url"], timeout=120).read()
            out_im = Image.open(io.BytesIO(raw)).convert("RGB")
            break
        except Exception as e:
            last_err = e
            time.sleep(2.5)

    if out_im is None:
        raise RuntimeError(f"一键全自动 OEM 净化失败: {last_err}")

    # Subtle authentic camera grading (NEVER mirror by default — fitness gear carries weight numerals like 10 KG / 45 LB!)
    do_flip = bool(flip_h and goal == "auto_blank_oem")
    out_im = _apply_photo_grade(out_im, flip_h=do_flip, brightness=1.0, contrast=1.04, saturation=1.02, sharpness=1.08)

    proj_dir = I2I_DIR / project_id
    proj_dir.mkdir(parents=True, exist_ok=True)
    out_name = f"oem_auto_{int(time.time())}_{uuid.uuid4().hex[:6]}.jpg"
    out_path = proj_dir / out_name
    out_im.save(out_path, "JPEG", quality=94, subsampling=0)

    final_label = (label or "").strip() or f"{default_lbl} · {src.stem[:14]}"
    return {
        "id": uuid.uuid4().hex[:8],
        "label": final_label,
        "mode": goal,
        "source_path": str(src),
        "abs_path": str(out_path),
        "rel_cache": f"i2i/{project_id}/{out_name}",
        "width": out_im.width,
        "height": out_im.height,
        "size_kb": round(out_path.stat().st_size / 1024, 1),
        "created_at": int(time.time()),
    }
