# Changelog

All notable changes to **BrandFlow Studio** are documented in this file.

## [3.2.0] — 2026-12-26
### Added
- **Editorial Minimal Visual System & Aesthetic Presets (`app/editorial_studio.py`, `app/render_visuals.py`, `app/main.py`)**: Introduced 3 brand-aware aesthetic presets (`editorial_minimal` for pure photo / centered wordmark / subtle caption quiet-luxury feeds, `studio_proof` for high-impact industrial B2B engineering covers, and `editorial_card` for borderless serif announcement cards), persisted per brand and per episode (`PATCH /api/projects/{id}/aesthetic`).
- **Dual-Track Platform Covers (`app/render_visuals.py`, `app/exporter.py`, `app/public_relay.py`)**: Enabled `dual_track_ig_clean` so one campaign simultaneously exports minimalist text-free covers (`IG_CLEAN_cover_1080x1920.jpg`, `IG_CLEAN_post_4x5_1080x1350.jpg`) for Instagram/Threads and information-hook covers (`FINAL_03_cover_1080x1920.jpg`, `PIN_*`) for YouTube Shorts/Pinterest, automatically wired into ZIP packages, GrokBot prompts, and CDN manifests.
- **Multi-Grid Moodboard Collage Builder (`app/editorial_studio.py`, `web/index.html`, `web/app.js`)**: Added `POST /api/projects/{id}/moodboard` and an interactive modal supporting `3x3`, `2x2`, `1+2`, and `2x3` layouts (`4:5` / `1:1` / `9:16`), customizable grid gap, unified LUT color grading, optional centered brand mark, and smart pure-photography candidate prioritization.
- **6 Pixel-Matched Brand Color Grade LUTs (`app/photo_retouch.py`, `web/retouch-worker.js`, `web/retouch.js`)**: Added `warmth` channel math parity to the off-thread Web Worker (`retouch-worker.js`) alongside 6 1-click LUT chips (`original`, `warm_ivory`, `editorial_bw`, `gallery_daylight`, `soft_film`, `matte_steel`) in both the Canvas preview and Local Retouch modal.
- **IG 3-Column Feed Grid Planner (`web/workspace.js`, `app/main.py`)**: Added an **IG 主页** view mode in Overview featuring realistic brand profile header, Highlights circle preview, drag-and-drop 3-column `4:5` post reordering (`POST /api/brands/{id}/grid_reorder` with optional scheduled-date swap), and a live Visual Health Diagnostics panel checking minimal ratio, consecutive heavy-poster streaks, and B&W cadence.
- **1-Click IG Profile Avatar & Highlights Kit (`app/editorial_studio.py`, `app/main.py`, `web/index.html`, `web/app.js`)**: Added `POST /api/brands/{id}/highlights_kit` and a Brand Kit card that renders unified `1080×1080` brand Avatar + 6–10 circular Highlight covers (`minimal_light`, `warm_linen`, `quiet_dark`) packaged in a CRC-verified ZIP.
- **Quiet Film Video Mode (`app/video_v3_pro.py`, `app/main.py`, `web/index.html`, `web/app.js`)**: Added `video_style: "quiet_film"` and `show_subtitles` toggle to V3 video rendering, suppressing persistent top-left header badges, switching to understated 38px Georgia cinema captions, and rendering a clean centered brand lockup outro.
- **Expanded Regression Suite (`tests/test_workflow.py`)**: Grew automated coverage from 12 to 16 isolated tests covering moodboard rendering & B&W grading, Highlights Kit ZIP CRC verification, dual-track Instagram vs. YouTube export routing, aesthetic patching, and grid reorder persistence.

## [3.1.1] — 2026-12-24
### Improved
- **Official Brand Marks in Switcher (`app/settings.py`, `web/workspace.js`, `web/styles.css`)**: Dynamically extracts each brand's official logo mark from its Brand Kit SVG (`logo_mark_svg`) and renders it inside both the topbar brand trigger and dropdown menu instead of fallback single-letter badges.
- **Clean Photography Gallery Covers (`app/settings.py`, `web/workspace.js`)**: Prioritizes clean, text-free campaign photography (`visual_picks` / `i2i_images`) for Overview gallery cards and weekly schedule thumbnails so exported poster headlines never collide with card badges or get cropped mid-line.
- **Refined Overview Hero Bar (`web/workspace.js`, `web/styles.css`)**: Replaced the heavy boxed Hero overlay with a borderless gradient scrim, top-right pill entry CTA, and floating frosted playback scrubber pill with generous monospace time spacing.
- **Light Liquid-Glass Canvas Stage (`web/index.html`, `web/styles.css`)**: Redesigned Step 2 ("Covers & Visuals") right preview stage to match Step 1's luminous liquid-glass aesthetic, pill aspect tabs, and iOS-style safe-zone toggle switches.
- **Auto-Growing Document Textareas (`web/workspace.js`, `web/app.js`, `web/index.html`, `web/styles.css`)**: Replaced cramped fixed-height multi-line textareas and native resize handles across Studio, Brand Kit, and modals with auto-expanding document fields, a one-click compact toggle for long captions, and distinct left-accent First Comment cards.

