# -*- coding: utf-8 -*-
"""
BrandFlow Studio — V3 Broadcast Pro Video Engine
Features:
- RTX 5060 Ti Real-ESRGAN Vulkan 4x GPU super-resolution with persistent disk frame cache
- Smooth slow-motion + FFmpeg optical-flow motion interpolation (30fps)
- 100% all-motion real footage end-to-end (zero static-photo outro splice)
- Upgraded +50% crisp top-left brand/step header (automatically hidden on outro clip -> zero ghosting)
- Hero 560px brand outro lockup with IWF ribbon & clear domain/email bar
- Neural voiceover (edge-tts US/UK male) + sidechain-ducked industrial ambient bed (-16 LUFS)
- Strict zero-overlap word-highlighted Arial Black ASS subtitles safely above the bottom 24% UI zone
"""
from __future__ import annotations

import asyncio
import json
import math
import random
import shutil
import struct
import subprocess
import time
import wave
from pathlib import Path
from typing import Any

from PIL import Image, ImageDraw, ImageFont
from playwright.sync_api import sync_playwright

STUDIO_ROOT = Path(__file__).resolve().parent.parent
REALESRGAN_EXE = STUDIO_ROOT / "tools" / "realesrgan" / "realesrgan-ncnn-vulkan.exe"
DEFAULT_LOGO_WHITE = STUDIO_ROOT / "assets" / "brand" / "logo_white.svg"
FALLBACK_LOGO_WHITE = DEFAULT_LOGO_WHITE
SHARED_SR_CACHE = STUDIO_ROOT / "data" / "cache" / "sr_cache"


def _run(cmd: list[str], desc: str = "") -> subprocess.CompletedProcess:
    t0 = time.time()
    r = subprocess.run(cmd, capture_output=True, text=True, encoding="utf-8", errors="replace")
    dt = time.time() - t0
    if r.returncode != 0:
        raise RuntimeError(f"[{desc}] failed ({dt:.1f}s):\n{r.stderr[-1200:]}")
    print(f"[OK] {desc} ({dt:.1f}s)", flush=True)
    return r


def _probe_fps(path: Path) -> float:
    r = subprocess.run(
        ["ffprobe", "-v", "error", "-select_streams", "v:0",
         "-show_entries", "stream=avg_frame_rate", "-of", "default=nw=1:nk=1", str(path)],
        capture_output=True, text=True,
    )
    txt = r.stdout.strip()
    if "/" in txt:
        a, b = txt.split("/")
        return float(a) / max(1.0, float(b))
    return float(txt or 30.0)


def _probe_dur(path: Path) -> float:
    r = subprocess.run(
        ["ffprobe", "-v", "error", "-show_entries", "format=duration",
         "-of", "default=nw=1:nk=1", str(path)],
        capture_output=True, text=True,
    )
    return float(r.stdout.strip() or 0.0)


