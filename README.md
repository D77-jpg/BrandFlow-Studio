<div align="center">

<a href="https://github.com/D77-jpg/BrandFlow-Studio">
  <img src="docs/images/showcase-overview.jpg" alt="BrandFlow Studio — Local-First Multi-Brand B2B Social Media Production OS" width="100%" />
</a>

<br />

<h1>BrandFlow Studio</h1>

<p>
  <strong>Local-First, Multi-Brand B2B Social Media Production &amp; Autonomous Distribution OS</strong><br />
  面向跨境 B2B 外贸独立站与 OEM / 私标源头工厂的本地优先多品牌社媒内容制片与自动化分发系统<br />
  覆盖 <b>多源标杆采集 · 极简静奢画报与 3×3 情绪板 · IG 三列网格策展与 Highlights 套件 · Web Worker 品牌 LUT 实时局部修图 · AI 六平台撰稿与红线质检 · 19.5:9 真机互动预览 · RTX 4x 超分广播级/静奢极简片 · 永久 HTTPS CDN 直链与零浏览器排期</b>
</p>

<p>
  <a href="https://github.com/D77-jpg/BrandFlow-Studio/stargazers"><img src="https://img.shields.io/github/stars/D77-jpg/BrandFlow-Studio?style=for-the-badge&color=C8102E&labelColor=14171F" alt="GitHub Stars" /></a>
  <a href="CHANGELOG.md"><img src="https://img.shields.io/badge/release-v3.2.0-D97706?style=for-the-badge&labelColor=14171F" alt="Latest Release" /></a>
  <a href="#测试与回归验证"><img src="https://img.shields.io/badge/tests-16%20passing-16A34A?style=for-the-badge&labelColor=14171F" alt="Tests Passing" /></a>
  <a href="#快速开始"><img src="https://img.shields.io/badge/Python-3.11%2B%20%7C%20FastAPI-2563EB?style=for-the-badge&labelColor=14171F" alt="Python FastAPI" /></a>
  <a href="LICENSE"><img src="https://img.shields.io/badge/License-MIT-0F172A?style=for-the-badge&labelColor=14171F" alt="MIT License" /></a>
</p>

<p>
  <a href="#为什么做-brandflow-studio">为什么做</a> ·
  <a href="#核心能力矩阵">核心能力矩阵</a> ·
  <a href="#界面实景预览">界面实景预览</a> ·
  <a href="#系统架构与工程规范">架构与工程规范</a> ·
  <a href="#快速开始">快速开始</a> ·
  <a href="#测试与回归验证">自动化测试</a> ·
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

**BrandFlow Studio** 用一套 **本地优先（Local-First）、零前端打包依赖、并发安全、本机 GPU 加速** 的空间画廊工作台把上述全链路闭环打通：核心素材与业务资料留在本地硬盘，成片经本机 Vulkan GPU 超分与广播级封装，一键生成永久 HTTPS CDN 直链直连自动化排期工具。

---

## 核心能力矩阵

