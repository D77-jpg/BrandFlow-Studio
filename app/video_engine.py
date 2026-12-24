import json
import re
import subprocess
import wave
from pathlib import Path
from typing import Any, Dict, List, Tuple

import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageFont
from playwright.sync_api import sync_playwright

from app.settings import get_brand_svgs, load_brand


def _hex_to_rgb(hx: str) -> Tuple[int, int, int]:
    h = (hx or "#C8102E").lstrip("#")
    if len(h) != 6:
        return (200, 16, 46)
    try:
        return (int(h[0:2], 16), int(h[2:4], 16), int(h[4:6], 16))
    except Exception:
        return (200, 16, 46)


def _run(cmd: List[str]) -> subprocess.CompletedProcess:
    proc = subprocess.run(cmd, stdout=subprocess.PIPE, stderr=subprocess.PIPE, text=True, encoding="utf-8", errors="replace")
    if proc.returncode != 0:
        raise RuntimeError(f"FFmpeg 渲染失败:\n{' '.join(cmd[:12])}...\n{proc.stderr[-1200:]}")
    return proc


def _render_svg_png(svg_markup: str, width: int, height: int, out_png: Path) -> Path:
    html = f"""<!doctype html><html><head><meta charset="utf-8"><style>
    *{{margin:0;padding:0;box-sizing:border-box}}
    html,body{{width:{width}px;height:{height}px;background:transparent;overflow:hidden;display:flex;align-items:center}}
    svg{{width:100%;height:auto;display:block;filter:drop-shadow(0 2px 6px rgba(0,0,0,0.65));opacity:0.88}}
    </style></head><body>{svg_markup}</body></html>"""
    with sync_playwright() as p:
        b = p.chromium.launch(headless=True)
        page = b.new_page(viewport={"width": width, "height": height}, device_scale_factor=1)
        page.set_content(html)
        page.screenshot(path=str(out_png), omit_background=True)
        b.close()
    return out_png


def _render_minimal_overlay_png(
    logo_png: Path,
    title: str,
    subtitle: str,
    width: int,
    height: int,
    out_png: Path,
    accent_rgb: Tuple[int, int, int] = (200, 16, 46),
    is_outro: bool = False,
) -> Path:
    canvas = Image.new("RGBA", (width, height), (0, 0, 0, 0))
    shadow_layer = Image.new("RGBA", (width, height), (0, 0, 0, 0))
    text_layer = Image.new("RGBA", (width, height), (0, 0, 0, 0))
    sd = ImageDraw.Draw(shadow_layer)
    td = ImageDraw.Draw(text_layer)

    vertical = height > width
    x0 = 56 if vertical else 72
    y_logo = 132 if vertical else 58
    y_title = 198 if vertical else 118

    if logo_png.exists():
        lg = Image.open(logo_png).convert("RGBA")
        canvas.alpha_composite(lg, (x0, y_logo))

    try:
        f_title = ImageFont.truetype(r"C:\Windows\Fonts\arialbd.ttf", 40 if vertical else 44)
        f_sub = ImageFont.truetype(r"C:\Windows\Fonts\arial.ttf", 23 if vertical else 24)
        f_url = ImageFont.truetype(r"C:\Windows\Fonts\arialbd.ttf", 28 if vertical else 30)
    except Exception:
        f_title = ImageFont.load_default()
        f_sub = ImageFont.load_default()
        f_url = ImageFont.load_default()

    t_up = (title or "").strip().upper()
    s_txt = (subtitle or "").strip()

    if t_up:
        sd.text((x0 + 2, y_title + 3), t_up, font=f_title, fill=(0, 0, 0, 210))
        td.text((x0, y_title), t_up, font=f_title, fill=(255, 255, 255, 255))

    y_rule = y_title + (52 if vertical else 56)
    td.rectangle([x0, y_rule, x0 + (78 if not is_outro else 110), y_rule + 4], fill=(*accent_rgb, 255))

    if s_txt:
        font_use = f_url if is_outro else f_sub
        sd.text((x0 + 2, y_rule + 16), s_txt, font=font_use, fill=(0, 0, 0, 210))
        td.text((x0, y_rule + 14), s_txt, font=font_use, fill=(240, 243, 248, 240))

    shadow_layer = shadow_layer.filter(ImageFilter.GaussianBlur(radius=4))
    canvas = Image.alpha_composite(canvas, shadow_layer)
    canvas = Image.alpha_composite(canvas, text_layer)
    canvas.save(out_png, "PNG")
    return out_png


