<div align="center">

<a href="https://github.com/D77-jpg/BrandFlow-Studio">
  <img src="docs/images/showcase-overview.jpg" alt="BrandFlow Studio — Local-First Multi-Brand B2B Social Media Production OS" width="100%" />
</a>

<br />

<h1>BrandFlow Studio</h1>

<p>
  <strong>Local-First, Multi-Brand B2B Social Media Production &amp; Autonomous Distribution OS</strong><br />
  面向跨境 B2B 外贸独立站与 OEM / 私标源头工厂的本地优先多品牌社媒内容制片与自动化分发系统<br />
  覆盖 <b>声呐多源采集 · 零画笔 OEM 去标净化 · AI 六平台撰稿与红线质检 · 19.5:9 真机互动预览 · RTX 4x 超分广播级成片 · 永久 HTTPS CDN 直链与 Metricool 零浏览器排期</b>
</p>

<p>
  <a href="https://github.com/D77-jpg/BrandFlow-Studio/stargazers"><img src="https://img.shields.io/github/stars/D77-jpg/BrandFlow-Studio?style=for-the-badge&color=C8102E&labelColor=14171F" alt="GitHub Stars" /></a>
  <a href="CHANGELOG.md"><img src="https://img.shields.io/badge/release-v3.0.0-D97706?style=for-the-badge&labelColor=14171F" alt="Latest Release" /></a>
  <a href="#快速开始"><img src="https://img.shields.io/badge/Python-3.11%2B%20%7C%20FastAPI-2563EB?style=for-the-badge&labelColor=14171F" alt="Python FastAPI" /></a>
  <a href="LICENSE"><img src="https://img.shields.io/badge/License-MIT-16A34A?style=for-the-badge&labelColor=14171F" alt="MIT License" /></a>
</p>

<p>
  <a href="#为什么做-brandflow-studio">为什么做</a> ·
  <a href="#核心能力矩阵">核心能力矩阵</a> ·
  <a href="#界面实景预览">界面实景预览</a> ·
  <a href="#系统架构与广播级工程规范">架构与工程规范</a> ·
  <a href="#快速开始">快速开始</a> ·
  <a href="#openapi-自动化接口">OpenAPI 接口</a> ·
  <a href="#english-overview">English Overview</a>
</p>

</div>

---

## 为什么做 BrandFlow Studio？

绝大多数 B2B 外贸工厂与 OEM/ODM 出口商在做海外社媒（Instagram / Facebook / YouTube Shorts / Pinterest / Threads）时，都会卡死在四个现实痛点里：

1. **工厂不配合拍摄，网图带竞品 Logo，纯 AI 生图又假得买家一眼划走** — 品牌需要的是“基于真实相机实拍、彻底清除竞品商标、保留真实材质与工业细节”的 OEM 资产流水线。
2. **多平台规格与安全区极其割裂** — 同一条 9:16 竖屏成片同时发往 Reels / Shorts / Facebook Feed，若不精准控制安全区与编码码率，极易出现角标被 `Reels` 顶栏或 `4:5` 信息流裁切、字幕被底部 UI 遮挡、或上传后被平台二次压缩变糊。
3. **排期工具对接繁琐** — 传统流程需要反复打包、手传、登录浏览器操作排期平台；而通过 API 自动排期时，Metricool 等工具强制要求媒体为高可用公网 HTTPS 直链。
4. **多业务品牌难以一套系统复用** — 每拓展一条新外贸业务线，从视觉 VI、SVG Logo、违禁红线词、产品线编码到分发渠道都要重新搭一套流程。

**BrandFlow Studio** 用一套 **本地优先（Local-First）、零前端打包依赖、本机 GPU 加速** 的工作台把上述全链路闭环打通：核心素材与业务资料留在本地硬盘，成片经本机 Vulkan GPU 超分与广播级封装，一键生成永久 HTTPS CDN 直链直连自动化排期工具。

---

## 核心能力矩阵