## [3.1.0] — 2026-12-24
### Added
- **Concurrency & Persistence Hardening (`app/settings.py`, `app/main.py`)**: Added `PROJECT_LOCK` (`RLock`), atomic temp-file writes, `revision` optimistic locking with `If-Match` (`HTTP 412` on stale updates), field-preserving background task merges, `.part` atomic streaming uploads with UUID collision prevention, and `.initialized` workspace seeding sentinel.
- **Off-Thread Web Worker Retouching (`web/retouch-worker.js`, `web/retouch.js`)**: Real-time canvas grading matching backend Pillow math, fast perimeter-diffusion & summed-area-table repair previews, stroke undo/clear stack, original/preview toggle, custom brush cursor, and completed-photo modal inspection in Task Center.
- **Spatial Gallery Workspace & Request Sequencing (`web/workspace.js`, `web/app.js`, `web/index.html`, `web/styles.css`)**: Floating topnav spatial workspace, native Popover brand switcher, `<dialog>` `Ctrl+K` quick search, Bento Hero preview prioritizing ready-to-review campaigns, per-platform one-click copy buttons in Publish view, live crawl directory preview, and last-wins request sequencing across brand/project/preview transitions.
- **Automated Regression Test Suite (`tests/test_workflow.py`, `tests/test_editor.py`)**: 12 isolated backend and Playwright browser regression tests verifying optimistic concurrency, upload recovery, CDN isolation, product filtering, narration alignment, and race-free editing.

### Fixed
- **Safe Delivery & CDN Isolation (`app/exporter.py`, `app/public_relay.py`)**: Sanitized filesystem folder/ZIP names (`_file_label`), HTML-escaped offline review dashboard, exported `ig_first_comment` / `首条评论.txt`, handled vertical-only exports without 16:9 video and empty active platform lists cleanly, and isolated duplicate-issue CDN paths with safe withdrawal verification.
- **Video & Vault Edge Cases (`app/video_v3_pro.py`, `app/llm_copy.py`, `app/vault_index.py`)**: Preserved silent gaps when narration lines are blank, validated clip existence before rendering, removed the 8-line cap on AI voiceover scripts, and matched `crawled_<SKU>` folders under product filters.
- **UI Polish**: Applied single-line ellipsis truncation to long CDN filenames in Publish cards, centered toast notifications to avoid obscuring the studio safe-zone toggle at 1280px, and prioritized `pending_review` / `producing` campaigns in the Overview Hero card.

## [3.0.0] — 2026-12-24
### Added
- **Permanent HTTPS CDN Direct-Link Relay (`app/public_relay.py`)**: One-click publish of master MP4, covers, carousels, and JSON manifests to GitHub Pages CDN (or custom domain) with live external `HTTP 200 OK` + `video/mp4` verification for zero-browser Metricool API scheduling.
- **Authentic 6-Platform Phone Simulator**: Full iPhone 16 Pro (19.5:9), Galaxy S25 Ultra, and Desktop Web preview for Instagram Reels & 4:5 Carousel & 3x3 Profile Grid, Facebook Feed (iOS 5-Tab bar), YouTube Shorts (Remix + Pinned Comment drawer), Pinterest 2:3 Pin, Threads horizontal peek filmstrip, and WhatsApp 12s live-synced status bar.
- **V3 Broadcast Pro Video Master Enhancements**: Native `1.0x` motion pipeline, `top: 312px` 19.5:9 & 4:5 dual safe-zone transparent corner mark, `WordBoundary` semantic ASS subtitles, `Rec.709` + VBV `6000k` social anti-compression encoding, and `-16 LUFS` sidechain-ducked stereo ambient mix.
- **Open-Source Packaging**: Renamed repository from `IRONHUE_Studio` to `BrandFlow_Studio`, added auto-bootstrapping `config.example.json`, `requirements.txt`, MIT `LICENSE`, cross-platform launchers, and secret/data isolation via `.gitignore`.

## [2.3.0] — 2026-12-22
### Added
- Multi-brand isolated spaces (`data/brands/*.json`), Pure B2B OEM/ODM framing toggle, and dual-background SVG logo management.
- Zero-brush 1-click single & batch OEM image purification (`auto_blank_oem`, `auto_your_brand`, `auto_hd_restore`) and RTX `realesrgan-x4plus` 4x GPU super-resolution.

## [2.0.0] — 2026-12-20
### Added
- Multi-platform Social Composer with DeepSeek AI drafting, single-platform rewrite actions, live compliance radar, Playwright WYSIWYG canvas, and Jianying Pro draft export.

## [1.0.0] — 2026-12-18
### Added
- Initial local-first FastAPI workbench with asset vault indexing, video filmstrip clipping, 5-platform ZIP packager, and offline HTML review dashboard.
