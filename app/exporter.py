import base64
import html
import io
import json
import re
import shutil
import zipfile
from pathlib import Path
from typing import Any, Dict, List
from PIL import Image, ImageDraw, ImageFont

from app.jianying_builder import build_jianying_draft
from app.settings import load_brand


def _hex_to_rgb(hx: str):
    h = (hx or "#C8102E").lstrip("#")
    if len(h) != 6:
        return (200, 16, 46)
    return (int(h[0:2], 16), int(h[2:4], 16), int(h[4:6], 16))


def _file_label(text: str) -> str:
    # Keep the original copy in the deliverables, only clean filesystem names.
    return re.sub(r'[<>:"/\\|?*\x00-\x1f]', "_", text).strip().rstrip(".") or "untitled"


def export_release_package(
    project: Dict[str, Any],
    visuals_map: Dict[str, str],
    video_report: Dict[str, Any],
    work_dir: Path,
    progress_cb=None,
) -> Dict[str, Any]:
    brand_id = project.get("brand_id") or "ironhue"
    brand = load_brand(brand_id)
    bname = brand["name"]
    web = (brand.get("website") or f"https://{brand_id}.com/").rstrip("/") + "/"
    domain_short = web.replace("https://", "").replace("http://", "").rstrip("/")
    accent_hex = brand.get("theme", {}).get("accent_color", "#C8102E")
    dark_hex = brand.get("theme", {}).get("primary_dark", "#17191D")
    active_plats = brand.get("active_platforms", ["instagram", "facebook", "threads", "youtube", "pinterest"])
    skipped_plats = brand.get("skipped_platforms", ["linkedin"])
    file_brand = _file_label(bname)
    compliance = (brand.get("compliance_text") or "").strip()
    utm_camp = brand.get("utm_campaign") or f"{brand_id}_social"

    out_root = Path(brand["paths"]["output_root"])
    issue_no = int(project.get("issue_no", 1))
    title_cn = project.get("title_cn") or "社媒专题"
    slug = project.get("slug") or f"post{issue_no:02d}"
    folder_name = f"第{issue_no}期_{_file_label(title_cn)}"
    post_dir = out_root / folder_name

    d_social = post_dir / "01_直接发社媒"
    d_grok = post_dir / "02_发给GrokBot的发布包"
    d_robot = d_grok / "机器人只读主文件（勿改名）"
    d_catalog = post_dir / "03_官网与画册配图（白底红黑）"
    d_raw = post_dir / "04_干净原图素材（二创剪辑用）"
    d_preview = post_dir / "05_效果总览（点开直接看）"
    d_ref = post_dir / "99_参考资料与剪映底层（勿直接发）"
    d_jy_media = d_ref / "剪映草稿底层切片与音频"

    plat_dirs = {
        "ig": d_social / "01_IG_Instagram",
        "fb": d_social / "02_脸书_Facebook",
        "th": d_social / "03_Threads",
        "yt": d_social / "04_油管_YouTube",
        "pin": d_social / "05_Pinterest",
        "wa": d_social / "06_WhatsApp动态（手机手动发）",
        "li": d_social / "07_领英_LinkedIn" if "linkedin" in active_plats else d_social / "暂未开通（以后开了再用）" / "领英_LinkedIn",
    }

    for p in [d_social, d_grok, d_robot, d_catalog, d_raw, d_preview, d_ref, d_jy_media]:
        p.mkdir(parents=True, exist_ok=True)
    for k, p in plat_dirs.items():
        p.mkdir(parents=True, exist_ok=True)
        if k != "li":
            (p / "拓展衍生素材").mkdir(parents=True, exist_ok=True)

    if progress_cb:
        progress_cb(15, f"正在按 {bname} 品牌规范整理多平台分发目录...")

    f_reel_src = Path(video_report["main_9x16"]["file"])
    f_wa_src = Path(video_report["whatsapp_12s"]["file"])
    horizontal = video_report.get("youtube_16x9") or {}
    f_yt_src = Path(horizontal["file"]) if horizontal.get("file") else None
    f_cover_src = Path(visuals_map["cover_9x16"])
    f_pin_src = Path(visuals_map["pin_2x3"])
    f_45_src = Path(visuals_map["post_4x5"])
    f_169_src = Path(visuals_map["cover_16x9"])
    f_bonus_src = Path(visuals_map["bonus_4x5"]) if visuals_map.get("bonus_4x5") else None
    f_ig_clean_cover_src = Path(visuals_map["ig_clean_cover_9x16"]) if visuals_map.get("ig_clean_cover_9x16") else None
    f_ig_clean_45_src = Path(visuals_map["ig_clean_post_4x5"]) if visuals_map.get("ig_clean_post_4x5") else None

    pin_arc_name = f_pin_src.name
    f_reel = d_robot / "FINAL_02_reel_9x16_1080x1920.mp4"
    f_cover = d_robot / "FINAL_03_cover_1080x1920.jpg"
    f_pin = d_robot / pin_arc_name
    f_45 = d_robot / "FINAL_01_post_4x5_1080x1350.jpg"
    f_ig_cover = f_cover
    f_ig_cover_arc = "FINAL_03_cover_1080x1920.jpg"
    f_ig_clean_45 = None

    shutil.copy2(f_reel_src, f_reel)
    shutil.copy2(f_cover_src, f_cover)
    shutil.copy2(f_pin_src, f_pin)
    shutil.copy2(f_45_src, f_45)
    if f_ig_clean_cover_src and f_ig_clean_cover_src.is_file():
        f_ig_cover = d_robot / "IG_CLEAN_cover_1080x1920.jpg"
        f_ig_cover_arc = "IG_CLEAN_cover_1080x1920.jpg"
        shutil.copy2(f_ig_clean_cover_src, f_ig_cover)
    if f_ig_clean_45_src and f_ig_clean_45_src.is_file():
        f_ig_clean_45 = d_robot / "IG_CLEAN_post_4x5_1080x1350.jpg"
        shutil.copy2(f_ig_clean_45_src, f_ig_clean_45)

    shutil.copy2(f_reel, plat_dirs["ig"] / "今天发_视频.mp4")
    shutil.copy2(f_ig_cover, plat_dirs["ig"] / "今天发_封面.jpg")
    shutil.copy2(f_ig_clean_45 or f_45, plat_dirs["ig"] / "拓展衍生素材" / "4比5主图.jpg")
    if f_bonus_src and f_bonus_src.exists():
        shutil.copy2(f_bonus_src, plat_dirs["ig"] / "拓展衍生素材" / "4比5扩展单图.jpg")

    shutil.copy2(f_reel, plat_dirs["fb"] / "今天发_视频.mp4")
    shutil.copy2(f_45, plat_dirs["fb"] / "拓展衍生素材" / "图文主图.jpg")

    shutil.copy2(f_reel, plat_dirs["th"] / "今天发_视频.mp4")
    shutil.copy2(f_wa_src, plat_dirs["th"] / "拓展衍生素材" / "12秒精简视频.mp4")

    shutil.copy2(f_reel, plat_dirs["yt"] / "今天发_视频.mp4")
    shutil.copy2(f_cover, plat_dirs["yt"] / "今天发_封面.jpg")
    shutil.copy2(f_169_src, plat_dirs["yt"] / "拓展衍生素材" / "横版封面.jpg")
    # Narrated videos include a vertical Short and a WhatsApp cut only.
    if f_yt_src and f_yt_src.is_file():
        duration = int(round(horizontal.get("duration") or 0))
        shutil.copy2(f_yt_src, plat_dirs["yt"] / "拓展衍生素材" / f"横版视频_{duration}秒实录.mp4")

    shutil.copy2(f_pin, plat_dirs["pin"] / "今天发_2比3竖图.jpg")
    shutil.copy2(f_reel, plat_dirs["pin"] / "拓展衍生素材" / "竖屏视频.mp4")

    shutil.copy2(f_wa_src, plat_dirs["wa"] / "今天发_12秒视频.mp4")
    shutil.copy2(f_reel, plat_dirs["wa"] / "拓展衍生素材" / "完整版视频.mp4")
    shutil.copy2(f_cover, plat_dirs["wa"] / "拓展衍生素材" / "竖屏配图.jpg")

    shutil.copy2(f_45, plat_dirs["li"] / "今天发_主图.jpg")

    cat_paths: List[Path] = []
    for idx in range(1, 5):
        ck = f"catalog_0{idx}"
        if visuals_map.get(ck) and Path(visuals_map[ck]).exists():
            dst = d_catalog / f"0{idx}_官网画册规格卡.jpg"
            shutil.copy2(visuals_map[ck], dst)
            cat_paths.append(dst)

    saved_i2i: List[Path] = []
    for idx, item in enumerate(project.get("i2i_images", []), start=1):
        sp = Path(item.get("abs_path", ""))
        if sp.is_file():
            lbl = _file_label(item.get("label") or f"品牌焕新图{idx}")
            dst = d_raw / f"{idx:02d}_{lbl}.jpg"
            shutil.copy2(sp, dst)
            saved_i2i.append(dst)

    if progress_cb:
        progress_cb(42, "正在生成零断链剪映可编辑草稿...")

    persisted_segs = []
    for seg in video_report.get("segments_9x16", []):
        src_c = Path(seg["clean_mp4"])
        dst_c = d_jy_media / src_c.name
        shutil.copy2(src_c, dst_c)
        s2 = dict(seg)
        s2["clean_mp4"] = str(dst_c)
        persisted_segs.append(s2)

    src_wav = Path(video_report["audio_main_wav"])
    dst_wav = d_jy_media / src_wav.name
    shutil.copy2(src_wav, dst_wav)

    draft_name = f"{file_brand}_Post{issue_no:02d}_{_file_label(slug)}"
    draft_info = build_jianying_draft(
        draft_name=draft_name,
        segments_9x16=persisted_segs,
        audio_wav_path=str(dst_wav),
        cover_jpg_path=str(f_cover),
    )

    copy = project.get("copy", {})
    pin_link = copy.get("pin_link") or f"{web}?utm_source=pinterest&utm_medium=organic_social&utm_campaign={utm_camp}&utm_content={slug}"
    ig_c = copy.get("ig_caption") or ""
    ig_comment = copy.get("ig_first_comment") or ""
    fb_c = copy.get("fb_caption") or ""
    th_c = copy.get("th_caption") or ""
    yt_t = copy.get("yt_title") or f"{project.get('sku_name', bname)} | {bname}"
    yt_d = copy.get("yt_desc") or ""
    yt_p = copy.get("yt_pinned") or ""
    pin_t = copy.get("pin_title") or f"Custom {project.get('sku_name', bname)} | {bname}"
    pin_d = copy.get("pin_desc") or ""
    wa_c = copy.get("wa_caption") or f"{project.get('sku_name', bname)} | {domain_short}"
    li_c = copy.get("li_caption") or ""
    li_m = copy.get("li_comment") or f"{web}?utm_source=linkedin&utm_medium=organic_social&utm_campaign={utm_camp}&utm_content={slug}"

    (plat_dirs["ig"] / "今天发_文案.txt").write_text(ig_c, encoding="utf-8")
    (plat_dirs["ig"] / "首条评论.txt").write_text(ig_comment, encoding="utf-8")
    (plat_dirs["fb"] / "今天发_文案.txt").write_text(fb_c, encoding="utf-8")
    (plat_dirs["th"] / "今天发_文案.txt").write_text(th_c, encoding="utf-8")
    (plat_dirs["yt"] / "今天发_文案（含标题简介和置顶评论）.txt").write_text(
        f"【YouTube Shorts 文案】\n\n1. 标题（Title）：\n{yt_t}\n\n2. 简介（Description）：\n{yt_d}\n\n3. 发布后置顶评论：\n{yt_p}\n",
        encoding="utf-8",
    )
    (plat_dirs["pin"] / "今天发_文案（含标题简介和官网链接）.txt").write_text(
        f"【Pinterest 图钉文案】\n\n1. 标题（Title）：\n{pin_t}\n\n2. 简介（Description）：\n{pin_d}\n\n3. 官网跳转链接：\n{pin_link}\n",
        encoding="utf-8",
    )
    (plat_dirs["wa"] / "今天发_文案.txt").write_text(wa_c, encoding="utf-8")
    (plat_dirs["li"] / "今天发_文案（含首条评论链接）.txt").write_text(f"【正文】\n{li_c}\n\n【首条评论】\n{li_m}\n", encoding="utf-8")

    # Dynamically assemble active platform job entries based on Brand Kit settings
    all_posts_map = {
        "instagram": {"platform": "instagram", "post_type": "reel", "media_file": "FINAL_02_reel_9x16_1080x1920.mp4", "cover_file": f_ig_cover_arc, "caption": ig_c, "first_comment": ig_comment},
        "facebook": {"platform": "facebook", "post_type": "reel", "media_file": "FINAL_02_reel_9x16_1080x1920.mp4", "caption": fb_c},
        "threads": {"platform": "threads", "post_type": "video", "media_file": "FINAL_02_reel_9x16_1080x1920.mp4", "caption": th_c},
        "youtube": {"platform": "youtube", "post_type": "short", "media_file": "FINAL_02_reel_9x16_1080x1920.mp4", "thumbnail_file": "FINAL_03_cover_1080x1920.jpg", "title": yt_t, "description": yt_d, "manual_pinned_comment": yt_p},
        "pinterest": {"platform": "pinterest", "post_type": "pin", "media_file": pin_arc_name, "title": pin_t, "description": pin_d, "destination_link": pin_link, "board_strategy": "Use existing matching board if present; otherwise default brand board."},
        "linkedin": {"platform": "linkedin", "post_type": "image", "media_file": "FINAL_01_post_4x5_1080x1350.jpg", "caption": li_c, "first_comment": li_m},
        "tiktok": {"platform": "tiktok", "post_type": "video", "media_file": "FINAL_02_reel_9x16_1080x1920.mp4", "caption": ig_c},
    }
    posts_payload = [all_posts_map[p] for p in active_plats if p in all_posts_map]

    job_name = f"publish_job_post{issue_no:02d}.json"
    prompt_name = f"PUBLISH_PROMPT_POST{issue_no:02d}.txt"
    job = {
        "campaign": f"{bname}_Post{issue_no:02d}_{slug}",
        "brand": bname,
        "website": web,
        "active_platforms": active_plats,
        "skipped_platforms": skipped_plats,
        "compliance_note": f"Keep '{compliance}' in captions/descriptions as provided." if compliance else "Authentic B2B factory brand copy; do NOT add AI disclaimer text.",
        "posts": posts_payload,
    }

    plat_lines = []
    for p in active_plats:
        if p == "instagram":
            plat_lines.append(f"   - Instagram Reels：FINAL_02_reel_9x16_1080x1920.mp4 + 封面 {f_ig_cover_arc} + JSON 里的 caption")
        elif p == "facebook":
            plat_lines.append("   - Facebook Reels：FINAL_02_reel_9x16_1080x1920.mp4 + JSON 里的 caption")
        elif p == "threads":
            plat_lines.append("   - Threads：FINAL_02_reel_9x16_1080x1920.mp4 + JSON 里的 caption")
        elif p == "youtube":
            plat_lines.append(f"   - YouTube Shorts：FINAL_02_reel_9x16_1080x1920.mp4 + 封面 FINAL_03_cover_1080x1920.jpg + JSON 里的 title（{yt_t}）与 description")
        elif p == "pinterest":
            plat_lines.append(f"   - Pinterest Pin：{pin_arc_name} + JSON 里的 title、description 与官网跳转链接 destination_link")
        elif p == "linkedin":
            plat_lines.append("   - LinkedIn：FINAL_01_post_4x5_1080x1350.jpg + JSON 里的 caption 与首评链接")
        elif p == "tiktok":
            plat_lines.append("   - TikTok：FINAL_02_reel_9x16_1080x1920.mp4 + JSON 里的 caption")

    skip_note = f"（不要碰 {', '.join(skipped_plats)}）" if skipped_plats else ""
    redline_text = f"保留合规声明（{compliance}）与官网 UTM 参数。" if compliance else "一字不改按 JSON 填写，保留官网 UTM 参数，严禁自行添加任何“AI示意图/非实拍”类字样。"
    grok_prompt = (
        f"请读取压缩包里的 {job_name}，通过 Metricool 一次帮我发布 {bname} 第 {issue_no} 期（{title_cn}）的 {len(active_plats)} 个平台{skip_note}：\n"
        f"1. 发布清单：\n" + "\n".join(plat_lines) + "\n"
        f"2. 文案红线：{redline_text}\n"
        f"3. 直接发布（或先存草稿），发完把全部帖子链接一次性回传给我登记归档。\n"
    )

    if not active_plats:
        grok_prompt = "本期未选择分发渠道。请仅核对素材，不要发布或排期。"

    (d_grok / "机器人专用工单_勿改.json").write_text(json.dumps(job, ensure_ascii=False, indent=2), encoding="utf-8")
    (d_grok / "发给GrokBot的话术指令.txt").write_text(grok_prompt, encoding="utf-8")

    if progress_cb:
        progress_cb(68, f"正在打包 {len(active_plats)} 平台分发包并校验 CRC...")

    zip_path = d_grok / f"第{issue_no}期_{file_brand}多平台分发包（{len(active_plats)}平台一次发）.zip"
    with zipfile.ZipFile(zip_path, "w", compression=zipfile.ZIP_DEFLATED, compresslevel=6) as zf:
        zf.write(f_reel, arcname="FINAL_02_reel_9x16_1080x1920.mp4")
        zf.write(f_cover, arcname="FINAL_03_cover_1080x1920.jpg")
        if f_ig_cover != f_cover and f_ig_cover.is_file():
            zf.write(f_ig_cover, arcname=f_ig_cover_arc)
        if f_ig_clean_45 and f_ig_clean_45.is_file():
            zf.write(f_ig_clean_45, arcname="IG_CLEAN_post_4x5_1080x1350.jpg")
        zf.write(f_pin, arcname=pin_arc_name)
        if "linkedin" in active_plats:
            zf.write(f_45, arcname="FINAL_01_post_4x5_1080x1350.jpg")
        zf.writestr(job_name, json.dumps(job, ensure_ascii=False, indent=2))
        zf.writestr(prompt_name, grok_prompt)

    with zipfile.ZipFile(zip_path, "r") as zf:
        crc_bad = zf.testzip()
        zip_entries = zf.namelist()
    if crc_bad is not None:
        raise RuntimeError(f"ZIP CRC 校验失败: {crc_bad}")

    if progress_cb:
        progress_cb(86, "正在生成成品总览图与离线预览看板...")

    check_dst = d_preview / "主视频12帧实拍与零商标检查图.jpg"
    if video_report.get("check_sheet") and Path(video_report["check_sheet"]).exists():
        shutil.copy2(video_report["check_sheet"], check_dst)

    grid_items = [
        ("主封面 9:16", f_cover),
        ("Pinterest 2:3", f_pin),
        ("4:5 满幅主图", f_45),
        ("YouTube 16:9 横封面", f_169_src),
    ]
    if f_bonus_src and f_bonus_src.exists():
        grid_items.append(("4:5 扩展单图", f_bonus_src))
    for i, p in enumerate(saved_i2i[:3], start=1):
        grid_items.append((f"定制原图 0{i}", p))
    for i, p in enumerate(cat_paths[:4], start=1):
        grid_items.append((f"官网规格卡 0{i}", p))

    overview_jpg = d_preview / "全部图片成品一览.jpg"
    try:
        ft = ImageFont.truetype(r"C:\Windows\Fonts\msyhbd.ttc", 32)
        fc = ImageFont.truetype(r"C:\Windows\Fonts\msyhbd.ttc", 20)
    except Exception:
        ft = ImageFont.load_default()
        fc = ImageFont.load_default()

    cols = 4
    rows = max(1, (len(grid_items) + cols - 1) // cols)
    cw, ch, pad = 520, 580, 26
    W = cols * cw + (cols + 1) * pad
    H = 104 + rows * ch + (rows + 1) * pad
    board = Image.new("RGB", (W, H), (244, 245, 247))
    dr = ImageDraw.Draw(board)
    dr.rectangle([0, 0, W, 92], fill=_hex_to_rgb(dark_hex))
    dr.rectangle([0, 92, W, 100], fill=_hex_to_rgb(accent_hex))
    dr.text((32, 26), f"{bname} · 第{issue_no}期（{title_cn}）全部图片成品一览", fill=(255, 255, 255), font=ft)
    for idx, (lbl, pth) in enumerate(grid_items):
        r, c = divmod(idx, cols)
        x = pad + c * (cw + pad)
        y = 104 + pad + r * (ch + pad)
        dr.rectangle([x, y, x + cw, y + ch], fill=(255, 255, 255), outline=(218, 222, 228), width=2)
        if pth.exists():
            im = Image.open(pth).convert("RGB")
            im.thumbnail((cw - 22, ch - 72))
            board.paste(im, (x + (cw - im.width) // 2, y + 12 + (ch - 72 - im.height) // 2))
        dr.text((x + 14, y + ch - 44), lbl, fill=(23, 25, 29), font=fc)
    board.save(overview_jpg, "JPEG", quality=92)

    def _b64(p: Path, mx: int = 920) -> str:
        im = Image.open(p).convert("RGB")
        im.thumbnail((mx, mx))
        buffer = io.BytesIO()
        im.save(buffer, "JPEG", quality=85)
        return "data:image/jpeg;base64," + base64.b64encode(buffer.getvalue()).decode("ascii")

    cards_html = "".join(
        f'<div class="card"><div class="imgbox"><img src="{_b64(p, 860)}" alt="{l}"></div><div class="cap">{l}</div></div>'
        for l, p in grid_items if p.exists()
    )
    sheet_html = f'<div class="sheet-box"><img src="{_b64(check_dst, 1500)}" alt="12帧检查图"></div>' if check_dst.exists() else ""

    dash_path = d_preview / f"点我打开_第{issue_no}期总览看板.html"
    dash_path.write_text(
        f"""<!doctype html><html lang="zh-CN"><head><meta charset="utf-8">
<title>{html.escape(bname)} 第{issue_no}期（{html.escape(title_cn)}）总览看板</title>
<style>*{{box-sizing:border-box;margin:0;padding:0}}body{{font-family:'Microsoft YaHei',sans-serif;background:#f4f5f7;color:#17191d;line-height:1.6}}
header{{background:{dark_hex};color:#fff;padding:24px 36px;border-bottom:6px solid {accent_hex}}}
.wrap{{max-width:1400px;margin:24px auto;padding:0 24px 60px}}
h2{{font-size:19px;margin:26px 0 12px;padding-left:12px;border-left:5px solid {accent_hex}}}
.sheet-box{{background:#fff;padding:14px;border:1px solid #d9dde3;border-radius:8px}}
.sheet-box img{{width:100%;height:auto;display:block}}
.grid{{display:grid;grid-template-columns:repeat(4,1fr);gap:16px}}
.card{{background:#fff;border:1px solid #d9dde3;border-radius:8px;overflow:hidden}}
.imgbox{{background:#111317;padding:10px;display:flex;align-items:center;justify-content:center;height:310px}}
.imgbox img{{max-width:100%;max-height:100%;object-fit:contain}}
.cap{{padding:10px 12px;font-size:13px;font-weight:700}}
pre{{white-space:pre-wrap;background:#fff;border:1px solid #d9dde3;padding:14px;border-radius:8px;font-size:12.5px}}
</style></head><body>
<header><h1>{html.escape(bname)} · 第 {issue_no} 期（{html.escape(title_cn)}）成品总览看板</h1><p>BrandFlow Studio · 计划分发 {len(active_plats)} 个平台</p></header>
<div class="wrap">
<h2>一、主视频 12 帧实拍抽检</h2>{sheet_html}
<h2>二、全部图片成品</h2><div class="grid">{cards_html}</div>
<h2>三、多平台分发指令</h2><pre>{html.escape(grok_prompt)}</pre>
</div></body></html>""",
        encoding="utf-8",
    )

    acceptance = {
        "brand_id": brand_id,
        "issue_no": issue_no,
        "folder": str(post_dir),
        "zip_path": str(zip_path),
        "zip_size_mb": round(zip_path.stat().st_size / 1024 / 1024, 2),
        "zip_crc_ok": True,
        "zip_entries": zip_entries,
        "draft": draft_info,
        "videos": video_report,
    }
    (d_ref / f"第{issue_no}期_全自动验收报告.json").write_text(json.dumps(acceptance, ensure_ascii=False, indent=2), encoding="utf-8")

    if progress_cb:
        progress_cb(100, "导出与 CRC 验收全部完成")

    return {
        "export_dir": str(post_dir),
        "zip_path": str(zip_path),
        "zip_size_mb": acceptance["zip_size_mb"],
        "zip_entries": zip_entries,
        "zip_crc_ok": True,
        "grok_prompt": grok_prompt,
        "draft": draft_info,
        "dashboard_path": str(dash_path),
        "overview_jpg": str(overview_jpg),
        "check_sheet_jpg": str(check_dst),
    }