| 模块 | 核心亮点 |
| :--- | :--- |
| **悬浮空间画廊与 IG 主页策展** | 无侧边栏通透空间布局，原生 Popover 品牌切换器（展示各品牌官方 SVG 徽标）与 `Ctrl+K` 全局搜索；首屏集成主推计划 Hero 视频直播卡、可视化周排期条、收藏镜头胶片条、品牌素材扇形卡；支持 **画廊 / IG 主页 / 5 阶段看板 / 月历 / 列表** 五视图，其中 **IG 主页视图** 提供仿真账号头部、Highlights 圆标、3 列 4:5 拖拽排布（可选同步交换发布日期）及「主页视觉健康体检」 |
| **多品牌隔离空间 & Highlights 套件** | 通过 `data/brands/<brand_id>.json` 零代码扩展任意数量 B2B 品牌；独立配置纯 OEM/ODM 幕后视角、默认视觉美学预设、深浅双底矢量 SVG Logo、VI 色板与黑名单红线词；内置 **IG 主页头像与精选动态封面套件生成器**，一键产出风格统一（极简象牙白 / 暖亚麻杂志 / 静奢暗炭黑）的 `1080×1080` 头像 + 6–10 枚圆形 Highlights 封面与 CRC 校验 ZIP |
| **极简画报、情绪板与双轨导出** | 内置三套商业美学预设：**极简画报**（纯图无字 / 居中极简品牌字标 / 底部克制细字）、**纪实工程**、**轻盈公告卡**；支持 **多格情绪板拼图器**（`3×3` / `2×2` / `1+2` / `2×3`，优先筛选纯摄影原图、支持留白/滤镜/居中字标）；开启 **IG 纯净双轨封面** 后，同一期计划自动为 Instagram / Threads 输出无海报干扰纯净封面，同时为 YouTube Shorts / Pinterest 保留醒目标题封面 |
| **4 源自动采集与四级过滤** | 支持 **Shopify `/products.json` 同行标杆直采**、**全网高清搜图**、**YouTube 实拍 B-roll（`yt-dlp`）**、**粘贴链接直采**；四级过滤（查找 -> 品牌排除词 -> 像素/时长/pHash 去重 -> 入库），采集过程中实时预览新入库文件并支持采后一键串联 OEM 去标 |
| **素材库 & 品牌 LUT 实时修图** | 原生 `.part` 原子流式拖拽上传（支持 `200MB+` 实拍视频、断流不留残片）；单张/批量零画笔全自动 OEM 净化；内置 **Web Worker 离线实时局部修图器**（独立线程 1:1 复现后端 Pillow 亮度/对比度/饱和度/色温/锐度公式，内置 **6 档一键品牌调色预设**：原图自然 / 暖象牙静奢 / 杂志黑白 / 画廊自然光 / 柔和胶片 / 暗钢工业，支持撤销笔画、原图对比与自定义画笔光标） |
| **AI 六平台撰稿与 100 分红线检查** | DeepSeek / OpenAI 兼容接口一键生成 IG（含首条评论）、FB、YT Shorts（标题/简介/置顶评论）、Pinterest、Threads（`<=500` 字）、WhatsApp 全套英文 B2B 文案；支持 4 种单平台定向改写、自适应无滚动条文档式输入框与 6 项发布前合规实时评分 |
| **19.5:9 六平台真机互动模拟器** | 一屏自适应 **iPhone 16 Pro (19.5:9)**、**Galaxy S25 Ultra**、**桌面浏览器** 三端；真实交互覆盖 IG Reels / 4:5 轮播 / 主页网格、FB 5-Tab 信息流、YT Shorts 置顶评论抽屉、Pinterest 2:3 详情、Threads 横向胶片条、WhatsApp 12s 状态条，内置安全区叠加开关与浏览器悬浮画中画屏蔽层 |
| **WYSIWYG 画布与双风格视频引擎** | Playwright 液态玻璃所见即所得实时画布渲染（`9:16` / `IG 纯净封面` / `2:3` / `4:5` / `16:9` + 官网 4 卡）；PRO NLE 多轨预览 + **V3 广播级 & 静奢极简片双模式出片**（Vulkan GPU `realesrgan-x4plus` 4x 实拍超分、`edge-tts` 美式/英式神经旁白、支持留空行精准对齐的 `WordBoundary` 零漏词字幕、静奢模式去常驻角标与 38px 轻电影字幕、`Rec.709` 防压糊母带、`-16 LUFS` 立体声混音） |
| **永久 HTTPS CDN 与全自动交付** | 顶部按平台一键复制正文/标题/评论；一键将母带视频、双轨封面、轮播图与 JSON 清单推送至 GitHub Pages CDN（或自有域名）并做同期多计划隔离与外网 `HTTP 200 OK` 校验，零浏览器直调 Metricool API 排期；同步支持 CRC 无损 5 平台 ZIP、离线 HTML 看板、零断链剪映草稿与无头 `auto_pipeline` OpenAPI |

---

## 界面实景预览

### 1. IG 主页视觉策展 · 3 列 4:5 拖拽排布 + Highlights 套件 + 视觉健康体检
<div align="center">
  <img src="docs/images/showcase-ig-planner.jpg" alt="BrandFlow Studio IG 3-Column Feed Grid Planner and Visual Health Check" width="100%" />
</div>

### 2. 极简画报与双轨封面 · 美学预设 + 6 档品牌 LUT + 3×3 情绪板拼图
<div align="center">
  <img src="docs/images/showcase-editorial.jpg" alt="BrandFlow Studio Editorial Minimal Canvas and Dual-Track Cover" width="100%" />
</div>