| 模块 | 核心亮点 |
| :--- | :--- |
| **多品牌隔离空间（Brand Kit）** | 通过 `data/brands/<brand_id>.json` 零代码扩展任意数量 B2B 品牌；独立配置纯 OEM/ODM 幕后视角开关、深浅双底矢量 SVG Logo、VI 色板与彩带、黑名单红线词、产品线 SKU 编码、启用平台与本地资产目录 |
| **排期与制片指挥舱** | 5 阶段状态流转看板（草稿 -> 生产中 -> 待审核 -> 已批准 -> 已发布，内置文案/画布/音视/成包四段就绪灯）、自动对焦排期月历、全量列表与 Active Slate 当前工作项快捷直达 |
| **声呐雷达与 4 源自动采集** | 实时声呐遥测面板驱动 **Shopify `/products.json` 标杆站直采**、**关键词全网高清图**、**YouTube 实拍 B-roll（`yt-dlp`）**、**粘贴链接直采**；四级过滤（探测 -> 品牌黑名单 -> 分辨率/时长/pHash 去重 -> 入库），支持采后自动串联 OEM 去标 |
| **资产库与零画笔 OEM 净化** | 原生二进制流式拖拽上传（支持 `200MB+` 实拍视频）；支持单张与底部浮动栏批量 **一键无标实拍净化 / `YOUR LOGO` 客户定制位示意 / 模糊图单反级超清复刻**；内置视频抽帧时间轴截取器与跨期复用零商标镜头库 |
| **AI 六平台撰稿与 100 分红线质检** | 接入 DeepSeek / OpenAI 兼容接口一键生成 IG（含 First Comment）、FB、YT Shorts（标题/简介/置顶首评）、Pinterest、Threads（`<=500` 字）、WhatsApp 全套英文 B2B 文案；支持 4 种单平台定向润色与 6 项发前红线实时评分 |
| **19.5:9 六平台真机互动模拟器** | 一屏自适应 **iPhone 16 Pro (19.5:9)**、**Galaxy S25 Ultra**、**Desktop Web** 三端；真实交互覆盖 IG Reels / 4:5 轮播 / 3x3 主页网格、FB 5-Tab 信息流、YT Shorts 置顶评论抽屉、Pinterest 2:3 详情、Threads 横向半露胶片条、WhatsApp 12s 同步状态条；内置屏蔽浏览器悬浮画中画点击层 |
| **WYSIWYG 画布与 V3 广播级视频引擎** | Playwright 所见即所得实时画布渲染（`9:16` / `2:3` / `4:5` / `16:9` + 官网 4 卡）；PRO NLE 多轨预览 + **V3 广播级出片**（Vulkan GPU `realesrgan-x4plus` 4x 实拍超分、`edge-tts` 美式/英式神经旁白、`WordBoundary` 零漏词 ASS 字幕、`Rec.709` 防压糊母带、`-16 LUFS` 立体声混音、12 帧全景抽检表） |
| **永久 HTTPS CDN 与全自动交付** | 一键将母带视频、封面、轮播图与 JSON 清单推送至 GitHub Pages CDN（或自有域名）并自动实测外网 `HTTP 200 OK` + `video/mp4` 响应头，零浏览器直调 Metricool API 排期；同步支持 CRC 无损 5 平台 ZIP、离线 HTML 看板、零断链剪映草稿与无头 `auto_pipeline` OpenAPI |

---

## 界面实景预览

### 1. 内容创作工坊 · 100 分红线质检 + iPhone 16 Pro 6 平台真机预览
<div align="center">
  <img src="docs/images/showcase-studio.jpg" alt="BrandFlow Studio Content Composer and iPhone 16 Pro Simulator" width="100%" />
</div>

### 2. 实时素材声呐雷达 · 标杆独立站 / 全网图 / YouTube B-roll 自动采集
<div align="center">
  <img src="docs/images/showcase-crawler.jpg" alt="BrandFlow Studio Live Asset Sonar Radar and Crawler" width="100%" />
</div>

### 3. 永久公网 HTTPS CDN 直链与 AI 自动化分发中心
<div align="center">
  <img src="docs/images/showcase-publish.jpg" alt="BrandFlow Studio Permanent HTTPS CDN Direct-Link Relay" width="100%" />
</div>

---

## 系统架构与广播级工程规范

```mermaid
flowchart LR
    subgraph WEB["Zero-Build Web Console (web/)"]
        UI["index.html + styles.css + app.js\n6 Views · 6-Platform Phone Simulator · Sonar Radar"]
    end

    subgraph CORE["FastAPI Local Engine (app/)"]
        API["main.py\nREST / OpenAPI + Async Job Center"]
        CRAWL["crawler_engine.py\nShopify / Web / yt-dlp / URL"]
        PURIFY["photo_retouch.py + image_i2i.py\nZero-Brush OEM Purify & Inpaint"]
        COPY["llm_copy.py\nDeepSeek 6-Platform Copy + VO Script"]
        CANVAS["render_visuals.py\nPlaywright Pixel-Exact Visuals"]
        V3["video_v3_pro.py + video_engine.py\nReal-ESRGAN 4x + edge-tts + ASS"]
        DIST["exporter.py + jianying_builder.py\n5-Platform ZIP + Jianying Draft"]
        CDN["public_relay.py\nPermanent HTTPS CDN + 200 OK Verify"]
    end

    subgraph RUNTIME["Local Compute & Distribution"]
        GPU["NVIDIA Vulkan GPU\nrealesrgan-x4plus"]
        FF["FFmpeg / ffprobe\nRec.709 · -16 LUFS"]
        FS["Local Brand Vault\ndata/ (gitignored)"]
        GHP["GitHub Pages / Custom CDN\nMetricool API Zero-Browser Feed"]
    end

    UI <--> API
    API --> CRAWL & PURIFY & COPY & CANVAS & V3 & DIST & CDN
    CRAWL & PURIFY & DIST --> FS
    V3 --> GPU & FF
    CDN --> GHP
```