def _synth_industrial_asmr(duration_sec: float, cut_times: List[float], out_wav: Path) -> Path:
    sr = 48000
    n = int(round(duration_sec * sr))
    rng = np.random.default_rng(42)
    t = np.linspace(0.0, duration_sec, n, endpoint=False)

    white = rng.normal(0.0, 1.0, n)
    k = np.exp(-np.linspace(0, 6, 48))
    k /= k.sum()
    room = np.convolve(white, k, mode="same") * 0.075
    hum = 0.022 * np.sin(2 * np.pi * 58.0 * t) + 0.012 * np.sin(2 * np.pi * 116.0 * t)

    beat_period = 60.0 / 104.0
    pulse = np.zeros(n, dtype=np.float64)
    bt = 0.0
    while bt < duration_sec:
        idx = int(bt * sr)
        plen = min(int(0.18 * sr), n - idx)
        if plen > 0:
            lt = np.linspace(0.0, plen / sr, plen, endpoint=False)
            env = np.exp(-lt * 22.0)
            freq = 86.0 * np.exp(-lt * 8.0) + 46.0
            pulse[idx:idx + plen] += 0.14 * env * np.sin(2 * np.pi * np.cumsum(freq) / sr)
        bt += beat_period

    accents = np.zeros(n, dtype=np.float64)
    for ct in cut_times:
        idx = int(ct * sr)
        alen = min(int(0.22 * sr), n - idx)
        if alen > 0 and idx >= 0:
            lt = np.linspace(0.0, alen / sr, alen, endpoint=False)
            env = np.exp(-lt * 26.0)
            accents[idx:idx + alen] += 0.16 * env * np.sin(2 * np.pi * 110.0 * lt) + 0.05 * np.exp(-lt * 35.0) * rng.normal(0.0, 1.0, alen)

    mono = room + hum + pulse + accents
    fi = min(int(0.25 * sr), n // 4)
    fo = min(int(0.45 * sr), n // 4)
    mono[:fi] *= np.linspace(0.0, 1.0, fi)
    mono[-fo:] *= np.linspace(1.0, 0.0, fo)

    side = np.convolve(rng.normal(0.0, 1.0, n), k, mode="same") * 0.018
    left = np.clip(mono + side, -0.95, 0.95)
    right = np.clip(mono - side, -0.95, 0.95)

    raw_wav = out_wav.with_name(f"_raw_{out_wav.name}")
    pcm = (np.stack([left, right], axis=1) * 32767.0).astype(np.int16)
    with wave.open(str(raw_wav), "wb") as wf:
        wf.setnchannels(2)
        wf.setsampwidth(2)
        wf.setframerate(sr)
        wf.writeframes(pcm.tobytes())

    p1 = _run(["ffmpeg", "-y", "-i", str(raw_wav), "-af", "loudnorm=I=-16:TP=-1.5:LRA=7:print_format=json", "-f", "null", "-"])
    m = re.search(r"\{[\s\S]*\}", p1.stderr)
    stats = json.loads(m.group(0)) if m else {}
    if stats.get("input_i"):
        af = (
            f"loudnorm=I=-16:TP=-1.5:LRA=7:measured_I={stats['input_i']}"
            f":measured_TP={stats['input_tp']}:measured_LRA={stats['input_lra']}"
            f":measured_thresh={stats['input_thresh']}:offset={stats['target_offset']}:linear=true"
        )
    else:
        af = "loudnorm=I=-16:TP=-1.5:LRA=7"

    _run(["ffmpeg", "-y", "-i", str(raw_wav), "-af", af, "-ar", "48000", "-ac", "2", str(out_wav)])
    raw_wav.unlink(missing_ok=True)
    return out_wav


def _build_segment_clip(clip: Dict[str, Any], out_w: int, out_h: int, out_mp4: Path) -> float:
    ctype = clip.get("type", "video")
    src = Path(clip["abs_path"])
    if not src.exists():
        raise FileNotFoundError(f"镜头源文件缺失: {src}")

    dur = max(1.0, float(clip.get("duration", 3.0)))
    focus = clip.get("focus", "center")
    zoom = max(1.0, min(1.45, float(clip.get("zoom", 1.0))))

    if ctype == "image":
        frames = int(round(dur * 30))
        up_w, up_h = int(out_w * 1.25), int(out_h * 1.25)
        vf = (
            f"scale={up_w}:{up_h}:force_original_aspect_ratio=increase,"
            f"crop={up_w}:{up_h},"
            f"zoompan=z='1.02+0.06*on/{max(1, frames-1)}':x='iw/2-(iw/zoom/2)':y='ih/2-(ih/zoom/2)':d={frames}:s={out_w}x{out_h}:fps=30,"
            f"format=yuv420p"
        )
        _run([
            "ffmpeg", "-y", "-loop", "1", "-i", str(src),
            "-vf", vf, "-t", f"{dur:.3f}",
            "-c:v", "libx264", "-profile:v", "high", "-preset", "medium", "-crf", "18",
            "-r", "30", "-an", str(out_mp4),
        ])
        return dur

    start = max(0.0, float(clip.get("start", 0.0)))
    end = float(clip.get("end", start + dur))
    src_span = max(0.5, end - start)
    setpts_ratio = dur / src_span

    x_expr = "(iw-ow)/2"
    if focus == "left":
        x_expr = "(iw-ow)*0.18"
    elif focus == "right":
        x_expr = "(iw-ow)*0.82"

    scale_w, scale_h = int(round(out_w * zoom)), int(round(out_h * zoom))
    vf = (
        f"setpts={setpts_ratio:.5f}*(PTS-STARTPTS),"
        f"scale={scale_w}:{scale_h}:force_original_aspect_ratio=increase,"
        f"crop={out_w}:{out_h}:{x_expr}:(ih-oh)/2,"
        f"eq=contrast=1.05:saturation=1.05:brightness=0.01,"
        f"unsharp=5:5:0.45:3:3:0.0,"
        f"fps=30,format=yuv420p"
    )
    _run([
        "ffmpeg", "-y", "-ss", f"{start:.3f}", "-t", f"{src_span:.3f}", "-i", str(src),
        "-vf", vf, "-t", f"{dur:.3f}",
        "-c:v", "libx264", "-profile:v", "high", "-preset", "medium", "-crf", "18",
        "-r", "30", "-an", str(out_mp4),
    ])
    return dur


def _compose_master(
    clips: List[Dict[str, Any]],
    out_w: int,
    out_h: int,
    work_dir: Path,
    logo_png: Path,
    accent_rgb: Tuple[int, int, int],
    out_mp4: Path,
    audio_wav: Path,
    tag: str,
) -> Tuple[List[Dict[str, Any]], float]:
    seg_records = []
    burned_files = []
    cursor = 0.0

    for idx, clip in enumerate(clips):
        clean_mp4 = work_dir / f"{tag}_clean_{idx:02d}.mp4"
        ov_png = work_dir / f"{tag}_ov_{idx:02d}.png"
        burned_mp4 = work_dir / f"{tag}_burn_{idx:02d}.mp4"

        dur = _build_segment_clip(clip, out_w, out_h, clean_mp4)
        is_outro = bool(clip.get("is_outro")) or (idx == len(clips) - 1 and clip.get("type") == "image")
        _render_minimal_overlay_png(
            logo_png=logo_png,
            title=clip.get("step_title") or "",
            subtitle=clip.get("step_sub") or "",
            width=out_w,
            height=out_h,
            out_png=ov_png,
            accent_rgb=accent_rgb,
            is_outro=is_outro,
        )
        _run([
            "ffmpeg", "-y", "-i", str(clean_mp4), "-i", str(ov_png),
            "-filter_complex", "[0:v][1:v]overlay=0:0:format=auto,format=yuv420p",
            "-c:v", "libx264", "-profile:v", "high", "-preset", "medium", "-crf", "18",
            "-r", "30", "-an", str(burned_mp4),
        ])
        burned_files.append(burned_mp4)
        seg_records.append({
            "index": idx,
            "clean_mp4": str(clean_mp4),
            "overlay_png": str(ov_png),
            "start_sec": round(cursor, 3),
            "duration_sec": round(dur, 3),
            "step_title": clip.get("step_title") or "",
            "step_sub": clip.get("step_sub") or "",
            "is_outro": is_outro,
        })
        cursor += dur

    concat_txt = work_dir / f"{tag}_concat.txt"
    concat_txt.write_text("\n".join(f"file '{str(p).replace(chr(92), '/')}'" for p in burned_files), encoding="utf-8")

    _synth_industrial_asmr(cursor, [r["start_sec"] for r in seg_records[1:]], audio_wav)
    _run([
        "ffmpeg", "-y", "-f", "concat", "-safe", "0", "-i", str(concat_txt),
        "-i", str(audio_wav),
        "-map", "0:v:0", "-map", "1:a:0",
        "-c:v", "libx264", "-profile:v", "high", "-preset", "medium", "-crf", "19",
        "-pix_fmt", "yuv420p", "-r", "30",
        "-c:a", "aac", "-b:a", "192k", "-ar", "48000", "-ac", "2",
        "-movflags", "+faststart", "-shortest",
        str(out_mp4),
    ])
    return seg_records, round(cursor, 2)


def _verify_video(mp4_path: Path) -> Dict[str, Any]:
    probe = subprocess.check_output(
        ["ffprobe", "-v", "error", "-print_format", "json", "-show_format", "-show_streams", str(mp4_path)],
        text=True, encoding="utf-8",
    )
    info = json.loads(probe)
    v = next((s for s in info["streams"] if s["codec_type"] == "video"), {})
    a = next((s for s in info["streams"] if s["codec_type"] == "audio"), {})
    bd = subprocess.run(["ffmpeg", "-i", str(mp4_path), "-vf", "blackdetect=d=0.05:pix_th=0.10", "-an", "-f", "null", "-"],
                        stdout=subprocess.PIPE, stderr=subprocess.PIPE, text=True, encoding="utf-8", errors="replace")
    ln = subprocess.run(["ffmpeg", "-i", str(mp4_path), "-af", "loudnorm=print_format=json", "-vn", "-f", "null", "-"],
                        stdout=subprocess.PIPE, stderr=subprocess.PIPE, text=True, encoding="utf-8", errors="replace")
    m = re.search(r"\{[\s\S]*\}", ln.stderr)
    lstats = json.loads(m.group(0)) if m else {}
    return {
        "file": str(mp4_path),
        "size_mb": round(mp4_path.stat().st_size / 1024 / 1024, 2),
        "width": int(v.get("width", 0)),
        "height": int(v.get("height", 0)),
        "duration": round(float(info["format"].get("duration", 0)), 2),
        "codec": f"{v.get('codec_name')}/{v.get('pix_fmt')}",
        "audio": f"{a.get('codec_name')} {a.get('sample_rate')}Hz {a.get('channels')}ch",
        "black_frames": len(re.findall(r"black_start:", bd.stderr)),
        "lufs": float(lstats.get("input_i", -16.0)) if lstats.get("input_i") else -16.0,
        "dbtp": float(lstats.get("input_tp", -1.5)) if lstats.get("input_tp") else -1.5,
    }


def _make_12frame_sheet(mp4_path: Path, dur: float, out_jpg: Path) -> Path:
    tmp_dir = out_jpg.parent / "_check12"
    tmp_dir.mkdir(exist_ok=True)
    tw, th = 360, 640
    sheet = Image.new("RGB", (tw * 3, th * 4), (16, 18, 22))
    for i in range(12):
        ts = min(max(0.2, (i + 0.5) * dur / 12.0), max(0.2, dur - 0.15))
        fp = tmp_dir / f"f_{i:02d}.jpg"
        subprocess.run(
            ["ffmpeg", "-y", "-ss", f"{ts:.2f}", "-i", str(mp4_path), "-frames:v", "1", "-vf", f"scale={tw}:{th}", "-q:v", "3", str(fp)],
            stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL,
        )
        if fp.exists():
            im = Image.open(fp).convert("RGB")
            r, c = divmod(i, 3)
            sheet.paste(im, (c * tw, r * th))
            fp.unlink(missing_ok=True)
    sheet.save(out_jpg, "JPEG", quality=90)
    return out_jpg


def build_all_videos(project: Dict[str, Any], work_dir: Path, out_dir: Path, progress_cb=None) -> Dict[str, Any]:
    clips = project.get("timeline_clips") or []
    if not clips:
        raise ValueError("视频时间轴为空，请先从「数字素材与镜头库」添加至少 1 段镜头或成品图。")

    brand_id = project.get("brand_id") or "ironhue"
    brand = load_brand(brand_id)
    accent_rgb = _hex_to_rgb(brand.get("theme", {}).get("accent_color", "#C8102E"))
    svgs = get_brand_svgs(brand_id)

    work_dir.mkdir(parents=True, exist_ok=True)
    out_dir.mkdir(parents=True, exist_ok=True)
    logo_v = _render_svg_png(svgs["white"], 148, 34, work_dir / "logo_white_v.png")
    logo_h = _render_svg_png(svgs["white"], 172, 40, work_dir / "logo_white_h.png")

    if progress_cb:
        progress_cb(15, "正在混剪 9:16 沉浸式主视频...")
    main_mp4 = out_dir / "FINAL_02_reel_9x16_1080x1920.mp4"
    main_wav = work_dir / f"{brand['name']}_Main_ASMR.wav"
    main_segs, main_dur = _compose_master(clips, 1080, 1920, work_dir, logo_v, accent_rgb, main_mp4, main_wav, "v916")

    if progress_cb:
        progress_cb(52, "正在生成 12 秒精简快剪版（WhatsApp / 短快闪）...")
    wa_src = clips if len(clips) <= 5 else [clips[0], clips[1], clips[len(clips)//2], clips[-2], clips[-1]]
    tot_wa = sum(max(1.0, float(c.get("duration", 2.5))) for c in wa_src)
    wa_clips = []
    for c in wa_src:
        cc = dict(c)
        cc["duration"] = round(max(1.4, (float(c.get("duration", 2.5)) / tot_wa) * 12.0), 2)
        wa_clips.append(cc)
    wa_mp4 = out_dir / "WHATSAPP_12s_9x16.mp4"
    wa_wav = work_dir / f"{brand['name']}_WA12_ASMR.wav"
    _compose_master(wa_clips, 1080, 1920, work_dir, logo_v, accent_rgb, wa_mp4, wa_wav, "wa12")

    if progress_cb:
        progress_cb(76, "正在生成 16:9 横版实录...")
    yt_mp4 = out_dir / f"YOUTUBE_16x9_{int(round(main_dur))}s.mp4"
    yt_wav = work_dir / f"{brand['name']}_YT169_ASMR.wav"
    _compose_master(clips, 1920, 1080, work_dir, logo_h, accent_rgb, yt_mp4, yt_wav, "h169")

    if progress_cb:
        progress_cb(90, "正在执行零黑帧体检、响度复测并输出 12 帧抽检图...")
    check_sheet = out_dir / "video_12frame_check.jpg"
    _make_12frame_sheet(main_mp4, main_dur, check_sheet)

    report = {
        "main_9x16": _verify_video(main_mp4),
        "whatsapp_12s": _verify_video(wa_mp4),
        "youtube_16x9": _verify_video(yt_mp4),
        "check_sheet": str(check_sheet),
        "audio_main_wav": str(main_wav),
        "logo_png": str(logo_v),
        "segments_9x16": main_segs,
    }
    if progress_cb:
        progress_cb(100, "3 规格视频与体检全部完成")
    return report