### 3. 内容创作工坊 · 100 分发布前检查 + iPhone 16 Pro 6 平台真机实播
<div align="center">
  <img src="docs/images/showcase-studio.jpg" alt="BrandFlow Studio Content Composer and iPhone 16 Pro Simulator" width="100%" />
</div>

### 4. 素材库 · 流式拖拽上传 + Web Worker 品牌 LUT 实时修图与批量 OEM 去标
<div align="center">
  <img src="docs/images/showcase-assets.jpg" alt="BrandFlow Studio Digital Asset Vault" width="100%" />
</div>

### 5. 素材采集 · 同行 Shopify / 全网图 / YouTube B-roll 四级过滤流水线
<div align="center">
  <img src="docs/images/showcase-crawler.jpg" alt="BrandFlow Studio Asset Harvester" width="100%" />
</div>

### 6. 内容分发 · 分平台一键复制 + 永久公网 HTTPS CDN 公开直链
<div align="center">
  <img src="docs/images/showcase-publish.jpg" alt="BrandFlow Studio Permanent HTTPS CDN Direct-Link Relay" width="100%" />
</div>

---

## 系统架构与工程规范

```mermaid
flowchart LR
    subgraph WEB["Modular Zero-Build Frontend (web/)"]
        UI["index.html + styles.css + app.js\nworkspace.js (Popover / Dialog / Request Sequencing)\nretouch.js + retouch-worker.js (Off-Thread Pixel Preview)"]
    end

    subgraph CORE["FastAPI Concurrency-Safe Engine (app/)"]
        API["main.py + settings.py\nRLock · Atomic Write · If-Match Revision (412)"]
        CRAWL["crawler_engine.py\nShopify / Web / yt-dlp / URL"]
        PURIFY["photo_retouch.py + image_i2i.py\nZero-Brush OEM Purify & Inpaint"]
        COPY["llm_copy.py\nDeepSeek 6-Platform Copy + VO Script"]
        CANVAS["render_visuals.py\nPlaywright Pixel-Exact Visuals"]
        V3["video_v3_pro.py + video_engine.py\nReal-ESRGAN 4x + edge-tts + ASS"]
        DIST["exporter.py + jianying_builder.py\n5-Platform ZIP + Jianying Draft"]
        CDN["public_relay.py\nIsolated Permanent HTTPS CDN + Verify"]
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

### 关键并发安全与广播级工程标准
- **并发编辑保护与原子落盘**：项目 JSON 读写由 `PROJECT_LOCK` 保护并采用临时文件 `replace` 原子写入；`PUT /api/projects/{id}` 支持 `If-Match` 修订号乐观锁（冲突返回 `HTTP 412`）；后台 AI 撰稿与渲染任务只合并未改动字段，绝不覆盖用户正在输入的新文案，也绝不复活已删除计划。
- **前端请求防串流（Last-Wins Sequencing）**：快速切换品牌、切换内容计划、连点画布尺寸或素材翻页时，通过请求版本号丢弃过期响应，杜绝慢响应回写错乱页面。
- **19.5:9 与 4:5 双安全区角标几何**：视频左上角透明底品牌角标固定锚定 `top: 312px, left: 114px`，同时避开 Instagram Reels / YouTube Shorts 顶栏与 Facebook / Instagram `4:5` Feed `285px` 顶部裁切线；Outro 淡入前 `0.25s` 自动隐藏实现零重影。
- **广播级防压糊母带封装**：实拍超分强制使用 `realesrgan-x4plus` 模型；时间轴按原生 `1.0x` 速度对齐真实语音时长；统一输出 `libx264 -preset slow -crf 18 -maxrate 6000k -bufsize 12000k -g 60 -profile:v high -level 4.1 -pix_fmt yuv420p` + `bt709` 色彩标签 + `+faststart`；立体声音轨采用 `-16 LUFS` 响度标准化（`aac 192k 48kHz`）。
- **本地安全与隐私隔离**：`config.json` 与 `data/` 全目录默认被 `.gitignore` 忽略，确保 API 密钥、私有素材与业务数据绝不误提交到公开仓库；`/api/file` 内置白名单目录沙箱，离线看板 HTML 全量转义防 XSS。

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

## 测试与回归验证

仓库内置全隔离自动化回归测试套件（无需启动本地服务、不接触真实 `data/` 目录）：

```bash
python -m unittest discover -s tests -v
```

- `tests/test_workflow.py`（11 项后端测试）：并发编辑保护与 `HTTP 412` 过期保存拦截、已删计划防复活、流式上传重名防碰撞与断流 `.part` 清理、CDN 撤回失败保记录与同期计划目录隔离、SKU/采集目录联合筛选与直采上限、留空旁白行不串位、仅竖屏打包与空平台校验、v3.2 多格情绪板与黑白 LUT 渲染、IG Highlights 套件与 CRC ZIP、极简画报/公告卡/双轨分流导出、IG 主页拖拽排序与日期同步。
- `tests/test_editor.py`（5 项 Playwright 浏览器测试）：保存中继续输入防丢失、延迟保存不误触发切出计划的导出、延迟 AI 文案不串入新计划、画布预览 Last-Wins 竞态保护、视频镜头移动与静音间隔对齐。

---

## 项目目录结构

```text
BrandFlow_Studio/
├── app/
│   ├── main.py                  # FastAPI 核心路由、If-Match 并发控制与异步任务队列
│   ├── settings.py              # 配置引导、RLock 原子读写、多品牌与镜头持久化
│   ├── vault_index.py           # 资产索引缓存、缩略图生成、视频抽帧时间轴
│   ├── crawler_engine.py        # Shopify / 全网图 / YouTube / 链接直采引擎
│   ├── photo_retouch.py         # 零画笔全自动 OEM 净化、局部无痕擦标、6 档品牌 LUT 调色
│   ├── editorial_studio.py      # 极简画报预设、3×3/2×2 情绪板拼图、IG 头像与 Highlights 套件引擎
│   ├── image_i2i.py             # 品牌焕新预设与整图 AI 重绘
│   ├── llm_copy.py              # 6 平台英文 B2B 文案、单平台润色、逐镜旁白脚本
│   ├── render_visuals.py        # Playwright 双轨封面（9:16/IG纯净/2:3/4:5/16:9）与官网 4 卡渲染
│   ├── video_engine.py          # 极速 3 规格混剪与黑帧/响度自动体检
│   ├── video_v3_pro.py          # V3 广播级出片（Vulkan 4x 超分 + edge-tts + ASS）
│   ├── jianying_builder.py      # 零断链剪映专业版草稿工程生成
│   ├── exporter.py              # CRC 无损 5 平台 ZIP、离线看板与分发指令生成
│   └── public_relay.py          # GitHub Pages 永久 HTTPS CDN 发布、校验与安全下架
├── web/
│   ├── index.html               # 悬浮空间画廊 6 视图控制台与语义弹窗
│   ├── styles.css               # 空间画廊样式、6 平台真机模拟器与响应式布局
│   ├── app.js                   # 主状态管理、乐观锁保存、6 平台真机渲染与交互
│   ├── workspace.js             # Popover 品牌切换、Ctrl+K 搜索、Hero 播放与防串流视图
│   ├── retouch.js               # 局部修图会话控制、撤销栈、原图对比与成图弹窗
│   └── retouch-worker.js        # 独立 Web Worker 像素级调色与局部修补实时预览引擎
├── tests/
│   ├── test_workflow.py         # 后端并发、上传、CDN、筛选、字幕与打包回归测试
│   └── test_editor.py           # Playwright 前端竞态与剪辑时间轴回归测试
├── assets/                      # 默认矢量标识模板与剪映草稿母版
├── docs/images/                 # README 实景界面展示截图
├── tools/README.md              # Real-ESRGAN Vulkan 与 CLI 工具安装指南
├── config.example.json          # 脱敏配置模板（运行时自动生成 gitignored config.json）
├── requirements.txt             # Python 依赖清单
├── start_brandflow.bat / .sh    # 跨平台一键启动脚本
├── CHANGELOG.md                 # 版本演进日志
└── LICENSE                      # MIT 开源协议
```

---

## OpenAPI 自动化接口

BrandFlow Studio 原生面向外部 AI Agent（如 GrokBot / n8n / 自定义定时任务）提供无头 HTTP API（启动后访问 `http://127.0.0.1:8765/docs` 查看 Swagger 文档）：