### 关键广播级制片硬标准
- **19.5:9 与 4:5 双安全区角标几何**：视频左上角透明底品牌角标固定锚定 `top: 312px, left: 114px`，同时避开 Instagram Reels / YouTube Shorts 顶部状态栏与 Facebook / Instagram `4:5` Feed 预览的 `285px` 顶部裁切线；在 Outro 淡入前 `0.25s` 自动隐藏实现零重影。
- **杜绝动漫模型与帧混合鬼影**：实拍素材 GPU 超分严格限定 `realesrgan-x4plus` 模型；时间轴按真实语音时长推进并保持原生 `1.0x` 播放速率（杜绝 `minterpolate=mi_mode=blend` 造成的重影拖尾）。
- **防社媒二次低码率压缩母带参数**：统一输出 `libx264 -preset slow -crf 18 -maxrate 6000k -bufsize 12000k -g 60 -profile:v high -level 4.1 -pix_fmt yuv420p` + `bt709` 色彩标签 + `+faststart`；立体声音轨采用 `-16 LUFS` 响度标准化（`aac 192k 48kHz`）。
- **语义防漏词 ASS 字幕**：严格基于 `edge-tts` `WordBoundary` 时间戳构建单行安全区字幕（`MarginV: 485-515`），自动跳过 Outro 尾句，确保 0 漏词、0 串帧。
- **本地安全与隐私隔离**：`config.json` 与 `data/` 全目录默认被 `.gitignore` 忽略，保证 API 密钥、私有客户素材与品牌商业资料绝不意外提交到远端仓库；`/api/file` 内置白名单目录沙箱校验防止越权访问。

---

## 快速开始

