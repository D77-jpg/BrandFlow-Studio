# External GPU & CLI Tools Setup

BrandFlow Studio keeps heavy platform-specific binaries out of Git. Install the optional hardware-acceleration tools below to unlock **V3 Broadcast Pro** 4x GPU super-resolution and full crawling capabilities.

## 1. FFmpeg & FFprobe (Required for Video Pipeline)
- **Windows**: `winget install Gyan.FFmpeg`
- **macOS**: `brew install ffmpeg`
- **Linux**: `sudo apt install ffmpeg`

## 2. Real-ESRGAN NCNN Vulkan (Optional, Recommended for 4x GPU Super-Resolution)
1. Download the latest `realesrgan-ncnn-vulkan` release from [xinntao/Real-ESRGAN](https://github.com/xinntao/Real-ESRGAN/releases).
2. Extract `realesrgan-ncnn-vulkan.exe` (or platform binary) and the `models/` folder into:
   ```text
   tools/realesrgan/
   ├── realesrgan-ncnn-vulkan.exe
   └── models/
       ├── realesrgan-x4plus.bin
       └── realesrgan-x4plus.param
   ```
3. **Model Guideline**: BrandFlow Studio uses **`realesrgan-x4plus`** for real-world factory, studio, and packaging footage. Avoid anime models on live-action footage to prevent oil-paint smearing.

## 3. GitHub CLI (`gh`) (Optional, Required for Permanent HTTPS CDN Relay)
- Install from [cli.github.com](https://cli.github.com/) and run `gh auth login`.
- Once signed in, BrandFlow Studio automatically provisions and syncs your public `brandflow-media-cdn` GitHub Pages repository for zero-browser Metricool API scheduling.