| 分组 | 方法与路径 | 功能说明 |
| :--- | :--- | :--- |
| **品牌空间** | `GET / POST /api/brands` · `POST /api/brands/{id}/activate` | 多品牌查询、零代码建档与空间切换 |
| **内容计划** | `GET / POST /api/projects` · `PUT / PATCH /api/projects/{id}` | 计划增删改（支持 `If-Match` 乐观锁）、状态流转与链接回写 |
| **素材与采集** | `GET /api/vault` · `POST /api/brands/{id}/upload` · `POST /api/crawler/run` | 资产分页检索、`.part` 原子大文件上传、4 源自动采集 |
| **AI 制片** | `POST /api/projects/{id}/generate_copy` · `/rewrite_field` · `/generate_vo_script` | 六平台文案、定向精修、逐镜旁白生成 |
| **视觉与净化** | `POST /api/projects/{id}/auto_purify` · `/retouch` · `/render_visuals` | 零画笔批量去标、局部修补、高清双轨静图导出 |
| **极简与策展** | `PATCH /api/projects/{id}/aesthetic` · `POST /moodboard` · `POST /api/brands/{id}/grid_reorder` · `/highlights_kit` | 美学与 LUT 切换、3×3/2×2 情绪板拼图、IG 网格拖拽排序、头像与 Highlights 套件 |
| **视频出片** | `POST /api/projects/{id}/build_videos` · `/build_videos_v3` | 极速混剪 / V3 广播级与静奢极简片双风格母带 |
| **无头全流程** | `POST /api/projects/{id}/auto_pipeline` | 一键端到端自动出片并送入待审核闸门 |
| **分发与 CDN** | `POST /api/projects/{id}/export` · `POST/DELETE /api/projects/{id}/public_links` | 打包 5 平台 ZIP 与剪映草稿 / 推送或安全下架永久 HTTPS CDN 直链 |
| **异步任务** | `GET /api/jobs` · `GET /api/jobs/{job_id}` | 轮询全部后台渲染与采集任务进度 |