def _ass_ts(sec: float) -> str:
    sec = max(0.0, sec)
    h = int(sec // 3600)
    m = int((sec % 3600) // 60)
    s = int(sec % 60)
    cs = int(round((sec - math.floor(sec)) * 100))
    if cs >= 100:
        cs = 0
        s += 1
    return f"{h}:{m:02d}:{s:02d}.{cs:02d}"


def generate_voice_segments(
    segments: list[tuple[str, str]],
    out_dir: Path,
    voice: str = "en-US-AndrewMultilingualNeural",
    rate: str = "-3%",
    pitch: str = "-2Hz",
) -> list[dict[str, Any]]:
    import edge_tts

    out_dir.mkdir(parents=True, exist_ok=True)
    meta_path = out_dir / "voice_segments.json"

    async def _gen_one(key: str, text: str, mp3_path: Path):
        for attempt in range(1, 6):
            try:
                comm = edge_tts.Communicate(text, voice, rate=rate, pitch=pitch, boundary="WordBoundary")
                words = []
                audio_bytes = bytearray()
                async for chunk in comm.stream():
                    if chunk["type"] == "audio":
                        audio_bytes.extend(chunk["data"])
                    elif chunk["type"] == "WordBoundary":
                        words.append({
                            "text": chunk["text"],
                            "start": round(chunk["offset"] / 1e7, 3),
                            "dur": round(chunk["duration"] / 1e7, 3),
                        })
                if len(audio_bytes) < 2000:
                    raise RuntimeError("Empty audio buffer")
                mp3_path.write_bytes(audio_bytes)
                return round(_probe_dur(mp3_path), 3), words
            except Exception as exc:
                print(f"  TTS retry {attempt} for {key}: {type(exc).__name__}", flush=True)
                await asyncio.sleep(2.0 * attempt)
        raise RuntimeError(f"TTS failed for {key}")

    async def _run_all():
        result = []
        for key, text in segments:
            mp3 = out_dir / f"{key}.mp3"
            dur, words = await _gen_one(key, text, mp3)
            result.append({"key": key, "text": text, "duration": dur, "words": words})
            print(f"[OK] TTS {key}: {dur:.3f}s ({len(words)} words)", flush=True)
            await asyncio.sleep(1.0)
        return result

    meta = asyncio.run(_run_all())
    meta_path.write_text(json.dumps(meta, indent=2), encoding="utf-8")
    return meta


def _synthesize_ambient_bed(out_wav: Path, total_dur: float, seed: int = 42, style: str = "industrial") -> None:
    sr = 48000
    n_samples = int((total_dur + 0.5) * sr)
    buf = bytearray()
    if style in ("warm_luxury", "gallery"):
        # Gentle stereo 48kHz warm acoustic chord pad (ideal for art studio / luxury packaging)
        freqs = [155.56, 233.08, 293.66, 349.23, 392.00] if style == "warm_luxury" else [130.81, 196.00, 246.94, 293.66, 329.63]
        amps = [0.22, 0.16, 0.10, 0.08, 0.05]
        for i in range(n_samples):
            t = i / sr
            fade_in = min(1.0, t / 1.4)
            fade_out = min(1.0, max(0.0, (total_dur - t) / 1.8))
            swell = 0.74 + 0.26 * math.sin(2.0 * math.pi * 0.10 * t)
            vl = vr = 0.0
            for idx, (f, a) in enumerate(zip(freqs, amps)):
                detune = 1.0 + 0.0011 * math.sin(2.0 * math.pi * (0.06 + idx * 0.02) * t)
                ph = 2.0 * math.pi * f * detune * t
                vl += a * math.sin(ph)
                vr += a * math.sin(ph + 0.12 * (idx + 1))
            sl = int(max(-0.95, min(0.95, vl * 0.15 * swell * fade_in * fade_out)) * 32767)
            sr_v = int(max(-0.95, min(0.95, vr * 0.15 * swell * fade_in * fade_out)) * 32767)
            buf.extend(struct.pack("<hh", sl, sr_v))
    else:
        rng = random.Random(seed)
        lp1 = lp2 = 0.0
        for i in range(n_samples):
            t = i / sr
            wn = rng.uniform(-1.0, 1.0)
            lp1 = 0.965 * lp1 + 0.035 * wn
            lp2 = 0.985 * lp2 + 0.015 * lp1
            pulse = 0.5 + 0.5 * math.sin(2.0 * math.pi * 1.0 * t)
            hum = 0.018 * math.sin(2.0 * math.pi * 62.0 * t) + 0.008 * math.sin(2.0 * math.pi * 124.0 * t)
            s = lp2 * 0.22 + hum * (0.7 + 0.3 * pulse)
            env = 1.0
            if t < 0.4:
                env = t / 0.4
            elif t > total_dur - 0.8:
                env = max(0.0, (total_dur - t) / 0.8)
            val = max(-0.95, min(0.95, s * env))
            iv = int(val * 32767)
            buf.extend(struct.pack("<hh", iv, iv))
    with wave.open(str(out_wav), "wb") as wf:
        wf.setnchannels(2)
        wf.setsampwidth(2)
        wf.setframerate(sr)
        wf.writeframes(bytes(buf))


def render_v3_pro_video(
    *,
    work_dir: Path,
    scenes: list[dict[str, Any]],
    voice_meta: list[dict[str, Any]],
    voice_scene_map: list[tuple[str, str]],
    out_main_mp4: Path,
    out_wa_mp4: Path | None = None,
    out_sheet_jpg: Path | None = None,
    outro_headline: str = "OEM CAST URETHANE",
    outro_sub: str = "DIRECT FREE-WEIGHTS FACTORY",
    brand_domain: str = "ironhue.com",
    brand_email: str = "sales@ironhue.com",
    accent_hex: str = "#C8102E",
    logo_white_svg: str | None = None,
    logo_outro_svg: str | None = None,
    ribbon_colors: list[str] | None = None,
    ambient_style: str = "industrial",
    shared_sr_dirs: dict[str, Path] | None = None,
    video_style: str = "studio_proof",
    show_subtitles: bool = True,
) -> dict[str, Any]:
    """
    Build a complete 9:16 V3 Broadcast Pro video + optional 12s WhatsApp cut + 12-frame visual check sheet.
    """
    work_dir.mkdir(parents=True, exist_ok=True)
    ov_dir = work_dir / "overlays_v3_final"
    clips_dir = work_dir / "clips_v3_final"
    ov_dir.mkdir(exist_ok=True)
    clips_dir.mkdir(exist_ok=True)

    if logo_white_svg is None:
        p_logo = DEFAULT_LOGO_WHITE if DEFAULT_LOGO_WHITE.exists() else FALLBACK_LOGO_WHITE
        logo_white_svg = p_logo.read_text(encoding="utf-8")

    # 1. Render upgraded +50% top-left overlays & bold 560px hero outro lockup
    with sync_playwright() as pw:
        browser = pw.chromium.launch()
        page = browser.new_page(viewport={"width": 1080, "height": 1920}, device_scale_factor=1)

        quiet_mode = (video_style == "quiet_film")
        for sc in scenes:
            if sc.get("hide_header") or quiet_mode:
                sc["overlay_png"] = None
                continue
            html = f"""<!doctype html><html><head><meta charset="utf-8"><style>
            *{{box-sizing:border-box;margin:0;padding:0}}
            html,body{{width:1080px;height:1920px;background:transparent;font-family:'Montserrat','Segoe UI','Arial Black',sans-serif;overflow:hidden}}
            .topgrad{{position:absolute;top:0;left:0;right:0;height:540px;background:linear-gradient(180deg,rgba(12,15,20,0.72) 0%,rgba(12,15,20,0.38) 58%,rgba(12,15,20,0) 100%)}}
            .hdr{{position:absolute;top:312px;left:114px;right:114px}}
            .logo{{width:216px;filter:drop-shadow(0 4px 14px rgba(0,0,0,0.82))}}
            .logo svg{{display:block;width:100%;height:auto}}
            .bar{{width:64px;height:5px;background:{accent_hex};margin:18px 0 14px;box-shadow:0 2px 8px rgba(0,0,0,0.6)}}
            .tag{{font-size:36px;font-weight:900;letter-spacing:2.2px;color:#fff;text-transform:uppercase;text-shadow:0 4px 16px rgba(0,0,0,0.92)}}
            .sub{{margin-top:6px;font-size:24px;font-weight:600;color:rgba(255,255,255,0.90);text-shadow:0 3px 12px rgba(0,0,0,0.92)}}
            </style></head><body>
            <div class="topgrad"></div>
            <div class="hdr">
              <div class="logo">{logo_white_svg}</div>
              <div class="bar"></div>
              <div class="tag">{sc['tag']}</div>
              <div class="sub">{sc['sub']}</div>
            </div></body></html>"""
            page.set_content(html, wait_until="load")
            out_png = ov_dir / f"ov_{sc['id']}.png"
            page.screenshot(path=str(out_png), omit_background=True)
            sc["overlay_png"] = out_png

        # Bold Hero Outro Lockup (uses brand vertical lockup & brand ribbon colors, ZERO duplicate top-left ghost!)
        outro_logo_markup = logo_outro_svg or logo_white_svg
        rc = ribbon_colors if (ribbon_colors and len(ribbon_colors) >= 2) else ["#C8102E", "#0052B4", "#F0B400", "#168A45"]
        ribbon_divs = "".join(f'<div style="background:{c}"></div>' for c in rc[:4])
        if quiet_mode:
            end_html = f"""<!doctype html><html><head><meta charset="utf-8"><style>
        *{{box-sizing:border-box;margin:0;padding:0}}
        html,body{{width:1080px;height:1920px;background:transparent;font-family:'Georgia','Times New Roman',serif;overflow:hidden}}
        .dim{{position:absolute;inset:0;background:radial-gradient(circle at 50% 48%,rgba(14,16,20,0.48) 0%,rgba(10,12,16,0.78) 100%)}}
        .box{{position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center;padding:0 96px}}
        .logo{{width:380px;max-height:240px;display:flex;align-items:center;justify-content:center;filter:drop-shadow(0 8px 28px rgba(0,0,0,0.55))}}
        .logo svg{{display:block;max-width:100%;max-height:240px;width:auto;height:auto}}
        .t2{{margin-top:34px;font-family:'Montserrat','Segoe UI',sans-serif;font-size:20px;font-weight:500;letter-spacing:5px;color:rgba(255,255,255,0.84);text-transform:uppercase}}
        </style></head><body>
        <div class="dim"></div>
        <div class="box">
          <div class="logo">{outro_logo_markup}</div>
          <div class="t2">{brand_domain}</div>
        </div></body></html>"""
        else:
            end_html = f"""<!doctype html><html><head><meta charset="utf-8"><style>
        *{{box-sizing:border-box;margin:0;padding:0}}
        html,body{{width:1080px;height:1920px;background:transparent;font-family:'Montserrat','Segoe UI','Arial Black',sans-serif;overflow:hidden}}
        .dim{{position:absolute;inset:0;background:radial-gradient(circle at 50% 45%,rgba(12,14,18,0.72) 0%,rgba(10,12,16,0.92) 100%)}}
        .box{{position:absolute;top:600px;left:64px;right:64px;display:flex;flex-direction:column;align-items:center;text-align:center}}
        .logo{{width:520px;filter:drop-shadow(0 12px 36px rgba(0,0,0,0.85))}}
        .logo svg{{display:block;width:100%;height:auto}}
        .rule{{width:140px;height:6px;background:{accent_hex};margin:34px 0 28px;box-shadow:0 4px 16px rgba(0,0,0,0.45)}}
        .t1{{font-size:52px;font-weight:900;letter-spacing:3.2px;color:#fff;text-transform:uppercase;line-height:1.12;text-shadow:0 6px 24px rgba(0,0,0,0.9)}}
        .t2{{margin-top:16px;font-size:26px;font-weight:700;letter-spacing:3px;color:rgba(255,255,255,0.88);text-transform:uppercase;text-shadow:0 4px 16px rgba(0,0,0,0.85)}}
        .cta{{margin-top:40px;padding:18px 42px;border:2px solid rgba(255,255,255,0.30);background:rgba(20,23,29,0.78);font-size:30px;font-weight:800;letter-spacing:1.6px;color:#fff;border-radius:6px}}
        .cta span{{color:{accent_hex};margin:0 12px}}
        .iwf{{margin-top:42px;width:420px;height:7px;display:flex;box-shadow:0 6px 20px rgba(0,0,0,0.6);border-radius:3px;overflow:hidden}}
        .iwf div{{flex:1}}
        </style></head><body>
        <div class="dim"></div>
        <div class="box">
          <div class="logo">{outro_logo_markup}</div>
          <div class="rule"></div>
          <div class="t1">{outro_headline}</div>
          <div class="t2">{outro_sub}</div>
          <div class="cta">{brand_domain}<span>|</span>{brand_email}</div>
          <div class="iwf">{ribbon_divs}</div>
        </div></body></html>"""
        page.set_content(end_html, wait_until="load")
        end_png = ov_dir / "outro_lockup_hero.png"
        page.screenshot(path=str(end_png), omit_background=True)
        browser.close()
    print("[OK] Rendered upgraded +50% headers & 560px hero outro lockup", flush=True)

    # 2. Render all dynamic scenes (RTX 5060 Ti GPU SR for 720p clips with cache reuse + optical-flow slow-mo)
    actual_starts: dict[str, tuple[float, float]] = {}
    t_acc = 0.0
    shared_sr_dirs = shared_sr_dirs or {}

    for sc in scenes:
        cid = sc["id"]
        out_clip = clips_dir / f"{cid}.mp4"
        src_path = Path(sc["src"])
        src_fps = _probe_fps(src_path)
        grade = sc.get("grade", "eq=contrast=1.05:saturation=1.06:brightness=0.01,noise=alls=3:allf=t")
        has_ov = sc.get("overlay_png") is not None

        if sc.get("gpu_sr") and REALESRGAN_EXE.exists():
            ext_fps = min(24.0, src_fps)
            cached_dir = shared_sr_dirs.get(cid)
            if cached_dir and cached_dir.exists() and len(list(cached_dir.glob("frame_*.jpg"))) >= 20:
                f_out = cached_dir
                n_frames = len(list(f_out.glob("frame_*.jpg")))
                print(f"  -> Reusing shared GPU SR cache for {cid}: {n_frames} frames ({f_out.name})", flush=True)
            else:
                f_in = work_dir / f"frames_in_{cid}"
                f_out = work_dir / f"frames_sr_{cid}"
                f_in.mkdir(parents=True, exist_ok=True)
                f_out.mkdir(parents=True, exist_ok=True)
                existing_in = list(f_in.glob("frame_*.jpg"))
                if len(existing_in) < 20:
                    for old in existing_in:
                        old.unlink()
                    vf_ext = f"crop={sc['crop']}"
                    if sc.get("hflip"):
                        vf_ext += ",hflip"
                    vf_ext += f",fps={ext_fps:.3f}"
                    _run([
                        "ffmpeg", "-y", "-v", "error",
                        "-ss", f"{sc['ss']:.3f}", "-t", f"{sc['src_dur']:.3f}",
                        "-i", str(src_path), "-vf", vf_ext, "-q:v", "2",
                        str(f_in / "frame_%05d.jpg"),
                    ], f"Extract raw frames {cid}")
                n_frames = len(list(f_in.glob("frame_*.jpg")))
                existing_sr = list(f_out.glob("frame_*.jpg"))
                if len(existing_sr) < n_frames:
                    print(f"  -> RTX 5060 Ti Real-ESRGAN x4plus upscaling {n_frames} frames for {cid}...", flush=True)
                    _run([
                        str(REALESRGAN_EXE),
                        "-i", str(f_in), "-o", str(f_out),
                        "-n", "realesrgan-x4plus", "-s", "4",
                        "-g", "0", "-t", "0", "-j", "2:2:2", "-f", "jpg",
                    ], f"RTX 5060 Ti GPU SR {cid} ({n_frames} frames)")
                else:
                    print(f"  -> Reusing local GPU SR cache for {cid}: {len(existing_sr)} frames", flush=True)

            pts_mult = sc["target_dur"] / max(0.1, (n_frames / ext_fps))
            base_chain = (
                f"[0:v]scale=1080:1920:flags=lanczos+accurate_rnd,"
                f"setpts={pts_mult:.5f}*PTS,"
                f"minterpolate=fps=30:mi_mode=mci:mc_mode=obmc:me_mode=bidir:me=epzs,"
                f"cas=0.22,{grade},trim=duration={sc['target_dur']:.3f},setpts=PTS-STARTPTS"
            )
            if has_ov:
                cmd = [
                    "ffmpeg", "-y", "-v", "error",
                    "-framerate", f"{ext_fps:.3f}", "-i", str(f_out / "frame_%05d.jpg"),
                    "-i", str(sc["overlay_png"]),
                    "-filter_complex", f"{base_chain}[base];[base][1:v]overlay=0:0:eof_action=repeat[v]",
                    "-map", "[v]", "-an",
                    "-c:v", "libx264", "-preset", "fast", "-crf", "16",
                    "-pix_fmt", "yuv420p", "-r", "30", str(out_clip),
                ]
            else:
                cmd = [
                    "ffmpeg", "-y", "-v", "error",
                    "-framerate", f"{ext_fps:.3f}", "-i", str(f_out / "frame_%05d.jpg"),
                    "-filter_complex", f"{base_chain}[v]",
                    "-map", "[v]", "-an",
                    "-c:v", "libx264", "-preset", "fast", "-crf", "16",
                    "-pix_fmt", "yuv420p", "-r", "30", str(out_clip),
                ]
            _run(cmd, f"GPU-SR optical-flow render {cid}")
        else:
            pts_mult = sc["target_dur"] / max(0.1, sc["src_dur"])
            flip_f = ",hflip" if sc.get("hflip") else ""
            base_chain = (
                f"[0:v]crop={sc['crop']}{flip_f},"
                f"hqdn3d=1.2:1.2:3.5:3.5,"
                f"scale=1080:1920:flags=lanczos+accurate_rnd,"
                f"cas=0.38,unsharp=3:3:0.35,"
                f"setpts={pts_mult:.5f}*PTS,"
                f"minterpolate=fps=30:mi_mode=mci:mc_mode=obmc:me_mode=bidir:me=epzs,"
                f"{grade},trim=duration={sc['target_dur']:.3f},setpts=PTS-STARTPTS"
            )
            if has_ov:
                cmd = [
                    "ffmpeg", "-y", "-v", "error",
                    "-ss", f"{sc['ss']:.3f}", "-t", f"{sc['src_dur']:.3f}", "-i", str(src_path),
                    "-i", str(sc["overlay_png"]),
                    "-filter_complex", f"{base_chain}[base];[base][1:v]overlay=0:0:eof_action=repeat[v]",
                    "-map", "[v]", "-an",
                    "-c:v", "libx264", "-preset", "fast", "-crf", "16",
                    "-pix_fmt", "yuv420p", "-r", "30", str(out_clip),
                ]
            else:
                cmd = [
                    "ffmpeg", "-y", "-v", "error",
                    "-ss", f"{sc['ss']:.3f}", "-t", f"{sc['src_dur']:.3f}", "-i", str(src_path),
                    "-filter_complex", f"{base_chain}[v]",
                    "-map", "[v]", "-an",
                    "-c:v", "libx264", "-preset", "fast", "-crf", "16",
                    "-pix_fmt", "yuv420p", "-r", "30", str(out_clip),
                ]
            _run(cmd, f"1080p CAS optical-flow render {cid}")

        act_d = _probe_dur(out_clip)
        assert abs(act_d - sc["target_dur"]) < 0.25, f"Duration mismatch {cid}: {act_d} vs {sc['target_dur']}"
        sc["clip_mp4"] = out_clip
        actual_starts[cid] = (t_acc, act_d)
        t_acc += act_d

    total_vid = round(t_acc, 3)

    # 3. Concat + smooth hero 560px outro lockup fade on final 2.0s (NO duplicate header!)
    concat_txt = work_dir / "concat_v3_final.txt"
    concat_txt.write_text("\n".join(f"file '{sc['clip_mp4'].as_posix()}'" for sc in scenes), encoding="utf-8")
    merged_silent = work_dir / "merged_v3_final.mp4"
    fade_start = max(0.0, total_vid - 2.05)
    _run([
        "ffmpeg", "-y", "-v", "error",
        "-f", "concat", "-safe", "0", "-i", str(concat_txt),
        "-loop", "1", "-t", f"{total_vid:.3f}", "-i", str(end_png),
        "-filter_complex",
        f"[1:v]format=rgba,fade=t=in:st={fade_start:.3f}:d=0.45:alpha=1[endov];"
        f"[0:v][endov]overlay=0:0:shortest=1[v]",
        "-map", "[v]", "-an",
        "-c:v", "libx264", "-preset", "medium", "-crf", "15",
        "-pix_fmt", "yuv420p", "-r", "30", str(merged_silent),
    ], "Concat dynamic scenes + hero 560px outro fade")

    # 4. Build exact-aligned voiceover + sidechain-ducked ambient bed (-16 LUFS)
    vo_by_key = {m["key"]: m for m in voice_meta}
    vo_offsets = [(vk, actual_starts[cid][0] + 0.08) for vk, cid in voice_scene_map]

    vo_inputs, fc_parts, mix_labels = [], [], []
    for idx, (k, off) in enumerate(vo_offsets):
        vo_inputs.extend(["-i", str(work_dir / f"{k}.mp3")])
        ms = int(round(off * 1000))
        fc_parts.append(
            f"[{idx}:a]aresample=48000,aformat=sample_fmts=fltp:channel_layouts=stereo,adelay={ms}|{ms}[v{idx}]"
        )
        mix_labels.append(f"[v{idx}]")

    vo_full = work_dir / "voiceover_v3_final.wav"
    fc_vo = (
        ";".join(fc_parts)
        + f";{''.join(mix_labels)}amix=inputs={len(vo_offsets)}:duration=longest:normalize=0,"
        + f"apad=whole_dur={total_vid:.3f},atrim=duration={total_vid:.3f}[vo]"
    )
    _run(["ffmpeg", "-y", "-v", "error", *vo_inputs, "-filter_complex", fc_vo,
          "-map", "[vo]", "-c:a", "pcm_s16le", "-ar", "48000", str(vo_full)], "Align voiceover track")

    amb_wav = work_dir / "ambient_v3_final.wav"
    _synthesize_ambient_bed(amb_wav, total_vid, seed=42, style=ambient_style)

    mixed_wav = work_dir / "final_mix_lufs16.wav"
    _run([
        "ffmpeg", "-y", "-v", "error",
        "-i", str(vo_full), "-i", str(amb_wav),
        "-filter_complex",
        f"[0:a]highpass=f=75,acompressor=threshold=-18dB:ratio=2.5:attack=10:release=120,asplit=2[vo_main][vo_sc];"
        f"[1:a]atrim=duration={total_vid:.3f},volume=0.45[amb];"
        f"[amb][vo_sc]sidechaincompress=threshold=0.02:ratio=6:attack=25:release=320[amb_ducked];"
        f"[vo_main][amb_ducked]amix=inputs=2:duration=first:normalize=0,loudnorm=I=-16:TP=-1.5:LRA=9[outa]",
        "-map", "[outa]", "-c:a", "pcm_s16le", "-ar", "48000", str(mixed_wav),
    ], "Sidechain mix voiceover + ambient (-16 LUFS)")

    # 5. Zero-overlap word-highlighted Arial Black ASS captions
    raw_cues = []
    for k, off in vo_offsets:
        words = vo_by_key[k]["words"]
        chunks = []
        i = 0
        while i < len(words):
            rem = len(words) - i
            take = 3 if rem != 4 else 2
            chunks.append(words[i:i + take])
            i += take
        for c_idx, ch in enumerate(chunks):
            for w_idx, w in enumerate(ch):
                ws = off + w["start"]
                if w_idx + 1 < len(ch):
                    we = off + ch[w_idx + 1]["start"]
                elif c_idx + 1 < len(chunks):
                    we = min(off + w["start"] + w["dur"] + 0.12, off + chunks[c_idx + 1][0]["start"])
                else:
                    we = off + w["start"] + max(0.28, w["dur"] + 0.10)
                parts = []
                for j, ww in enumerate(ch):
                    txt = ww["text"].upper()
                    if j == w_idx:
                        parts.append(r"{\c&H004FD4FF&}" + txt + r"{\c&H00FFFFFF&}")
                    else:
                        parts.append(txt)
                raw_cues.append([ws, we, " ".join(parts)])

    raw_cues.sort(key=lambda x: x[0])
    clean_events = []
    for i, (ws, we, txt) in enumerate(raw_cues):
        if i + 1 < len(raw_cues):
            nxt = raw_cues[i + 1][0]
            if we > nxt - 0.015:
                we = nxt - 0.015
        if we > fade_start - 0.30:
            we = fade_start - 0.30
        if we > ws + 0.04 and ws < fade_start - 0.35:
            clean_events.append(f"Dialogue: 0,{_ass_ts(ws)},{_ass_ts(we)},Cap,,0,0,0,,{txt}")

    ass_style_line = (
        "Style: Cap,Georgia,38,&H00FFFFFF&,&H00FFFFFF&,&H600D0F14&,&H40000000&,0,0,0,0,100,100,1.2,0,1,2.2,1.5,2,72,72,495,1"
        if quiet_mode
        else "Style: Cap,Arial Black,58,&H00FFFFFF&,&H00FFFFFF&,&H000D0F14&,&H90000000&,-1,0,0,0,100,100,1,0,1,5.0,3.0,2,56,56,515,1"
    )
    ass_path = work_dir / "captions_v3_final.ass"
    ass_header = f"""[Script Info]
ScriptType: v4.00+
PlayResX: 1080
PlayResY: 1920
ScaledBorderAndShadow: yes

[V4+ Styles]
Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding
{ass_style_line}

[Events]
Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text
"""
    ass_path.write_text(ass_header + ("\n".join(clean_events) + "\n" if show_subtitles else ""), encoding="utf-8")

    # 6. Final broadcast mux (Anti-compression social Rec.709 VBV profile: prevents IG/FB/Metricool heavy re-encoding)
    out_main_mp4.parent.mkdir(parents=True, exist_ok=True)
    ass_esc = str(ass_path).replace("\\", "/").replace(":", r"\:")
    vf_final = f"ass='{ass_esc}',format=yuv420p" if (show_subtitles and clean_events) else "format=yuv420p"
    _run([
        "ffmpeg", "-y", "-v", "error",
        "-i", str(merged_silent), "-i", str(mixed_wav),
        "-vf", vf_final,
        "-map", "0:v:0", "-map", "1:a:0",
        "-c:v", "libx264", "-preset", "slow", "-crf", "18",
        "-maxrate", "6000k", "-bufsize", "12000k",
        "-g", "60", "-keyint_min", "60", "-sc_threshold", "0",
        "-profile:v", "high", "-level", "4.1", "-pix_fmt", "yuv420p",
        "-colorspace", "bt709", "-color_primaries", "bt709", "-color_trc", "bt709",
        "-c:a", "aac", "-b:a", "192k", "-ar", "48000", "-ac", "2",
        "-shortest", "-movflags", "+faststart", str(out_main_mp4),
    ], f"Final V3 broadcast mux -> {out_main_mp4.name}")

    # Optional crisp 12s WhatsApp Status highlight (first 2.0s of 5 dynamic cuts + 2.0s hero outro)
    if out_wa_mp4 is not None:
        out_wa_mp4.parent.mkdir(parents=True, exist_ok=True)
        pick_scenes = scenes[:5] + [scenes[-1]]
        wa_parts = []
        for idx, sc in enumerate(pick_scenes):
            wp = work_dir / f"wa_seg_{idx}.mp4"
            seg_d = 2.0
            _run([
                "ffmpeg", "-y", "-v", "error", "-i", str(sc["clip_mp4"]),
                "-t", f"{seg_d:.2f}", "-c:v", "libx264", "-preset", "fast", "-crf", "18",
                "-pix_fmt", "yuv420p", "-r", "30", "-an", str(wp),
            ], f"Trim WA seg {idx}")
            wa_parts.append(wp)
        wa_concat = work_dir / "wa_concat.txt"
        wa_concat.write_text("\n".join(f"file '{p.as_posix()}'" for p in wa_parts), encoding="utf-8")
        _run([
            "ffmpeg", "-y", "-v", "error",
            "-f", "concat", "-safe", "0", "-i", str(wa_concat),
            "-loop", "1", "-t", "12.0", "-i", str(end_png),
            "-i", str(amb_wav),
            "-filter_complex",
            "[1:v]format=rgba,fade=t=in:st=10.1:d=0.4:alpha=1[eo];[0:v][eo]overlay=0:0:shortest=1[v];"
            "[2:a]atrim=duration=12.0,loudnorm=I=-16:TP=-1.5:LRA=9[a]",
            "-map", "[v]", "-map", "[a]",
            "-c:v", "libx264", "-preset", "medium", "-crf", "20", "-pix_fmt", "yuv420p",
            "-c:a", "aac", "-b:a", "160k", "-shortest", "-movflags", "+faststart", str(out_wa_mp4),
        ], f"Build 12s WhatsApp highlight -> {out_wa_mp4.name}")

    # 7. Audit (ffprobe + blackdetect + 12-frame visual check sheet)
    pr = subprocess.run(
        ["ffprobe", "-v", "error", "-show_entries", "format=duration,size,bit_rate", "-of", "json", str(out_main_mp4)],
        capture_output=True, text=True,
    )
    fmt = json.loads(pr.stdout)["format"]
    vdur = float(fmt["duration"])
    bd = subprocess.run(
        ["ffmpeg", "-i", str(out_main_mp4), "-vf", "blackdetect=d=0.1:pix_th=0.10", "-an", "-f", "null", "-"],
        capture_output=True, text=True,
    )
    black_cnt = len([l for l in bd.stderr.splitlines() if "black_start" in l])

    if out_sheet_jpg is not None:
        out_sheet_jpg.parent.mkdir(parents=True, exist_ok=True)
        cols, rows = 3, 4
        cw, ch = 360, 640
        sheet = Image.new("RGB", (cols * cw, rows * ch), (14, 16, 20))
        f_lbl = ImageFont.truetype(r"C:\Windows\Fonts\consola.ttf", 20)
        for idx in range(12):
            ts = 0.35 + (vdur - 0.55) * (idx / 11.0)
            tmp = work_dir / f"sheet_{idx:02d}.png"
            _run(["ffmpeg", "-y", "-v", "error", "-ss", f"{ts:.2f}", "-i", str(out_main_mp4), "-frames:v", "1", str(tmp)], f"Frame {idx}")
            im = Image.open(tmp).convert("RGB").resize((cw, ch), Image.Resampling.LANCZOS)
            d = ImageDraw.Draw(im)
            d.rectangle([8, ch - 36, 118, ch - 8], fill=(0, 0, 0))
            d.text((14, ch - 32), f"{ts:05.2f}s", fill=(255, 220, 80), font=f_lbl)
            sheet.paste(im, ((idx % cols) * cw, (idx // cols) * ch))
            tmp.unlink()
        sheet.save(out_sheet_jpg, quality=92)

    return {
        "main_mp4": str(out_main_mp4),
        "duration": round(vdur, 2),
        "size_mb": round(int(fmt["size"]) / 1024 / 1024, 2),
        "bitrate_mbps": round(int(fmt["bit_rate"]) / 1_000_000, 2),
        "black_frames": black_cnt,
        "sheet_jpg": str(out_sheet_jpg) if out_sheet_jpg else None,
        "clips_dir": str(clips_dir),
        "mixed_wav": str(mixed_wav),
    }


def _probe_wh(path: Path) -> tuple[int, int]:
    r = subprocess.run(
        ["ffprobe", "-v", "error", "-select_streams", "v:0",
         "-show_entries", "stream=width,height", "-of", "json", str(path)],
        capture_output=True, text=True,
    )
    try:
        st = json.loads(r.stdout)["streams"][0]
        return int(st["width"]), int(st["height"])
    except Exception:
        return 1920, 1080


def build_project_v3_pro(
    project: dict[str, Any],
    work_dir: Path,
    out_dir: Path,
    *,
    voice: str = "en-US-AndrewMultilingualNeural",
    enable_gpu_sr: bool = True,
    voiceover_lines: list[str] | None = None,
    outro_headline: str | None = None,
    outro_sub: str | None = None,
    video_style: str = "studio_proof",
    show_subtitles: bool = True,
    progress_cb=None,
) -> dict[str, Any]:
    """
    BrandFlow Studio adapter: converts project timeline_clips + brand kit into a full V3 Broadcast Pro video
    and returns a report dict 100% compatible with exporter.py and QC Wall.
    """
    from app.settings import get_brand_svgs, load_brand
    from app.video_engine import _verify_video

    raw_clips = [c for c in (project.get("timeline_clips") or []) if c.get("type") == "video"]
    for i, clip in enumerate(raw_clips):
        if not Path(clip.get("abs_path") or "").is_file():
            raise ValueError(f"第 {i + 1} 段视频不存在，请重新选择镜头")
    if not raw_clips:
        raise ValueError("V3 广播级模式要求全程真实动态视频镜头，请先在时间轴添加至少 1 段动态视频片段。")

    brand_id = project.get("brand_id") or "ironhue"
    brand = load_brand(brand_id)
    svgs = get_brand_svgs(brand_id)
    accent_hex = brand.get("theme", {}).get("accent_color", "#C8102E")
    brand_domain = (brand.get("website") or "ironhue.com").replace("https://", "").replace("http://", "").strip("/")
    brand_email = brand.get("email") or f"sales@{brand_domain}"
    brand_name = brand.get("name") or "IRONHUE"

    work_dir.mkdir(parents=True, exist_ok=True)
    out_dir.mkdir(parents=True, exist_ok=True)

    # Prepare voiceover lines aligned to timeline video clips
    lines = [ln.strip() for ln in (voiceover_lines or [])]
    while lines and not lines[-1]:
        lines.pop()
    if len(lines) > len(raw_clips):
        raise ValueError("旁白行数超过视频镜头数，请合并多出的行后再制作")
    if not lines:
        lines = []
        for idx, c in enumerate(raw_clips):
            t = (c.get("step_title") or c.get("label") or f"Step {idx + 1}").replace("/", " ")
            s = (c.get("step_sub") or "").strip()
            lines.append(f"{t}. {s}." if s else f"{t} at {brand_name}.")

    if progress_cb:
        progress_cb(10, f"正在生成神经语音解说（{voice}）与逐词时间戳...")
    seg_specs = [(f"seg_{i:02d}", txt) for i, txt in enumerate(lines) if txt]
    vo_meta = generate_voice_segments(seg_specs, work_dir, voice=voice)
    by_segment = {segment["key"]: segment for segment in vo_meta}

    # Build scenes list mapping each clip cleanly to 9:16 crop + auto GPU SR if < 1080p
    scenes: list[dict[str, Any]] = []
    vo_scene_map: list[tuple[str, str]] = []
    n_clips = len(raw_clips)
    for i, c in enumerate(raw_clips):
        src = Path(c["abs_path"])
        w, h = _probe_wh(src)
        crop_h = h
        crop_w = int(round(crop_h * 9 / 16))
        if crop_w > w:
            crop_w = w
            crop_h = int(round(crop_w * 16 / 9))
        focus = (c.get("focus") or "center").lower()
        if focus == "left":
            cx = 0
        elif focus == "right":
            cx = max(0, w - crop_w)
        else:
            cx = max(0, (w - crop_w) // 2)
        cy = max(0, (h - crop_h) // 2)

        ss = float(c.get("start") or 0.0)
        end_t = float(c.get("end") or (ss + float(c.get("duration") or 3.5)))
        src_dur = max(1.2, end_t - ss)
        # Lock clip duration to matched voice segment if 1-to-1, else clip duration
        segment = by_segment.get(f"seg_{i:02d}")
        if segment:
            target_dur = round(segment["duration"] + (1.45 if i == n_clips - 1 else 0.22), 2)
            vo_scene_map.append((segment["key"], f"sc_{i:02d}"))
        else:
            target_dur = round(float(c.get("duration") or 3.5), 2)

        is_low_res = min(w, h) < 900
        scenes.append({
            "id": f"sc_{i:02d}",
            "src": src,
            "ss": ss,
            "src_dur": src_dur,
            "target_dur": target_dur,
            "crop": f"{crop_w}:{crop_h}:{cx}:{cy}",
            "gpu_sr": bool(enable_gpu_sr and is_low_res),
            "hide_header": bool(i == n_clips - 1),
            "tag": c.get("step_title") or f"{i + 1:02d} / {c.get('label', 'PRODUCTION')}",
            "sub": c.get("step_sub") or "",
        })

    if progress_cb:
        progress_cb(30, "正在执行 RTX GPU 超分、光流稳速、混音与卡点字幕烧录...")

    main_mp4 = out_dir / "FINAL_02_reel_9x16_1080x1920.mp4"
    wa_mp4 = out_dir / "WHATSAPP_12s_9x16.mp4"
    check_sheet = out_dir / "video_12frame_check.jpg"

    industry = (brand.get("industry") or "").lower()
    amb_style = "warm_luxury" if industry == "luxury_packaging" else ("gallery" if industry == "art_studio" else "industrial")
    res = render_v3_pro_video(
        work_dir=work_dir,
        scenes=scenes,
        voice_meta=vo_meta,
        voice_scene_map=vo_scene_map,
        out_main_mp4=main_mp4,
        out_wa_mp4=wa_mp4,
        out_sheet_jpg=check_sheet,
        outro_headline=(outro_headline or project.get("title_en") or brand_name).upper()[:28],
        outro_sub=(outro_sub or brand.get("tagline_en") or "DIRECT OEM FACTORY").upper()[:36],
        brand_domain=brand_domain,
        brand_email=brand_email,
        accent_hex=accent_hex,
        logo_white_svg=svgs["white"],
        logo_outro_svg=brand.get("theme", {}).get("logo_vertical_white_svg") or svgs["white"],
        ribbon_colors=brand.get("theme", {}).get("ribbon_colors"),
        ambient_style=amb_style,
        video_style=video_style,
        show_subtitles=show_subtitles,
    )

    if progress_cb:
        progress_cb(94, "正在核验成片黑帧与响度并写入工坊台账...")

    segs_export = []
    cursor = 0.0
    for idx, sc in enumerate(scenes):
        d = _probe_dur(Path(sc["clip_mp4"]))
        segs_export.append({
            "index": idx,
            "clean_mp4": str(sc["clip_mp4"]),
            "start_sec": round(cursor, 3),
            "duration_sec": round(d, 3),
            "step_title": sc["tag"],
            "step_sub": sc["sub"],
            "is_outro": bool(sc.get("hide_header")),
        })
        cursor += d

    report = {
        "mode": "v3_broadcast_pro",
        "voice": voice,
        "gpu_sr_enabled": enable_gpu_sr,
        "main_9x16": _verify_video(main_mp4),
        "whatsapp_12s": _verify_video(wa_mp4),
        "check_sheet": str(check_sheet),
        "audio_main_wav": res["mixed_wav"],
        "segments_9x16": segs_export,
    }
    if progress_cb:
        progress_cb(100, "V3 广播级超分+配音+字幕视频全部完成")
    return report