### 环境前置要求
- **Python 3.11+**
- **FFmpeg / FFprobe**（已加入系统 `PATH`）
- **可选 GPU 超分加速**：支持 Vulkan 的独立显卡 + `realesrgan-ncnn-vulkan`（安装方式见 [tools/README.md](tools/README.md)）
- **可选永久 HTTPS CDN 直链**：安装并登录 [GitHub CLI (`gh`)](https://cli.github.com/)

### 1. 克隆仓库并安装依赖
```bash
git clone https://github.com/D77-jpg/BrandFlow-Studio.git
cd BrandFlow-Studio

pip install -r requirements.txt
playwright install chromium
```

### 2. 初始化配置文件
```bash
cp config.example.json config.json
```
编辑 `config.json`（或在启动后打开页面右上角 **设置** 面板）填入你的 DeepSeek / OpenAI 兼容文本 API Key 与图像编辑 API Key。首次启动时即使不手动复制，系统也会自动基于 `config.example.json` 初始化本地工作区配置。

### 3. 启动工作台
- **Windows**：直接双击运行 `start_brandflow.bat`
- **macOS / Linux / 终端**：
  ```bash
  python -m uvicorn app.main:app --host 127.0.0.1 --port 8765
  ```
启动后浏览器访问：`http://127.0.0.1:8765`

---

## 项目目录结构

```text
BrandFlow_Studio/
├── app/
│   ├── main.py                  # FastAPI 核心路由与后台异步任务队列
│   ├── settings.py              # 配置自动引导、多品牌空间、项目与镜头持久化
│   ├── vault_index.py           # 资产库索引缓存、缩略图生成、视频抽帧时间轴
│   ├── crawler_engine.py        # Shopify / 全网图 / YouTube / 链接直采引擎
│   ├── photo_retouch.py         # 零画笔全自动 OEM 净化、局部无痕擦标、纪实超清
│   ├── image_i2i.py             # 品牌焕新预设与整图 AI 重绘
│   ├── llm_copy.py              # 6 平台英文 B2B 撰稿、单平台润色、逐镜旁白脚本
│   ├── render_visuals.py        # Playwright 9:16 / 2:3 / 4:5 / 16:9 与官网 4 卡渲染
│   ├── video_engine.py          # 极速 3 规格混剪与黑帧/响度自动体检
│   ├── video_v3_pro.py          # V3 广播级出片（Vulkan 4x 超分 + edge-tts + ASS）
│   ├── jianying_builder.py      # 零断链剪映专业版草稿工程生成
│   ├── exporter.py              # CRC 无损 5 平台 ZIP、离线看板与分发指令生成
│   └── public_relay.py          # GitHub Pages 永久 HTTPS CDN 发布、校验与下架
├── web/                         # 零构建前端控制台（HTML / CSS / Vanilla JS）
├── assets/                      # 默认矢量标识模板与剪映草稿母版
├── docs/images/                 # README 展示截图
├── tools/README.md              # Real-ESRGAN Vulkan 与 CLI 工具安装指南
├── config.example.json          # 脱敏配置模板（运行时自动生成 gitignored config.json）
├── requirements.txt             # Python 依赖清单
├── start_brandflow.bat / .sh    # 跨平台一键启动脚本
├── CHANGELOG.md                 # 版本演进日志
└── LICENSE                      # MIT 开源协议
```

---

## OpenAPI 自动化接口

BrandFlow Studio 原生面向外部 AI Agent（如 GrokBot / n8n / 自定义定时任务）提供无头 HTTP API（启动后可访问 `http://127.0.0.1:8765/docs` 查看交互式 Swagger 文档）：

| 分组 | 方法与路径 | 功能说明 |
| :--- | :--- | :--- |
| **品牌空间** | `GET / POST /api/brands` · `POST /api/brands/{id}/activate` | 多品牌查询、零代码建档与空间切换 |
| **内容计划** | `GET / POST /api/projects` · `PUT / PATCH /api/projects/{id}` | 计划增删改、状态流转与线上链接回写 |
| **素材与采集** | `GET /api/vault` · `POST /api/brands/{id}/upload` · `POST /api/crawler/run` | 资产分页检索、大文件流式上传、4 源自动采集 |
| **AI 制片** | `POST /api/projects/{id}/generate_copy` · `/rewrite_field` · `/generate_vo_script` | 六平台文案、定向精修、逐镜旁白生成 |
| **视觉与净化** | `POST /api/projects/{id}/auto_purify` · `/retouch` · `/render_visuals` | 零画笔批量去标、局部修补、高清静图导出 |
| **视频出片** | `POST /api/projects/{id}/build_videos` · `/build_videos_v3` | 极速混剪 / V3 广播级超分配音字幕母带 |
| **无头全流程** | `POST /api/projects/{id}/auto_pipeline` | 一键端到端自动出片并送入待审核闸门 |
| **分发与 CDN** | `POST /api/projects/{id}/export` · `POST/DELETE /api/projects/{id}/public_links` | 打包 5 平台 ZIP 与剪映草稿 / 推送或下架永久 HTTPS CDN 直链 |
| **异步任务** | `GET /api/jobs` · `GET /api/jobs/{job_id}` | 轮询全部后台渲染与采集任务进度 |

---

## English Overview

**BrandFlow Studio** is a **local-first, multi-brand B2B social media production and autonomous distribution workbench** built for cross-border OEM / private-label manufacturers and export brands.

### Key Highlights
- **Multi-Brand Isolation**: Manage unlimited B2B/OEM brands via isolated JSON Brand Kits (`data/brands/*.json`) with custom SVGs, color systems, forbidden-word rules, product-line taxonomies, and independent local vaults.
- **Automated Multi-Source Asset Harvesting**: Live sonar radar crawler supporting Shopify `/products.json`, HD web search, YouTube B-roll (`yt-dlp`), and direct URL capture with blacklist, resolution/duration, and pHash deduplication gates.
- **Zero-Brush OEM Photo Purification**: Single or batch automated removal of third-party logos while preserving authentic camera texture and markings, plus optional `YOUR LOGO` private-label placement demos.
- **AI Multi-Platform Composer & Authentic 6-Platform Simulator**: DeepSeek/OpenAI-compatible drafting with a live 100-point compliance radar and interactive iPhone 16 Pro (19.5:9) / Galaxy S25 Ultra / Desktop previews for Instagram Reels & Carousels, Facebook, YouTube Shorts, Pinterest, Threads, and WhatsApp.
- **V3 Broadcast Pro Video Engine**: Local Vulkan GPU 4x super-resolution (`realesrgan-x4plus`), neural voiceover (`edge-tts`), `WordBoundary`-synced zero-drop ASS subtitles, `top: 312px` 19.5:9 & 4:5 dual safe-zone overlays, `Rec.709` anti-compression encoding, and `-16 LUFS` sidechain-ducked audio.
- **Permanent HTTPS CDN Direct-Link Relay**: One-click sync of rendered videos, covers, carousels, and structured JSON manifests to GitHub Pages CDN (or a custom domain) with live external `HTTP 200 OK` checks for zero-browser Metricool API scheduling.

---

## License

This project is licensed under the [MIT License](LICENSE).