---

## English Overview

**BrandFlow Studio** is a **local-first, multi-brand B2B social media production and autonomous distribution workbench** built for cross-border OEM / private-label manufacturers and export brands.

### Key Highlights
- **Spatial Multi-Brand Workspace**: Zero-build floating-topbar UI with native Popover brand switching, `Ctrl+K` global search, Bento Hero preview, visual week schedule, and 4 campaign views (Gallery / Kanban / Calendar / Table).
- **Concurrency-Safe Local Storage**: `RLock`-protected atomic JSON persistence with `revision` / `If-Match` optimistic locking (`HTTP 412` on stale writes), `.part` atomic streaming uploads, and last-wins frontend request sequencing.
- **Off-Thread Web Worker Retouching & Zero-Brush OEM Purification**: Real-time off-thread canvas grading & inpainting preview (`retouch-worker.js`) aligned with backend Pillow math, plus 1-click single/batch third-party logo removal.
- **AI Multi-Platform Composer & Authentic 6-Platform Simulator**: DeepSeek/OpenAI-compatible drafting, 100-point compliance check, per-platform quick-copy actions, and interactive iPhone 16 Pro (19.5:9) / Galaxy S25 Ultra / Desktop previews.
- **V3 Broadcast Pro Video Engine**: Local Vulkan GPU 4x super-resolution (`realesrgan-x4plus`), neural voiceover (`edge-tts`), `WordBoundary`-synced zero-drop ASS subtitles with blank-line silence alignment, `top: 312px` 19.5:9 & 4:5 safe-zone overlays, `Rec.709` anti-compression encoding, and `-16 LUFS` audio.
- **Editorial Minimal & IG Feed Curation (v3.2)**: 3 aesthetic presets (`editorial_minimal`, `studio_proof`, `editorial_card`), dual-track IG clean covers vs. YouTube/Pinterest hook covers, 3×3 / 2×2 / 1+2 / 2×3 moodboard collage builder, 6 pixel-matched brand LUT presets across Pillow & Web Worker, drag-and-drop IG 3-column 4:5 grid planner with visual health diagnostics, Quiet Film video style, and 1-click IG Avatar & Highlights Kit ZIP generator.
- **Isolated Permanent HTTPS CDN Relay & Automated Tests**: One-click sync to GitHub Pages CDN (or custom domain) with duplicate-issue isolation and safe withdrawal guards, backed by a 16-test isolated regression suite (`python -m unittest discover -s tests -v`).

---

## License

This project is licensed under the [MIT License](LICENSE).
