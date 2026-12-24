let META = null;
let ACTIVE_BRAND = null;
let PROJECTS = [];
let CURRENT_PROJECT = null;
let VERIFIED_CLIPS = [];
let VAULT_PAGE = 1;
let ACTIVE_PREVIEW_SLOT = 'cover_9x16';
let PREVIEW_TIMER = null;
let ACTIVE_VIDEO_STRIP = null;
let ACTIVE_I2I_SRC = null;
let FULL_CONFIG = null;

// V2.0 Product UI state
let OVERVIEW_MODE = 'kanban';
let CAL_YEAR = 2027;
let CAL_MONTH = 0; // 0-indexed (0 = Jan)
let ACTIVE_COMPOSER_PLAT = 'instagram';
let COMPOSER_MODE = 'single';
let IS_DIRTY = false;
let PREVIEW_DEVICE = 'iphone';     // iphone | android | desktop
let PREVIEW_MEDIA_MODE = 'video';  // video | image | grid
let PREVIEW_MUTED = true;
let PREVIEW_EXPANDED = false;
let PREVIEW_YT_DRAWER = false;
let PREVIEW_IG_COMMENTS = false;
let PREVIEW_LIKED = false;
let PREVIEW_FOLLOWING = false;
let PREVIEW_PIN_SAVED = false;
let PREVIEW_PIN_LIKED = false;
let PREVIEW_SUBSCRIBED = false;
let PREVIEW_IG_SAVED = false;
let PREVIEW_TH_REPOSTED = false;
let PREVIEW_SLIDE_IDX = 0;

// V2.2 Crawler + Zero-Brush Auto-Purify + Batch Selection state
let CRAWL_MODE = 'shopify';
let CRAWL_META = null;
let LAST_CRAWL_ITEMS = [];
let SELECTED_VAULT_PATHS = new Set();
let ACTIVE_AUTO_GOAL = 'auto_blank_oem';

const PLATFORM_DEFS = [
  {
    id: 'instagram', name: 'Instagram', sub: 'Reels / Carousel',
    color: '#E1306C', max: 2200, fold: 125,
    hint: '前 125 字决定买家是否点击「展开」· 支持同步填写首条评论（First Comment）',
    bodyKey: 'ig_caption', bodyLabel: 'Instagram 发布文案',
    extraKey: 'ig_first_comment', extraLabel: 'Instagram 首条评论（发布时贴入 First comment）',
    icon: `<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2"><rect x="2" y="2" width="20" height="20" rx="5"/><path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z"/><line x1="17.5" y1="6.5" x2="17.51" y2="6.5"/></svg>`
  },
  {
    id: 'facebook', name: 'Facebook', sub: 'Reels / Album',
    color: '#1877F2', max: 2000, fold: 160,
    hint: '适合完整 B2B 采购场景描述 + 直接可点击的 UTM 官网询盘链接',
    bodyKey: 'fb_caption', bodyLabel: 'Facebook 发布文案（建议含 UTM 官网链接）',
    icon: `<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2"><path d="M18 2h-3a5 5 0 0 0-5 5v3H7v4h3v8h4v-8h3l1-4h-4V7a1 1 0 0 1 1-1h3z"/></svg>`
  },
  {
    id: 'youtube', name: 'YouTube Shorts', sub: 'Shorts + 首评',
    color: '#FF0000', max: 5000, titleMax: 100,
    hint: '标题前 50 字前置欧美买家搜索关键词 · 善用置顶首评引导询盘',
    titleKey: 'yt_title', titleLabel: 'YouTube Shorts 标题（前 50 字核心搜索词）',
    bodyKey: 'yt_desc', bodyLabel: 'YouTube Shorts 视频简介（含 UTM 链接）',
    extraKey: 'yt_pinned', extraLabel: '首评置顶文案（引导买家留言 SKU 与公差要求）',
    icon: `<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2"><path d="M22.54 6.42a2.78 2.78 0 0 0-1.94-2C18.88 4 12 4 12 4s-6.88 0-8.6.46a2.78 2.78 0 0 0-1.94 2A29 29 0 0 0 1 11.75a29 29 0 0 0 .46 5.33A2.78 2.78 0 0 0 3.4 19c1.72.46 8.6.46 8.6.46s6.88 0 8.6-.46a2.78 2.78 0 0 0 1.94-2 29 29 0 0 0 .46-5.25 29 29 0 0 0-.46-5.33z"/><polygon points="9.75 15.02 15.5 11.75 9.75 8.48 9.75 15.02"/></svg>`
  },
  {
    id: 'pinterest', name: 'Pinterest', sub: '2:3 高搜图钉',
    color: '#E60023', max: 500, titleMax: 100,
    hint: '长尾图文搜索流量入口 · 标题与描述堆叠采购词 + 自动绑定 UTM 官网直链',
    titleKey: 'pin_title', titleLabel: 'Pinterest 图钉标题（高搜索意图）',
    bodyKey: 'pin_desc', bodyLabel: 'Pinterest 图钉描述（建议 300–480 字符）',
    icon: `<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"/><path d="M8 20l4-9"/><path d="M10.7 14c.437 1.263 1.43 2 2.55 2c2.071 0 3.75-1.554 3.75-4a5 5 0 1 0-9.7 1.7"/></svg>`
  },
  {
    id: 'threads', name: 'Threads', sub: '短平快观点',
    color: '#111827', max: 500,
    hint: '严格 500 字符以内 · 直给一条硬核工厂干货观点，不要发长文',
    bodyKey: 'th_caption', bodyLabel: 'Threads 短文案（上限 500 字符）',
    icon: `<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="4"/><path d="M16 8v5a3 3 0 0 0 6 0v-1a10 10 0 1 0-3.92 7.94"/></svg>`
  },
  {
    id: 'whatsapp', name: 'WhatsApp', sub: '12秒动态/私域',
    color: '#25D366', max: 200,
    hint: '发给老客户/潜在买家的极简 1–2 句话动态配文，结尾附官网域名',
    bodyKey: 'wa_caption', bodyLabel: 'WhatsApp 动态配文（200 字符以内）',
    icon: `<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z"/></svg>`
  },
];

function toast(msg) {
  const el = document.getElementById('toast');
  el.textContent = msg;
  el.classList.add('show');
  setTimeout(() => el.classList.remove('show'), 3200);
}

function markDirty(dirty = true) {
  IS_DIRTY = dirty;
  const ind = document.getElementById('saveIndicator');
  const txt = document.getElementById('saveStatusText');
  if (!ind || !txt) return;
  ind.classList.toggle('dirty', dirty);
  txt.textContent = dirty ? '有未保存修改' : '已同步';
}

async function api(url, opts = {}) {
  const headers = opts.rawBody ? (opts.headers || {}) : { 'Content-Type': 'application/json', ...(opts.headers || {}) };
  const res = await fetch(url, { ...opts, headers });
  if (!res.ok) {
    let errText = await res.text();
    try { errText = JSON.parse(errText).detail || errText; } catch (_) {}
    throw new Error(errText || `HTTP ${res.status}`);
  }
  return res.json();
}

function fileUrl(p) { return p ? `/api/file?path=${encodeURIComponent(p)}&t=${Date.now()}` : ''; }
function thumbUrl(p) { return p ? `/api/vault/thumb?path=${encodeURIComponent(p)}` : ''; }
function setVal(id, v) { const el = document.getElementById(id); if (el) el.value = v ?? ''; }
function getVal(id) { const el = document.getElementById(id); return el ? el.value : ''; }
function escapeHtml(s) { return String(s || '').replace(/[&<>"']/g, m => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[m])); }
function escapeAttr(s) { return String(s || '').replace(/\\/g, '\\\\').replace(/'/g, "\\'").replace(/"/g, '&quot;').replace(/\n/g, '\\n'); }

// ==================== BOOTSTRAP & BRAND THEME ====================
async function init(brandId = null) {
  META = await api(brandId ? `/api/meta?brand_id=${encodeURIComponent(brandId)}` : '/api/meta');
  ACTIVE_BRAND = META.brand;
  applyBrandTheme(ACTIVE_BRAND);

  document.getElementById('brandSelect').innerHTML = META.brands.map(
    b => `<option value="${b.id}" ${b.id === ACTIVE_BRAND.id ? 'selected' : ''}>${escapeHtml(b.name)}</option>`
  ).join('');
  document.getElementById('topVaultChip').textContent =
    `资产 ${META.vault_stats.total} · 干净镜头 ${META.verified_clips_count}`;

  const skuOpts = (ACTIVE_BRAND.product_lines || []).map(
    p => `<option value="${p.code}">${p.code} · ${p.cn} (${p.name})</option>`
  ).join('');
  document.getElementById('p_sku_code').innerHTML = skuOpts;
  document.getElementById('nc_sku').innerHTML = skuOpts;
  document.getElementById('v_sku').innerHTML = `<option value="ALL">全部产品线</option>` + skuOpts;
  const crSkuEl = document.getElementById('cr_sku');
  if (crSkuEl) crSkuEl.innerHTML = skuOpts;

  const tplOpts = META.templates.map(t => `<option value="${t.id}">${t.name}</option>`).join('');
  document.getElementById('p_template_id').innerHTML = tplOpts;
  document.getElementById('nc_tpl').innerHTML = tplOpts;

  document.getElementById('stStatusSelect').innerHTML = META.statuses.map(
    s => `<option value="${s.id}">${s.label}</option>`
  ).join('');

  document.getElementById('i2iPresetSel').innerHTML = META.i2i_presets.map(
    p => `<option value="${p.id}">${p.name}</option>`
  ).join('');

  bindBrandKitForm();
  bindIntegrationsForm();
  await loadVerifiedClips();
  await refreshProjects(true);
  await loadVault(1);
  await loadCrawlerMeta();
  pollTaskCounter();
}

function _hexToRgbCsv(hex) {
  const m = String(hex || '').trim().replace(/^#/, '');
  if (m.length === 3) {
    return `${parseInt(m[0] + m[0], 16)}, ${parseInt(m[1] + m[1], 16)}, ${parseInt(m[2] + m[2], 16)}`;
  }
  if (m.length === 6) {
    return `${parseInt(m.slice(0, 2), 16)}, ${parseInt(m.slice(2, 4), 16)}, ${parseInt(m.slice(4, 6), 16)}`;
  }
  return '200, 16, 46';
}

function applyBrandTheme(brand) {
  const th = brand.theme || {};
  const accent = th.accent_color || '#C8102E';
  const dark = th.primary_dark || '#0F1219';
  document.documentElement.style.setProperty('--accent', accent);
  document.documentElement.style.setProperty('--accent-rgb', _hexToRgbCsv(accent));
  document.documentElement.style.setProperty('--accent-hover', accent);
  document.documentElement.style.setProperty('--dark', dark);
  document.getElementById('brandDot').style.background = accent;
  const cols = (th.ribbon_colors && th.ribbon_colors.length) ? th.ribbon_colors : [accent, dark];
  document.getElementById('topRibbon').innerHTML = cols.map(c => `<div style="background:${escapeAttr(c)}"></div>`).join('');
  document.getElementById('ovBrandTitle').textContent = `${brand.name} · 社媒内容排期与制片指挥舱`;
  document.getElementById('ovBrandSub').textContent = brand.tagline || brand.positioning || '';
}

async function switchBrand(bid) {
  await api(`/api/brands/${encodeURIComponent(bid)}/activate`, { method: 'POST' });
  CURRENT_PROJECT = null;
  await init(bid);
  toast(`已切换品牌空间：${ACTIVE_BRAND.name}`);
}

// ==================== NAVIGATION ====================
function switchView(viewId) {
  document.querySelectorAll('.nav-item').forEach(el => el.classList.toggle('active', el.dataset.view === viewId));
  document.querySelectorAll('.view').forEach(el => el.classList.toggle('active', el.id === `view-${viewId}`));
  if (viewId === 'studio') {
    renderComposerUI();
    refreshLiveCanvas();
    renderStudioPools();
    renderQCWall();
    updateStepperProgress();
    requestAnimationFrame(fitDeviceToViewport);
    setTimeout(fitDeviceToViewport, 80);
  }
  if (viewId === 'publish') { renderExportSummary(); refreshRelayStatusUI(); }
  if (viewId === 'assets') { renderVerifiedClipsUI(); updateBatchBar(); }
  else { document.getElementById('vaultBatchBar')?.classList.remove('show'); }
  if (viewId === 'crawler') { loadCrawlerMeta(); updateCrawlerTargetLabel(); }
}

function switchStudioTab(sub) {
  document.querySelectorAll('#view-studio .step-pill').forEach(el => el.classList.toggle('active', el.dataset.sub === sub));
  document.querySelectorAll('#view-studio .subpane').forEach(el => el.classList.toggle('active', el.id === `sub-${sub}`));
  if (sub === 'copy') { renderComposerUI(); requestAnimationFrame(fitDeviceToViewport); }
  if (sub === 'canvas') refreshLiveCanvas();
  if (sub === 'video') { renderTimeline(); renderVerifiedClipsUI(); }
  if (sub === 'qc') renderQCWall();
  updateStepperProgress();
}

function switchAssetTab(asub) {
  document.querySelectorAll('#view-assets .subtab').forEach(el => el.classList.toggle('active', el.dataset.asub === asub));
  document.getElementById('asub-raw').style.display = asub === 'raw' ? 'block' : 'none';
  document.getElementById('asub-clips').style.display = asub === 'clips' ? 'block' : 'none';
  if (asub === 'clips') renderVerifiedClipsUI();
}

function switchOverviewMode(mode) {
  OVERVIEW_MODE = mode;
  document.querySelectorAll('#view-overview .seg-btn').forEach(b => b.classList.toggle('active', b.dataset.ov === mode));
  document.getElementById('ovModeKanban').style.display = mode === 'kanban' ? 'block' : 'none';
  document.getElementById('ovModeCalendar').style.display = mode === 'calendar' ? 'block' : 'none';
  document.getElementById('ovModeTable').style.display = mode === 'table' ? 'block' : 'none';
  if (mode === 'calendar') renderCalendar();
}

// ==================== OVERVIEW: KANBAN / CALENDAR / TABLE ====================
async function refreshProjects(selectFirst = false) {
  const res = await api(`/api/projects?brand_id=${encodeURIComponent(ACTIVE_BRAND.id)}`);
  PROJECTS = (res.projects || []).sort((a, b) => (a.issue_no || 0) - (b.issue_no || 0));
  document.getElementById('navCampCount').textContent = PROJECTS.length;
  const reviewCnt = PROJECTS.filter(p => ['pending_review', 'approved'].includes(p.status)).length;
  const exportedCnt = PROJECTS.filter(p => p.has_export).length;
  document.getElementById('kpiTotal').textContent = PROJECTS.length;
  document.getElementById('kpiReview').textContent = reviewCnt;
  document.getElementById('kpiClips').textContent = VERIFIED_CLIPS.length;
  document.getElementById('kpiAssets').textContent = META.vault_stats.total;
  document.getElementById('kpiAssetsSub').textContent = `图 ${META.vault_stats.images} · 视频 ${META.vault_stats.videos}`;
  const kpiRevSub = document.getElementById('kpiReviewSub');
  if (kpiRevSub) kpiRevSub.textContent = exportedCnt > 0 ? `已打包成片 ${exportedCnt} 期 · 待发队列就绪` : '广播级成片就绪';
  const setBar = (id, pct) => { const el = document.getElementById(id); if (el) el.style.width = `${Math.max(8, Math.min(100, pct))}%`; };
  setBar('kpiBarTotal', PROJECTS.length ? 100 : 12);
  setBar('kpiBarReview', PROJECTS.length ? Math.round((reviewCnt / PROJECTS.length) * 100) : 0);
  setBar('kpiBarClips', Math.min(100, Math.round((VERIFIED_CLIPS.length / 12) * 100)));
  setBar('kpiBarAssets', Math.min(100, Math.round((META.vault_stats.total / 250) * 100)));

  const mcStrip = document.getElementById('missionChannelStrip');
  if (mcStrip && ACTIVE_BRAND) {
    const platNames = { instagram: 'Instagram', facebook: 'Facebook', youtube: 'YouTube Shorts', pinterest: 'Pinterest', threads: 'Threads', whatsapp: 'WhatsApp', linkedin: 'LinkedIn' };
    const activePlats = (ACTIVE_BRAND.active_platforms && ACTIVE_BRAND.active_platforms.length)
      ? ACTIVE_BRAND.active_platforms
      : ['instagram', 'facebook', 'youtube', 'pinterest', 'threads'];
    const handle = ACTIVE_BRAND.social_handle ? `@${ACTIVE_BRAND.social_handle}` : (ACTIVE_BRAND.website || '').replace(/^https?:\/\//, '');
    const modeTag = ACTIVE_BRAND.oem_only ? 'PURE B2B OEM' : (ACTIVE_BRAND.business_model || 'B2B STUDIO');
    mcStrip.innerHTML = `
      <div class="mc-left">
        <span class="mc-badge">${escapeHtml(modeTag)}</span>
        <strong style="font-size:12.5px;color:#fff">${escapeHtml(ACTIVE_BRAND.name)}</strong>
        <span style="font-size:11.5px;color:#94a3b8">${escapeHtml(handle)}</span>
        <div class="mc-channels">
          ${activePlats.map(pid => `<span class="mc-ch-pill"><i></i>${escapeHtml(platNames[pid] || pid)}</span>`).join('')}
        </div>
      </div>
      <div class="mc-actions">
        <span>V3 Broadcast Pro · 19.5:9 Safe-Zone</span>
        <button class="btn btn-xs" style="background:rgba(255,255,255,0.12);color:#fff" onclick="switchView('crawler')">打开声呐雷达</button>
      </div>
    `;
  }

  // Auto-focus calendar on the month of this brand's scheduled campaigns
  const dated = PROJECTS.map(p => p.scheduled_date).filter(d => /^\d{4}-\d{2}-\d{2}/.test(d || '')).sort();
  if (dated.length) {
    const [yy, mm] = dated[0].split('-').map(Number);
    CAL_YEAR = yy;
    CAL_MONTH = mm - 1;
  }

  renderKanban();
  renderCalendar();
  renderTable();

  if (selectFirst && PROJECTS.length > 0 && !CURRENT_PROJECT) {
    // Prefer active producing/draft campaign (e.g. Post 4) or newest
    const pick = PROJECTS.find(p => p.status === 'producing') || PROJECTS.find(p => p.status === 'draft') || PROJECTS[0];
    await openProject(pick.id, false);
  }
}

function renderKanban() {
  const cols = META.statuses || [];
  const colColors = { draft: '#94a3b8', producing: '#2563eb', pending_review: '#f59e0b', approved: '#16a34a', published: 'var(--accent)' };
  document.getElementById('kanbanBoard').innerHTML = cols.map(st => {
    const items = PROJECTS.filter(p => (p.status || 'draft') === st.id);
    const cards = items.map(p => {
      const hasCopy = !!(p.title_cn);
      const hasVisual = !!(p.cover_thumb || (p.i2i_count || 0) > 0);
      const hasVideo = (p.clips_count || 0) > 0 || p.has_export;
      const hasPkg = !!p.has_export;
      return `
      <div class="kb-card" onclick="openProject('${p.id}', true)">
        <div class="kb-thumb">
          ${p.cover_thumb ? `<img src="${thumbUrl(p.cover_thumb)}" loading="lazy" />` : `<div style="height:100%;display:flex;align-items:center;justify-content:center;color:#64748b;font-size:11.5px;font-weight:700">${escapeHtml(p.sku_code)}</div>`}
          <span class="kb-issue-pill">第 ${p.issue_no} 期</span>
          ${p.has_export ? '<span class="kb-v3-pill">已成包</span>' : ''}
        </div>
        <div class="kb-body">
          <div class="kb-title">${escapeHtml(p.title_cn)}</div>
          <div class="kb-meta">
            <span>${escapeHtml(p.sku_cn || p.sku_code)}</span>
            <span>${escapeHtml(p.scheduled_date || '待排期')}</span>
          </div>
          <div class="kb-lamps" title="四段制片就绪状态：文案 / 画布 / 音视 / 成包">
            <div class="kb-lamp ${hasCopy ? 'on done' : ''}"><i></i><span>文案</span></div>
            <div class="kb-lamp ${hasVisual ? 'on done' : ''}"><i></i><span>画布</span></div>
            <div class="kb-lamp ${hasVideo ? 'on' : ''}"><i></i><span>音视</span></div>
            <div class="kb-lamp ${hasPkg ? 'on done' : ''}"><i></i><span>成包</span></div>
          </div>
          <div class="kb-foot" onclick="event.stopPropagation()">
            <button class="btn btn-dark btn-xs" style="flex:1;justify-content:center" onclick="openProject('${p.id}', true)">进入工坊</button>
            ${p.has_export ? `<button class="btn btn-soft btn-xs" onclick="openProject('${p.id}', false);switchView('publish')">分发包</button>` : ''}
          </div>
        </div>
      </div>
    `;
    }).join('') || `<div class="muted" style="text-align:center;padding:28px 8px;font-size:11.5px">暂无计划</div>`;
    const dotCol = colColors[st.id] || '#94a3b8';
    return `
      <div class="kb-col">
        <div class="kb-col-head"><span><i class="kb-col-dot" style="background:${dotCol}"></i>${escapeHtml(st.label)}</span><span class="kb-count">${items.length}</span></div>
        ${cards}
      </div>
    `;
  }).join('');
}

function shiftCalMonth(delta) {
  CAL_MONTH += delta;
  if (CAL_MONTH < 0) { CAL_MONTH = 11; CAL_YEAR--; }
  if (CAL_MONTH > 11) { CAL_MONTH = 0; CAL_YEAR++; }
  renderCalendar();
}

function renderCalendar() {
  const lbl = document.getElementById('calMonthLabel');
  const grid = document.getElementById('calendarGrid');
  if (!lbl || !grid) return;
  lbl.textContent = `${CAL_YEAR} 年 ${CAL_MONTH + 1} 月`;
  const dows = ['周一', '周二', '周三', '周四', '周五', '周六', '周日'];
  let html = dows.map(d => `<div class="cal-dow">${d}</div>`).join('');
  const firstDay = new Date(CAL_YEAR, CAL_MONTH, 1);
  const startOffset = (firstDay.getDay() + 6) % 7;
  const daysInMonth = new Date(CAL_YEAR, CAL_MONTH + 1, 0).getDate();

  for (let i = 0; i < startOffset; i++) html += `<div class="cal-cell empty"></div>`;
  for (let day = 1; day <= daysInMonth; day++) {
    const iso = `${CAL_YEAR}-${String(CAL_MONTH + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
    const matched = PROJECTS.filter(p => (p.scheduled_date || '').startsWith(iso));
    const evs = matched.map(p => `
      <div class="cal-event ${p.status}" onclick="openProject('${p.id}', true)">
        第${p.issue_no}期 · ${escapeHtml(p.title_cn)}
      </div>
    `).join('');
    html += `<div class="cal-cell"><div class="cal-day">${day}</div>${evs}</div>`;
  }
  grid.innerHTML = html;
}

function renderTable() {
  const statusLabels = Object.fromEntries(META.statuses.map(s => [s.id, s.label]));
  document.getElementById('campaignTableBody').innerHTML = PROJECTS.map(p => `
    <tr>
      <td><strong>第 ${p.issue_no} 期 · ${escapeHtml(p.title_cn)}</strong></td>
      <td>${escapeHtml(p.sku_code)} · ${escapeHtml(p.sku_cn)}</td>
      <td>${escapeHtml(p.scheduled_date || '未排期')}</td>
      <td>${p.clips_count} 镜头 · ${p.i2i_count} 精修图 ${p.has_export ? '· 已出分发包' : ''}</td>
      <td><span class="status-tag st-${p.status}">${statusLabels[p.status] || p.status}</span></td>
      <td>
        <div style="display:flex;gap:6px">
          <button class="btn btn-dark btn-xs" onclick="openProject('${p.id}', true)">进入工坊</button>
          <button class="btn btn-ghost btn-xs" onclick="openProject('${p.id}', false);switchView('publish')">分发包</button>
          <button class="btn btn-ghost btn-xs" onclick="removeCampaign('${p.id}')">删</button>
        </div>
      </td>
    </tr>
  `).join('') || '<tr><td colspan="6" class="muted" style="text-align:center;padding:24px">暂无内容计划</td></tr>';
}

// ==================== OPEN / BIND / SAVE PROJECT ====================
async function openProject(pid, jumpToStudio = false) {
  CURRENT_PROJECT = await api(`/api/projects/${pid}`);
  PREVIEW_SLIDE_IDX = 0;
  const hasAnyVid = !!(CURRENT_PROJECT?.outputs?.video_report?.main_9x16?.file) ||
    (CURRENT_PROJECT?.timeline_clips || []).some(c => c.type === 'video' && c.abs_path);
  const slideCnt = (CURRENT_PROJECT?.i2i_images || []).length;
  // Auto-select 'video' for video posts, or 'image' (multi-slide carousel) for carousel-only posts
  PREVIEW_MEDIA_MODE = hasAnyVid ? 'video' : (slideCnt > 0 ? 'image' : 'video');
  document.querySelectorAll('.device-toolbar [data-pmode]').forEach(b => b.classList.toggle('active', b.dataset.pmode === PREVIEW_MEDIA_MODE));
  bindProjectToForm();
  document.getElementById('railCampTitle').textContent = `第 ${CURRENT_PROJECT.issue_no} 期 · ${CURRENT_PROJECT.title_cn}`;
  document.getElementById('stCampHeader').textContent = `第 ${CURRENT_PROJECT.issue_no} 期 · ${CURRENT_PROJECT.title_cn}`;
  document.getElementById('stCampMeta').textContent = `${ACTIVE_BRAND.name} · ${CURRENT_PROJECT.sku_code} (${CURRENT_PROJECT.sku_cn}) · 排期 ${CURRENT_PROJECT.scheduled_date || '未设'}`;
  document.getElementById('pubCampName').textContent = `第 ${CURRENT_PROJECT.issue_no} 期 · ${CURRENT_PROJECT.title_cn}`;
  updateCrawlerTargetLabel();
  refreshRelayStatusUI();
  markDirty(false);
  if (jumpToStudio) switchView('studio');
}

function bindProjectToForm() {
  const p = CURRENT_PROJECT;
  if (!p) return;
  const c = p.copy || {};
  const vp = p.visual_picks || {};
  setVal('stStatusSelect', p.status || 'draft');
  setVal('p_issue_no', p.issue_no);
  setVal('p_title_cn', p.title_cn);
  setVal('p_sku_code', p.sku_code);
  setVal('p_sched_date', p.scheduled_date || '');
  setVal('p_template_id', p.template_id);
  setVal('p_topic_brief', p.topic_brief);

  setVal('c_cover_kicker', c.cover_kicker);
  setVal('c_cover_headline', c.cover_headline);
  setVal('c_cover_badge', c.cover_badge);
  setVal('c_cover_steps', c.cover_steps);
  setVal('c_pin_headline', c.pin_headline);
  setVal('c_pin_sub', c.pin_sub);
  setVal('c_post45_headline', c.post45_headline);
  setVal('c_post45_sub', c.post45_sub);

  setVal('c_yt_title', c.yt_title);
  setVal('c_pin_title', c.pin_title);
  setVal('c_ig_caption', c.ig_caption);
  setVal('c_ig_first_comment', c.ig_first_comment || '');
  setVal('c_fb_caption', c.fb_caption);
  setVal('c_yt_desc', c.yt_desc);
  setVal('c_pin_desc', c.pin_desc);
  setVal('c_th_caption', c.th_caption);
  setVal('c_yt_pinned', c.yt_pinned);
  setVal('c_wa_caption', c.wa_caption);

  setVal('v3VoiceLines', (p.voiceover_lines || []).join('\n'));

  const fx = vp.cover_bg_x ?? 55;
  const fy = vp.cover_bg_y ?? 50;
  setVal('vp_x', fx);
  setVal('vp_y', fy);
  document.getElementById('lblFocusX').textContent = `${fx}%`;
  document.getElementById('lblFocusY').textContent = `${fy}%`;

  renderBriefSummary();
  renderComposerUI();
  renderStudioPools();
  renderTimeline();
  renderQCWall();
  renderExportSummary();
  updateStepperProgress();
}

function pullFormIntoProject() {
  if (!CURRENT_PROJECT) return;
  const p = CURRENT_PROJECT;
  p.status = getVal('stStatusSelect') || p.status || 'draft';
  p.issue_no = parseInt(getVal('p_issue_no') || '1', 10);
  p.title_cn = getVal('p_title_cn').trim();
  p.sku_code = getVal('p_sku_code');
  const skuObj = (ACTIVE_BRAND.product_lines || []).find(x => x.code === p.sku_code);
  if (skuObj) { p.sku_name = skuObj.name; p.sku_cn = skuObj.cn; }
  p.scheduled_date = getVal('p_sched_date');
  p.template_id = getVal('p_template_id');
  p.topic_brief = getVal('p_topic_brief');

  const c = p.copy || (p.copy = {});
  c.cover_kicker = getVal('c_cover_kicker');
  c.cover_headline = getVal('c_cover_headline');
  c.cover_badge = getVal('c_cover_badge');
  c.cover_steps = getVal('c_cover_steps');
  c.pin_headline = getVal('c_pin_headline');
  c.pin_sub = getVal('c_pin_sub');
  c.post45_headline = getVal('c_post45_headline');
  c.post45_sub = getVal('c_post45_sub');
  c.yt_title = getVal('c_yt_title');
  c.pin_title = getVal('c_pin_title');
  c.ig_caption = getVal('c_ig_caption');
  c.ig_first_comment = getVal('c_ig_first_comment');
  c.fb_caption = getVal('c_fb_caption');
  c.yt_desc = getVal('c_yt_desc');
  c.pin_desc = getVal('c_pin_desc');
  c.th_caption = getVal('c_th_caption');
  c.yt_pinned = getVal('c_yt_pinned');
  c.wa_caption = getVal('c_wa_caption');

  const voRaw = getVal('v3VoiceLines').split(/\r?\n/).map(s => s.trim()).filter(Boolean);
  if (voRaw.length) p.voiceover_lines = voRaw;

  p.visual_picks = p.visual_picks || {};
  p.visual_picks.cover_bg_x = parseInt(getVal('vp_x') || '55', 10);
  p.visual_picks.cover_bg_y = parseInt(getVal('vp_y') || '50', 10);
  p.visual_picks.cover_bg_pos = `${p.visual_picks.cover_bg_x}% ${p.visual_picks.cover_bg_y}%`;
}

async function saveCurrentProject(silent = false) {
  if (!CURRENT_PROJECT) return;
  pullFormIntoProject();
  CURRENT_PROJECT = await api(`/api/projects/${CURRENT_PROJECT.id}`, {
    method: 'PUT', body: JSON.stringify(CURRENT_PROJECT),
  });
  markDirty(false);
  if (!silent) toast('已保存到本地工作台');
  await refreshProjects(false);
  updateStepperProgress();
}

function updateStepperProgress() {
  if (!CURRENT_PROJECT) return;
  const c = CURRENT_PROJECT.copy || {};
  const out = CURRENT_PROJECT.outputs || {};
  const doneCopy = !!(c.ig_caption && c.yt_title && c.pin_title);
  const doneCanvas = !!(out.visuals_map && Object.keys(out.visuals_map).length) || !!(CURRENT_PROJECT.visual_picks?.cover_bg);
  const doneVideo = !!(out.video_report?.main_9x16?.file);
  const doneQc = ['approved', 'published'].includes(CURRENT_PROJECT.status) || !!out.zip_path;

  const states = { copy: doneCopy, canvas: doneCanvas, video: doneVideo, qc: doneQc };
  Object.entries(states).forEach(([k, isDone]) => {
    const btn = document.querySelector(`.step-pill[data-sub="${k}"]`);
    const num = document.getElementById(`stepNum-${k}`);
    if (btn && num) {
      btn.classList.toggle('done', isDone && !btn.classList.contains('active'));
      const idx = { copy: '1', canvas: '2', video: '3', qc: '4' }[k];
      num.textContent = isDone && !btn.classList.contains('active') ? '✓' : idx;
    }
  });
  const railDots = document.querySelectorAll('#railProgDots span');
  [doneCopy, doneCanvas, doneVideo, doneQc].forEach((ok, idx) => {
    if (railDots[idx]) railDots[idx].classList.toggle('on', !!ok);
  });
}

// ==================== V2.0 SOCIAL COMPOSER + REALISTIC PHONE PREVIEW ====================
function toggleBriefDrawer() {
  const el = document.getElementById('briefDrawer');
  const open = el.classList.toggle('open');
  document.getElementById('btnToggleBrief').textContent = open ? '收起简报' : '编辑策划简报';
}

function onMetaFieldChange() {
  pullFormIntoProject();
  renderBriefSummary();
  markDirty(true);
}

function renderBriefSummary() {
  if (!CURRENT_PROJECT) return;
  const p = CURRENT_PROJECT;
  const tpl = (META?.templates || []).find(t => t.id === p.template_id);
  const briefTxt = (p.topic_brief || '').trim();
  document.getElementById('briefSummaryChips').innerHTML = `
    <span class="brief-chip accent">${escapeHtml(tpl ? tpl.name.split('（')[0] : p.template_id)}</span>
    <span class="muted" style="font-size:12px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;min-width:0;flex:1" title="${escapeAttr(briefTxt)}">${escapeHtml(briefTxt || '点击右侧「改简报」补充本期卖点要点')}</span>
  `;
}

function fitDeviceToViewport() {
  const box = document.getElementById('phoneFitBox');
  const wrap = document.getElementById('deviceScaleWrap');
  const frame = document.getElementById('deviceFrame');
  if (!box || !wrap || !frame || box.clientHeight < 60) return;
  wrap.style.transform = 'scale(1)';
  const availW = box.clientWidth - 10;
  const availH = box.clientHeight - 10;
  const fw = frame.offsetWidth || 322;
  const fh = frame.offsetHeight || 665;
  const sc = Math.min(1, availW / fw, availH / fh);
  wrap.style.transform = `scale(${sc.toFixed(4)})`;
}

function setPreviewDevice(dev) {
  PREVIEW_DEVICE = dev;
  document.querySelectorAll('.device-toolbar [data-dev]').forEach(b => b.classList.toggle('active', b.dataset.dev === dev));
  const fr = document.getElementById('deviceFrame');
  if (fr) fr.className = `device-frame ${dev}`;
  const spec = {
    iphone: 'iPhone 16 Pro (19.5:9) · 自适应一屏完整显示 · 点赞/评论/展开真实互动',
    android: 'Galaxy S25 Ultra (19.5:9) · 挖孔直屏真机比例 · 真实互动',
    desktop: 'Desktop Web · 桌面浏览器真实发帖视图',
  }[dev] || '';
  const foot = document.getElementById('deviceSpecFoot');
  if (foot) foot.textContent = spec;
  updateComposerMetricsAndPhone();
  requestAnimationFrame(fitDeviceToViewport);
}

function setPreviewMediaMode(mode) {
  PREVIEW_MEDIA_MODE = mode;
  document.querySelectorAll('.device-toolbar [data-pmode]').forEach(b => b.classList.toggle('active', b.dataset.pmode === mode));
  updateComposerMetricsAndPhone();
  requestAnimationFrame(fitDeviceToViewport);
}

function togglePreviewMute() {
  PREVIEW_MUTED = !PREVIEW_MUTED;
  const v = document.getElementById('simVideoEl');
  if (v) {
    v.muted = PREVIEW_MUTED;
    if (!PREVIEW_MUTED) {
      v.volume = 1.0;
      v.play().catch(() => {});
    }
  }
  const btn = document.getElementById('simMuteBtn');
  if (btn) btn.innerHTML = _svgVolume(PREVIEW_MUTED);
  syncSoundToggleBtn();
}

function syncSoundToggleBtn() {
  const b = document.getElementById('btnTopSoundToggle');
  if (!b) return;
  b.textContent = PREVIEW_MUTED ? '静音' : '有声';
  b.classList.toggle('active', !PREVIEW_MUTED);
}

function togglePreviewExpand() {
  PREVIEW_EXPANDED = !PREVIEW_EXPANDED;
  updateComposerMetricsAndPhone();
}

function togglePreviewYtDrawer() {
  PREVIEW_YT_DRAWER = !PREVIEW_YT_DRAWER;
  updateComposerMetricsAndPhone();
}

function togglePreviewIgComments() {
  PREVIEW_IG_COMMENTS = !PREVIEW_IG_COMMENTS;
  updateComposerMetricsAndPhone();
}

function togglePreviewLike() {
  PREVIEW_LIKED = !PREVIEW_LIKED;
  updateComposerMetricsAndPhone();
}

function togglePreviewFollow() {
  PREVIEW_FOLLOWING = !PREVIEW_FOLLOWING;
  updateComposerMetricsAndPhone();
}

function togglePreviewPinSave() {
  PREVIEW_PIN_SAVED = !PREVIEW_PIN_SAVED;
  updateComposerMetricsAndPhone();
}

function togglePreviewPinLike() {
  PREVIEW_PIN_LIKED = !PREVIEW_PIN_LIKED;
  updateComposerMetricsAndPhone();
}

function togglePreviewSubscribe() {
  PREVIEW_SUBSCRIBED = !PREVIEW_SUBSCRIBED;
  updateComposerMetricsAndPhone();
}

function togglePreviewIgSave() {
  PREVIEW_IG_SAVED = !PREVIEW_IG_SAVED;
  updateComposerMetricsAndPhone();
}

function togglePreviewThRepost() {
  PREVIEW_TH_REPOSTED = !PREVIEW_TH_REPOSTED;
  updateComposerMetricsAndPhone();
}

function stepPreviewSlide(delta) {
  const media = getPlatformMedia(ACTIVE_COMPOSER_PLAT);
  const total = Math.max(1, media.slides.length);
  PREVIEW_SLIDE_IDX = (PREVIEW_SLIDE_IDX + delta + total) % total;
  updateComposerMetricsAndPhone();
}

function jumpPreviewSlide(idx) {
  PREVIEW_SLIDE_IDX = Math.max(0, idx);
  updateComposerMetricsAndPhone();
}

function selectComposerPlatform(pid) {
  ACTIVE_COMPOSER_PLAT = pid;
  COMPOSER_MODE = 'single';
  PREVIEW_EXPANDED = false;
  PREVIEW_YT_DRAWER = false;
  PREVIEW_IG_COMMENTS = false;
  const gBtn = document.getElementById('btnPreviewGrid');
  if (gBtn) gBtn.style.display = pid === 'instagram' ? 'inline-block' : 'none';
  if (pid !== 'instagram' && PREVIEW_MEDIA_MODE === 'grid') {
    PREVIEW_MEDIA_MODE = 'video';
    document.querySelectorAll('.device-toolbar [data-pmode]').forEach(b => b.classList.toggle('active', b.dataset.pmode === 'video'));
  }
  switchComposerMode('single');
  requestAnimationFrame(fitDeviceToViewport);
}

function switchComposerMode(mode) {
  COMPOSER_MODE = mode;
  document.querySelectorAll('#sub-copy .seg-btn').forEach(b => b.classList.toggle('active', b.dataset.cmode === mode));
  document.getElementById('composerSinglePane').style.display = mode === 'single' ? 'block' : 'none';
  document.getElementById('composerAllPane').style.display = mode === 'all' ? 'block' : 'none';
  renderComposerUI();
}

function renderComposerUI() {
  if (!CURRENT_PROJECT) return;
  const c = CURRENT_PROJECT.copy || {};

  // Platform Pills
  document.getElementById('composerPlatPills').innerHTML = PLATFORM_DEFS.map(pl => {
    const filled = !!((c[pl.bodyKey] || '').trim());
    return `
      <button class="plat-pill ${pl.id === ACTIVE_COMPOSER_PLAT ? 'active' : ''}" onclick="selectComposerPlatform('${pl.id}')">
        <span style="color:${pl.id === ACTIVE_COMPOSER_PLAT ? '#fff' : pl.color};display:inline-flex">${pl.icon}</span>
        <span>${pl.name}</span>
        <span class="p-dot ${filled ? 'filled' : ''}"></span>
      </button>
    `;
  }).join('');

  const pl = PLATFORM_DEFS.find(x => x.id === ACTIVE_COMPOSER_PLAT) || PLATFORM_DEFS[0];
  document.getElementById('compPlatIcon').innerHTML = `<span style="width:32px;height:32px;border-radius:8px;background:${pl.color}18;color:${pl.color};display:inline-flex;align-items:center;justify-content:center">${pl.icon}</span>`;
  document.getElementById('compPlatTitle').textContent = `${pl.name} · ${pl.sub}`;
  document.getElementById('compPlatHint').textContent = pl.hint;

  // Title field
  const tWrap = document.getElementById('compTitleWrap');
  if (pl.titleKey) {
    tWrap.style.display = 'block';
    document.getElementById('compTitleLabel').textContent = pl.titleLabel;
    setVal('compActiveTitle', c[pl.titleKey] || '');
  } else {
    tWrap.style.display = 'none';
  }

  // Body field
  document.getElementById('compBodyLabel').textContent = pl.bodyLabel;
  setVal('compActiveBody', c[pl.bodyKey] || '');

  // Extra field (e.g. YT pinned comment)
  const eWrap = document.getElementById('compExtraWrap');
  if (pl.extraKey) {
    eWrap.style.display = 'block';
    document.getElementById('compExtraLabel').textContent = pl.extraLabel;
    setVal('compActiveExtra', c[pl.extraKey] || '');
  } else {
    eWrap.style.display = 'none';
  }

  // Render All-Platforms Card Overview
  document.getElementById('allPlatformsGrid').innerHTML = PLATFORM_DEFS.map(p => {
    const body = (c[p.bodyKey] || '').trim();
    const title = p.titleKey ? (c[p.titleKey] || '').trim() : '';
    const len = body.length;
    return `
      <div class="mini-plat-card" onclick="selectComposerPlatform('${p.id}')">
        <div style="display:flex;align-items:center;justify-content:space-between">
          <div style="display:flex;align-items:center;gap:7px">
            <span style="color:${p.color};display:inline-flex">${p.icon}</span>
            <strong style="font-size:13px">${p.name}</strong>
          </div>
          <span class="muted" style="font-size:11px;font-variant-numeric:tabular-nums">${len} / ${p.max} 字</span>
        </div>
        ${title ? `<div style="font-size:12.5px;font-weight:800;color:var(--text)">${escapeHtml(title)}</div>` : ''}
        <div class="mini-plat-preview">${escapeHtml(body || '尚未生成该平台文案，点击进入编辑')}</div>
      </div>
    `;
  }).join('');

  updateComposerMetricsAndPhone();
  renderComplianceRadar();
  requestAnimationFrame(fitDeviceToViewport);
}

function onComposerInput() {
  if (!CURRENT_PROJECT) return;
  const pl = PLATFORM_DEFS.find(x => x.id === ACTIVE_COMPOSER_PLAT) || PLATFORM_DEFS[0];
  const c = CURRENT_PROJECT.copy || (CURRENT_PROJECT.copy = {});
  if (pl.titleKey) {
    c[pl.titleKey] = getVal('compActiveTitle');
    setVal(`c_${pl.titleKey}`, c[pl.titleKey]);
  }
  c[pl.bodyKey] = getVal('compActiveBody');
  setVal(`c_${pl.bodyKey}`, c[pl.bodyKey]);
  if (pl.extraKey) {
    c[pl.extraKey] = getVal('compActiveExtra');
    setVal(`c_${pl.extraKey}`, c[pl.extraKey]);
  }
  markDirty(true);
  updateComposerMetricsAndPhone();
  renderComplianceRadar();
  requestAnimationFrame(fitDeviceToViewport);
}

function updateComposerMetricsAndPhone() {
  const pl = PLATFORM_DEFS.find(x => x.id === ACTIVE_COMPOSER_PLAT) || PLATFORM_DEFS[0];
  const c = CURRENT_PROJECT?.copy || {};
  const body = c[pl.bodyKey] || '';
  const title = pl.titleKey ? (c[pl.titleKey] || '') : '';
  const extra = pl.extraKey ? (c[pl.extraKey] || '') : '';

  if (pl.titleKey) {
    const tEl = document.getElementById('compTitleCount');
    tEl.textContent = `${title.length} / ${pl.titleMax || 100} 字符`;
    tEl.style.color = title.length > (pl.titleMax || 100) ? '#dc2626' : '';
  }

  const pct = Math.min(100, Math.round((body.length / pl.max) * 100));
  document.getElementById('compCharCount').textContent = `${body.length} / ${pl.max} 字符`;
  const bar = document.getElementById('compCharBar');
  bar.className = 'char-bar' + (body.length > pl.max ? ' over' : pct > 82 ? ' warn' : '');
  bar.firstElementChild.style.width = `${pct}%`;

  const foldEl = document.getElementById('compFoldHint');
  if (pl.fold) {
    foldEl.textContent = body.length > pl.fold ? `· 前 ${pl.fold} 字外折叠显示` : '· 全文首屏可见';
  } else {
    foldEl.textContent = '';
  }

  // Extract hashtags & UTM
  const tags = body.match(/#[A-Za-z0-9_]+/g) || [];
  const hasUtm = /utm_source=/i.test(body) || (pl.id === 'pinterest' && /utm_source=/i.test(c.pin_link || ''));
  const hasDomain = body.toLowerCase().includes((ACTIVE_BRAND?.website || 'ironhue.com').replace(/^https?:\/\//, '').replace(/\/$/, '').toLowerCase());
  document.getElementById('compUtmBadge').innerHTML = hasUtm
    ? '<span class="utm-chip">UTM 追踪链接已就绪</span>'
    : (hasDomain ? '<span class="utm-chip" style="background:#eff6ff;color:#1d4ed8">含品牌官网域名</span>' : '<span class="muted" style="font-size:11.5px">未检测到官网链接</span>');

  document.getElementById('compTagCloud').innerHTML = tags.map(t => `<span class="hash-chip">${escapeHtml(t)}</span>`).join('');

  renderPhoneMockup(pl, title, body, extra);
  bindPhoneInteractions();
}

function getPlatformMedia(platId) {
  const out = CURRENT_PROJECT?.outputs || {};
  const vmap = out.visuals_map || {};
  const vp = CURRENT_PROJECT?.visual_picks || {};
  const firstClipVid = (CURRENT_PROJECT?.timeline_clips || []).find(c => c.type === 'video' && c.abs_path)?.abs_path || '';
  const mainVideoPath = out.video_report?.main_9x16?.file || firstClipVid || '';
  const waVideoPath = out.video_report?.whatsapp_12s?.file || mainVideoPath;
  const videoPath = platId === 'whatsapp' ? waVideoPath : mainVideoPath;
  const pinKey = Object.keys(vmap).find(k => k.toLowerCase().startsWith('pin'));

  // Build ordered de-duplicated multi-slide gallery for this campaign
  const slides = [];
  const seen = new Set();
  const pushSlide = (p, label) => {
    if (!p) return;
    const key = String(p).toLowerCase();
    if (seen.has(key)) return;
    seen.add(key);
    slides.push({ path: p, url: fileUrl(p), label: label || '' });
  };

  if (platId === 'pinterest') {
    if (pinKey && vmap[pinKey]) pushSlide(vmap[pinKey], 'Pinterest 2:3 成品图');
    if (vp.pin_bg) pushSlide(vp.pin_bg, 'Pin 主视觉图');
  } else {
    const dedicatedCarousel = (CURRENT_PROJECT?.i2i_images || []).filter(x => x.mode === 'gallery_carousel_slide' && x.abs_path);
    if (dedicatedCarousel.length >= 2) {
      dedicatedCarousel.forEach((img, idx) => pushSlide(img.abs_path, img.label || `轮播图 ${idx + 1}`));
    } else {
      if (vmap.post_4x5) pushSlide(vmap.post_4x5, '4:5 成品主图');
      if (vmap.cover_9x16) pushSlide(vmap.cover_9x16, '9:16 成品封面');
      (CURRENT_PROJECT?.i2i_images || []).forEach((img, idx) => {
        pushSlide(img.abs_path, img.label || `轮播图 ${idx + 1}`);
      });
      if (vp.cover_bg) pushSlide(vp.cover_bg, '封面底图');
      if (vp.post45_bg) pushSlide(vp.post45_bg, '4:5 配图');
      if (vp.pin_bg) pushSlide(vp.pin_bg, '图钉配图');
      if (vp.bonus45_bg) pushSlide(vp.bonus45_bg, '扩展配图');
    }
  }

  const safeIdx = slides.length ? (PREVIEW_SLIDE_IDX % slides.length) : 0;
  const curSlide = slides[safeIdx] || { url: '', label: '' };
  const canVideo = !!videoPath && PREVIEW_MEDIA_MODE === 'video' && ['instagram', 'youtube', 'whatsapp', 'facebook'].includes(platId);

  // Sync top button label with real slide count
  const slBtn = document.getElementById('btnPreviewSlides');
  if (slBtn) slBtn.textContent = slides.length > 1 ? `多图(${slides.length})` : '封面';

  return {
    imgUrl: curSlide.url || '',
    imgLabel: curSlide.label || '',
    slides,
    slideIdx: safeIdx,
    videoUrl: canVideo ? fileUrl(videoPath) : '',
    hasVideoFile: !!videoPath,
  };
}

function _svgVolume(muted) {
  return muted
    ? `<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2.2"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><line x1="23" y1="9" x2="17" y2="15"/><line x1="17" y1="9" x2="23" y2="15"/></svg>`
    : `<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2.2"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><path d="M15.54 8.46a5 5 0 0 1 0 7.07"/><path d="M19.07 4.93a10 10 0 0 1 0 14.14"/></svg>`;
}

function _svgVerified(color = '#3897f0') {
  return `<svg viewBox="0 0 24 24" width="13" height="13" style="flex-shrink:0"><circle cx="12" cy="12" r="10" fill="${color}"/><path d="M8.5 12.4l2.2 2.2 4.9-5" fill="none" stroke="#fff" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
}

function _buildDeviceChrome(platId, overlayStatus, domainUrl) {
  if (PREVIEW_DEVICE === 'desktop') {
    return `
      <div class="mac-chrome">
        <div class="mac-dots">
          <span style="background:#ff5f57"></span>
          <span style="background:#febc2e"></span>
          <span style="background:#28c840"></span>
        </div>
        <div class="mac-url">${escapeHtml(domainUrl)}</div>
      </div>`;
  }
  const notch = PREVIEW_DEVICE === 'iphone'
    ? `<div class="dynamic-island"><span class="lens"></span></div>`
    : `<div class="android-punch"></div>`;
  const icons = `
    <span class="status-icons">
      <svg viewBox="0 0 18 12" width="15" height="10" fill="currentColor"><rect x="0" y="8" width="2.8" height="4" rx="0.8"/><rect x="4.3" y="5.5" width="2.8" height="6.5" rx="0.8"/><rect x="8.6" y="3" width="2.8" height="9" rx="0.8"/><rect x="12.9" y="0.5" width="2.8" height="11.5" rx="0.8"/></svg>
      <svg viewBox="0 0 16 12" width="14" height="10" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"><path d="M1.5 4.2a9.8 9.8 0 0 1 13 0"/><path d="M4.2 7.2a6 6 0 0 1 7.6 0"/><circle cx="8" cy="10.2" r="1.2" fill="currentColor" stroke="none"/></svg>
      <svg viewBox="0 0 25 12" width="22" height="11"><rect x="0.8" y="0.8" width="20.4" height="10.4" rx="3" fill="none" stroke="currentColor" stroke-width="1.3" opacity="0.6"/><rect x="2.6" y="2.6" width="15.5" height="6.8" rx="1.5" fill="currentColor"/><path d="M22.5 4v4" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" opacity="0.55"/></svg>
    </span>`;
  return `<div class="ios-status ${overlayStatus ? 'overlay' : ''}"><span>9:41</span>${notch}${icons}</div>`;
}

function _formatCaptionHtml(text, limit, lightMode = false) {
  const clean = text || '';
  const isTrunc = !PREVIEW_EXPANDED && clean.length > limit;
  const shown = isTrunc ? clean.slice(0, limit).trimEnd() : clean;
  const escaped = escapeHtml(shown).replace(/(#[A-Za-z0-9_]+|https?:\/\/[^\s]+)/g, m => `<span class="sim-hash ${lightMode ? 'light' : ''}">${m}</span>`);
  if (isTrunc) {
    return `${escaped}... <span class="sim-more-link ${lightMode ? 'dark' : ''}" onclick="togglePreviewExpand()">more</span>`;
  }
  if (PREVIEW_EXPANDED && clean.length > limit) {
    return `${escaped} <span class="sim-more-link ${lightMode ? 'dark' : ''}" onclick="togglePreviewExpand()">less</span>`;
  }
  return escaped;
}

function _fmtSec(sec) {
  const s = Math.max(0, Math.floor(sec || 0));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

window._onSimImgLoad = function(img) {
  if (!img || !img.naturalWidth || !img.naturalHeight) return;
  const wrap = img.closest('.sim-smart-media');
  if (!wrap) return;
  const ratio = img.naturalWidth / img.naturalHeight;
  // 19.5:9 screen is ~0.46; true 9:16 cover is 0.5625. Anything wider than 0.62 (2:3, 4:5, 1:1, 4:3, 16:9) switches to zero-clip ambient contain mode!
  const needsContain = ratio > 0.62;
  wrap.classList.toggle('contain-mode', needsContain);
  const badge = wrap.querySelector('.sim-ratio-badge');
  if (badge && needsContain) {
    let tag = '完整适配';
    if (ratio >= 1.65) tag = '16:9 完整适配';
    else if (ratio >= 1.42) tag = '3:2 完整适配';
    else if (ratio >= 1.15) tag = '4:3 完整适配';
    else if (ratio >= 0.92) tag = '1:1 完整适配';
    else if (ratio >= 0.72) tag = '4:5 完整适配';
    else tag = '2:3 完整适配';
    badge.textContent = tag;
  }
};

function _buildBrandAvatar(size = 30, lightBorder = false) {
  const bid = ACTIVE_BRAND?.id || 'ironhue';
  const bname = ACTIVE_BRAND?.name || 'IRONHUE';
  const accent = ACTIVE_BRAND?.theme?.accent || '#C8102E';
  let inner = escapeHtml(bname.slice(0, 2));
  let bg = `linear-gradient(135deg, #1b1f29, #0c0e13)`;
  if (bid === 'genesis') {
    bg = `linear-gradient(135deg, #181c22, #0d1015)`;
    inner = `<svg viewBox="0 0 40 40" fill="none"><path d="M26.5 11.2C24.7 9.6 22.3 8.8 19.8 8.8C13.7 8.8 9 13.7 9 20C9 26.3 13.7 31.2 19.9 31.2C25.9 31.2 30.2 27.1 30.6 21.1H20.4V18.1H33.5C33.6 18.8 33.7 19.5 33.7 20.2C33.7 28.2 28 34.2 19.9 34.2C11.9 34.2 5.8 28 5.8 20C5.8 12 11.9 5.8 19.8 5.8C23.4 5.8 26.6 7.1 29.1 9.4L26.5 11.2Z" fill="#C79D56"/></svg>`;
  } else if (bid === 'velaturo') {
    bg = `linear-gradient(135deg, #273329, #161d17)`;
    inner = `<svg viewBox="0 0 40 40" fill="none"><path d="M10 11L20 30L30 11H26.2L20 23.3L13.8 11H10Z" fill="#D5B886"/><circle cx="20" cy="9.5" r="2.2" fill="#D5B886"/></svg>`;
  } else if (bid === 'ironhue') {
    bg = `linear-gradient(135deg, #16181e, #0a0b0e)`;
    inner = `<svg viewBox="0 0 40 40" fill="none"><rect x="7" y="9" width="5.5" height="22" rx="1.2" fill="#fff"/><path d="M16.5 9H22V17.4H27.5V9H33V31H27.5V22.4H22V31H16.5V9Z" fill="#fff"/><rect x="7" y="32.5" width="26" height="2.4" rx="1" fill="${accent}"/></svg>`;
  } else {
    bg = `linear-gradient(135deg, ${accent}, #0f172a)`;
  }
  return `<div class="sim-avatar ${lightBorder ? 'light-border' : ''}" style="width:${size}px;height:${size}px;background:${bg};font-size:${Math.max(8, Math.round(size * 0.36))}px">${inner}</div>`;
}

function _renderMediaTag(media, posterStyle = '', allowCarousel = true, overlayDots = false, platId = '', fullVertical = false) {
  if (media.videoUrl) {
    const isYt = platId === 'youtube';
    const isWa = platId === 'whatsapp';
    const muteExtra = isYt ? 'yt-pos' : (isWa ? 'wa-pos' : '');
    return `
      <video id="simVideoEl" src="${media.videoUrl}" poster="${media.imgUrl}" autoplay loop playsinline disablePictureInPicture disableRemotePlayback controlsList="nodownload noplaybackrate noremoteplayback" ${PREVIEW_MUTED ? 'muted' : ''} style="${posterStyle}"></video>
      <div id="simVideoTapLayer" class="sim-video-tap-layer" title="单击暂停/播放 · 双击点赞"></div>
      <button id="simMuteBtn" class="sim-mute-btn ${muteExtra}" onclick="event.stopPropagation();togglePreviewMute()" title="点击开关视频声音">${_svgVolume(PREVIEW_MUTED)}</button>
      <div id="simPlayCenter" class="sim-play-center"><svg viewBox="0 0 24 24" width="24" height="24" fill="currentColor"><polygon points="8 5 19 12 8 19 8 5"/></svg></div>
      <div id="simHeartPop" class="sim-heart-pop"><svg viewBox="0 0 24 24" width="68" height="68" fill="currentColor"><path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z"/></svg></div>
      ${!isWa ? `
      <div id="simScrubWrap" class="sim-scrub-wrap ${isYt ? 'yt' : ''}" onclick="event.stopPropagation()">
        <span id="simScrubTime" class="sim-scrub-time">0:00 / 0:00</span>
        <div class="sim-scrub-track" id="simScrubTrack">
          <div class="sim-scrub-fill" id="simScrubFill"><span class="sim-scrub-knob"></span></div>
        </div>
      </div>` : ''}
    `;
  }
  if (media.imgUrl) {
    const multi = allowCarousel && (media.slides?.length || 0) > 1;
    const total = media.slides?.length || 1;
    const idx = media.slideIdx || 0;
    const imgMarkup = fullVertical
      ? `<div class="sim-smart-media">
           <img class="sim-ambient-bg" src="${media.imgUrl}" aria-hidden="true" draggable="false" />
           <img class="sim-fg-img" src="${media.imgUrl}" draggable="false" onload="window._onSimImgLoad(this)" style="pointer-events:none" />
           <span class="sim-ratio-badge">完整适配</span>
         </div>`
      : `<img src="${media.imgUrl}" draggable="false" style="${posterStyle};pointer-events:none" />`;
    const navHtml = multi ? `
      <span class="sim-carousel-badge">${idx + 1}/${total}</span>
      <button class="sim-slide-nav prev" onclick="event.stopPropagation();stepPreviewSlide(-1)" title="上一张（支持拖拽右滑）">‹</button>
      <button class="sim-slide-nav next" onclick="event.stopPropagation();stepPreviewSlide(1)" title="下一张（支持拖拽左滑）">›</button>
      ${overlayDots ? `<div class="sim-dots overlay">${media.slides.map((_, i) => `<span class="sim-dot ${i === idx ? 'active' : ''}" onclick="event.stopPropagation();jumpPreviewSlide(${i})"></span>`).join('')}</div>` : ''}
    ` : '';
    if (multi) {
      return `
        <div class="sim-swipe-stage" id="simSwipeStage" title="按住鼠标左右拖动，像真机一样滑动切图">
          <div class="sim-swipe-track" id="simSwipeTrack">
            ${imgMarkup}
          </div>
          ${navHtml}
        </div>
      `;
    }
    return fullVertical ? imgMarkup : `<img src="${media.imgUrl}" style="${posterStyle}" />`;
  }
  return `<div style="height:100%;min-height:240px;display:flex;align-items:center;justify-content:center;color:#64748b;font-size:12px">暂无预览素材</div>`;
}

function bindPhoneInteractions() {
  syncSoundToggleBtn();
  // 1. Native Video Playback via dedicated tap-layer (100% blocks Edge/Chrome hover PiP / Enhance overlay!)
  const v = document.getElementById('simVideoEl');
  const tapLayer = document.getElementById('simVideoTapLayer');
  const scrubWrap = document.getElementById('simScrubWrap');
  const scrubTrack = document.getElementById('simScrubTrack');
  const scrubFill = document.getElementById('simScrubFill');
  const scrubTime = document.getElementById('simScrubTime');
  const waBar = document.getElementById('simWaProgFill');
  const playIcon = document.getElementById('simPlayCenter');
  const heartPop = document.getElementById('simHeartPop');
  const discEl = document.querySelector('#phoneScreen .sim-disc');

  if (v) {
    v.muted = PREVIEW_MUTED;
    if (!PREVIEW_MUTED) v.volume = 1.0;

    const updateBar = () => {
      const dur = v.duration || 0;
      const cur = v.currentTime || 0;
      const pct = dur > 0 ? Math.min(100, (cur / dur) * 100) : 0;
      if (scrubFill) scrubFill.style.width = `${pct.toFixed(2)}%`;
      if (waBar) waBar.style.width = `${pct.toFixed(2)}%`;
      if (scrubTime) scrubTime.textContent = `${_fmtSec(cur)} / ${_fmtSec(dur)}`;
    };
    v.addEventListener('timeupdate', updateBar);
    v.addEventListener('loadedmetadata', updateBar);
    v.addEventListener('play', () => {
      playIcon?.classList.remove('show');
      discEl?.classList.add('spinning');
    });
    v.addEventListener('pause', () => {
      playIcon?.classList.add('show');
      discEl?.classList.remove('spinning');
    });

    const clickTarget = tapLayer || v;
    let clickTimer = null;
    clickTarget.addEventListener('click', () => {
      if (clickTimer) {
        clearTimeout(clickTimer);
        clickTimer = null;
        if (!PREVIEW_LIKED) { PREVIEW_LIKED = true; }
        if (heartPop) {
          heartPop.classList.remove('burst');
          void heartPop.offsetWidth;
          heartPop.classList.add('burst');
        }
        return;
      }
      clickTimer = setTimeout(() => {
        clickTimer = null;
        if (v.paused) v.play().catch(() => {});
        else v.pause();
      }, 210);
    });

    if (scrubWrap && scrubTrack) {
      let scrubbing = false;
      const seekAt = clientX => {
        const rect = scrubTrack.getBoundingClientRect();
        const ratio = Math.max(0, Math.min(1, (clientX - rect.left) / Math.max(1, rect.width)));
        if (v.duration && isFinite(v.duration)) {
          v.currentTime = ratio * v.duration;
          updateBar();
        }
      };
      scrubWrap.addEventListener('pointerdown', e => {
        e.stopPropagation();
        scrubbing = true;
        scrubWrap.classList.add('dragging');
        scrubWrap.setPointerCapture?.(e.pointerId);
        seekAt(e.clientX);
      });
      scrubWrap.addEventListener('pointermove', e => {
        if (!scrubbing) return;
        e.stopPropagation();
        seekAt(e.clientX);
      });
      const endScrub = e => {
        if (!scrubbing) return;
        scrubbing = false;
        scrubWrap.classList.remove('dragging');
        scrubWrap.releasePointerCapture?.(e.pointerId);
      };
      scrubWrap.addEventListener('pointerup', endScrub);
      scrubWrap.addEventListener('pointercancel', endScrub);
    }
  }

  // 2. Native Carousel Touch/Mouse Drag-to-Swipe + Trackpad Horizontal Wheel
  const stage = document.getElementById('simSwipeStage');
  const track = document.getElementById('simSwipeTrack');
  if (stage && track) {
    let dragging = false;
    let startX = 0;
    let dx = 0;
    stage.addEventListener('pointerdown', e => {
      if (e.target.closest('button') || e.target.closest('.sim-dot')) return;
      dragging = true;
      startX = e.clientX;
      dx = 0;
      stage.classList.add('dragging');
      stage.setPointerCapture?.(e.pointerId);
    });
    stage.addEventListener('pointermove', e => {
      if (!dragging) return;
      dx = e.clientX - startX;
      const clamped = Math.max(-130, Math.min(130, dx));
      track.style.transform = `translateX(${clamped}px)`;
    });
    const finishSwipe = e => {
      if (!dragging) return;
      dragging = false;
      stage.classList.remove('dragging');
      stage.releasePointerCapture?.(e.pointerId);
      if (dx <= -40) {
        track.style.transform = 'translateX(-100%)';
        setTimeout(() => stepPreviewSlide(1), 90);
      } else if (dx >= 40) {
        track.style.transform = 'translateX(100%)';
        setTimeout(() => stepPreviewSlide(-1), 90);
      } else {
        track.style.transform = 'translateX(0px)';
      }
    };
    stage.addEventListener('pointerup', finishSwipe);
    stage.addEventListener('pointercancel', finishSwipe);

    let wheelCool = 0;
    stage.addEventListener('wheel', e => {
      if (Math.abs(e.deltaX) > Math.abs(e.deltaY) && Math.abs(e.deltaX) > 22) {
        e.preventDefault();
        const now = Date.now();
        if (now - wheelCool < 360) return;
        wheelCool = now;
        stepPreviewSlide(e.deltaX > 0 ? 1 : -1);
      }
    }, { passive: false });
  }

  // 3. Re-evaluate smart zero-clip media aspect ratio for already-cached images
  document.querySelectorAll('#phoneScreen .sim-fg-img').forEach(img => {
    if (img.complete && img.naturalWidth > 0) window._onSimImgLoad(img);
  });
}

function renderPhoneMockup(pl, title, body, extra) {
  const screen = document.getElementById('phoneScreen');
  const bname = ACTIVE_BRAND?.name || 'IRONHUE';
  const handle = ACTIVE_BRAND?.social_handle || (ACTIVE_BRAND?.id === 'ironhue' ? 'ironhuefitness' : bname.toLowerCase().replace(/[^a-z0-9]/g, ''));
  const domain = (ACTIVE_BRAND?.website || 'ironhue.com').replace(/^https?:\/\//, '').replace(/\/$/, '');
  const media = getPlatformMedia(pl.id);
  const isDesktop = PREVIEW_DEVICE === 'desktop';
  const isDark = !isDesktop && ['instagram', 'youtube', 'whatsapp'].includes(pl.id);
  screen.classList.toggle('dark-mode', isDark);

  const brandBadge = _buildBrandAvatar(30, !isDark);
  const ytHandle = handle.replace(/^@/, '').replace(/\s+/g, '');
  const pinBoard = CURRENT_PROJECT?.copy?.pin_board || `${bname} Packaging`;
  const homeBar = `<div class="home-indicator"></div>`;

  // ==================== 1. INSTAGRAM REELS & 3x3 PROFILE GRID ====================
  if (pl.id === 'instagram') {
    if (PREVIEW_MEDIA_MODE === 'grid') {
      screen.classList.remove('dark-mode');
      const chrome = _buildDeviceChrome('instagram', false, `instagram.com/${handle}`);
      const gridItems = [...PROJECTS].sort((a, b) => (b.issue_no || 0) - (a.issue_no || 0));
      const cells = gridItems.map(p => `
        <div class="sim-ig-grid-cell" onclick="openProject('${p.id}', true);setPreviewMediaMode('video')" title="点击切换至第 ${p.issue_no} 期">
          ${p.cover_thumb ? `<img src="${thumbUrl(p.cover_thumb)}" />` : `<div style="height:100%;display:flex;align-items:center;justify-content:center;color:#94a3b8;font-size:10px">第${p.issue_no}期</div>`}
          <span class="sim-ig-grid-pin">P${p.issue_no}</span>
        </div>
      `).join('');
      screen.innerHTML = `
        ${chrome}
        <div style="padding:8px 14px;display:flex;align-items:center;justify-content:space-between;border-bottom:1px solid #f1f5f9;background:#fff;flex-shrink:0">
          <strong style="font-size:14px;display:inline-flex;align-items:center;gap:4px">${escapeHtml(handle)}${_svgVerified()}</strong>
          <span style="font-size:11px;color:#64748b;font-weight:700">主页网格检视</span>
        </div>
        <div class="sim-scroll" style="background:#fff">
          <div style="padding:12px 14px 10px">
            <div style="display:flex;align-items:center;gap:14px;margin-bottom:10px">
              <div class="sim-avatar light-border" style="width:54px;height:54px;font-size:16px">${escapeHtml(bname.slice(0, 2))}</div>
              <div style="flex:1;display:grid;grid-template-columns:repeat(3,1fr);text-align:center">
                <div><strong style="font-size:13.5px;display:block">${gridItems.length}</strong><span style="font-size:10.5px;color:#64748b">posts</span></div>
                <div><strong style="font-size:13.5px;display:block">2.4K</strong><span style="font-size:10.5px;color:#64748b">followers</span></div>
                <div><strong style="font-size:13.5px;display:block">186</strong><span style="font-size:10.5px;color:#64748b">following</span></div>
              </div>
            </div>
            <div style="font-size:12px;font-weight:800">${escapeHtml(bname)} · ${escapeHtml(ACTIVE_BRAND?.business_model === 'B2B_OEM' ? 'B2B OEM Studio' : 'Official')}</div>
            <div style="font-size:11px;color:#475569;line-height:1.4;margin:2px 0 4px">${escapeHtml(ACTIVE_BRAND?.slogan || ACTIVE_BRAND?.tagline || '')}</div>
            <div style="font-size:11px;color:#1d4ed8;font-weight:700;margin-bottom:10px">${escapeHtml(domain)}</div>
            <div style="display:grid;grid-template-columns:1fr 1fr;gap:6px">
              <span onclick="togglePreviewFollow()" style="cursor:pointer;text-align:center;padding:5px;border-radius:7px;font-size:11.5px;font-weight:700;background:${PREVIEW_FOLLOWING ? '#efefef' : '#0095f6'};color:${PREVIEW_FOLLOWING ? '#0f172a' : '#fff'}">${PREVIEW_FOLLOWING ? 'Following' : 'Follow'}</span>
              <span style="text-align:center;padding:5px;border-radius:7px;font-size:11.5px;font-weight:700;background:#efefef;color:#0f172a">Message</span>
            </div>
          </div>
          <div class="sim-ig-grid">${cells}</div>
        </div>
        ${!isDesktop ? homeBar : ''}`;
      return;
    }

    // Authentic iOS/Android Instagram Carousel Feed Post when previewing multi-image slides (or image mode)
    const isIgCarousel = !isDesktop && !media.videoUrl && (PREVIEW_MEDIA_MODE === 'image' || (media.slides?.length || 0) > 1);
    if (isIgCarousel) {
      screen.classList.remove('dark-mode');
      const igChrome = _buildDeviceChrome('instagram', false, `instagram.com/${handle}`);
      const dotsHtml = (media.slides?.length || 0) > 1
        ? `<div class="sim-dots">${media.slides.map((_, i) => `<span class="sim-dot ${i === media.slideIdx ? 'active' : ''}" onclick="jumpPreviewSlide(${i})"></span>`).join('')}</div>`
        : '';
      screen.innerHTML = `
        ${igChrome}
        <div style="padding:7px 13px;border-bottom:1px solid #efefef;display:flex;align-items:center;justify-content:space-between;background:#fff;flex-shrink:0">
          <div style="display:flex;align-items:center;gap:8px">
            ${_buildBrandAvatar(28, true)}
            <div>
              <div style="display:flex;align-items:center;gap:4px"><strong style="font-size:12px">${escapeHtml(handle)}</strong>${_svgVerified()}</div>
              <div style="font-size:10px;color:#64748b">${escapeHtml(domain)}</div>
            </div>
          </div>
          <span onclick="togglePreviewFollow()" style="cursor:pointer;font-size:11px;font-weight:700;color:#0095f6">${PREVIEW_FOLLOWING ? 'Following' : 'Follow'}</span>
        </div>
        <div class="sim-scroll" style="background:#fff">
          <div style="position:relative;width:100%;aspect-ratio:4/5;background:#11141c;overflow:hidden">
            ${_renderMediaTag(media, 'width:100%;height:100%;object-fit:cover', true, false)}
          </div>
          ${dotsHtml}
          <div style="padding:7px 12px 14px">
            <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:6px;color:#0f172a">
              <div style="display:flex;gap:13px">
                <svg onclick="togglePreviewLike()" style="cursor:pointer" viewBox="0 0 24 24" width="20" height="20" fill="${PREVIEW_LIKED ? '#ff2e55' : 'none'}" stroke="${PREVIEW_LIKED ? '#ff2e55' : 'currentColor'}" stroke-width="2"><path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z"/></svg>
                <svg onclick="togglePreviewIgComments()" style="cursor:pointer" viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z"/></svg>
                <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2"><line x1="22" y1="2" x2="11" y2="13"/><polygon points="22 2 15 22 11 13 2 9 22 2"/></svg>
              </div>
              <svg onclick="togglePreviewIgSave()" style="cursor:pointer" viewBox="0 0 24 24" width="19" height="19" fill="${PREVIEW_IG_SAVED ? '#0f172a' : 'none'}" stroke="currentColor" stroke-width="2"><path d="M19 21l-7-5-7 5V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z"/></svg>
            </div>
            <div style="font-size:11.5px;font-weight:700;margin-bottom:4px">${PREVIEW_LIKED ? '1,429' : '1,428'} likes</div>
            <div style="font-size:11.8px;line-height:1.45;color:#0f172a;white-space:pre-wrap;word-break:break-word"><strong>${escapeHtml(handle)}</strong> ${_formatCaptionHtml(body || 'Preview Instagram Carousel caption...', 115, true)}</div>
            ${extra ? `<div style="margin-top:8px;padding-top:7px;border-top:1px solid #f1f5f9;font-size:11px;color:#475569;line-height:1.4"><strong style="color:#0f172a">${escapeHtml(handle)}</strong> (First comment): ${escapeHtml(extra)}</div>` : ''}
          </div>
        </div>
        <div class="sim-tabbar light">
          <svg viewBox="0 0 24 24" fill="currentColor"><path d="M10 20v-6h4v6h5v-8h3L12 3 2 12h3v8z"/></svg>
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="3" width="18" height="18" rx="4"/><line x1="12" y1="8" x2="12" y2="16"/><line x1="8" y1="12" x2="16" y2="12"/></svg>
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" onclick="setPreviewMediaMode('video')" style="cursor:pointer"><rect x="3" y="3" width="18" height="18" rx="4"/><polygon points="10 8.5 16 12 10 15.5 10 8.5"/></svg>
          <div onclick="setPreviewMediaMode('grid')" title="查看主页网格" style="cursor:pointer;display:inline-flex">${_buildBrandAvatar(21, true)}</div>
        </div>
        ${homeBar}`;
      return;
    }

    const chrome = _buildDeviceChrome('instagram', !isDesktop, `instagram.com/${handle}/reels`);
    if (isDesktop) {
      screen.innerHTML = `
        ${chrome}
        <div class="sim-scroll" style="background:#fff;padding:12px">
          <div style="border:1px solid #dbdbdb;border-radius:10px;overflow:hidden;background:#fff">
            <div style="display:flex;align-items:center;justify-content:space-between;padding:9px 12px;border-bottom:1px solid #efefef">
              <div style="display:flex;align-items:center;gap:8px">${brandBadge}<strong style="font-size:12.5px">${escapeHtml(handle)}</strong>${_svgVerified()}</div>
              <span onclick="togglePreviewFollow()" style="cursor:pointer;font-size:12px;font-weight:700;color:#0095f6">${PREVIEW_FOLLOWING ? 'Following' : 'Follow'}</span>
            </div>
            <div style="position:relative;aspect-ratio:4/5;background:#000">${_renderMediaTag(media, 'width:100%;height:100%;object-fit:cover')}</div>
            <div style="padding:10px 12px">
              <div style="display:flex;gap:14px;margin-bottom:6px;color:#0f172a">
                <svg onclick="togglePreviewLike()" style="cursor:pointer" viewBox="0 0 24 24" width="19" height="19" fill="${PREVIEW_LIKED ? '#ff2e55' : 'none'}" stroke="${PREVIEW_LIKED ? '#ff2e55' : 'currentColor'}" stroke-width="2"><path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z"/></svg>
                <svg viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z"/></svg>
                <svg viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" stroke-width="2"><line x1="22" y1="2" x2="11" y2="13"/><polygon points="22 2 15 22 11 13 2 9 22 2"/></svg>
              </div>
              <div style="font-size:12px;font-weight:700;margin-bottom:4px">${PREVIEW_LIKED ? '1,429' : '1,428'} likes</div>
              <div style="font-size:12px;line-height:1.5;color:#1e293b"><strong>${escapeHtml(handle)}</strong> ${_formatCaptionHtml(body, 130, true)}</div>
            </div>
          </div>
        </div>`;
      return;
    }

    screen.innerHTML = `
      ${chrome}
      <div class="sim-media-full">
        ${_renderMediaTag(media, 'width:100%;height:100%;object-fit:cover', true, false, 'instagram', true)}
        <div style="position:absolute;inset:0;pointer-events:none;background:linear-gradient(180deg,rgba(0,0,0,0.48) 0%,rgba(0,0,0,0) 20%,rgba(0,0,0,0) 56%,rgba(0,0,0,0.88) 100%)"></div>
        ${PREVIEW_EXPANDED ? `<div class="sim-expand-scrim"></div>` : ''}
        <div style="position:absolute;top:43px;left:15px;right:15px;display:flex;align-items:center;justify-content:space-between;z-index:12;color:#fff;pointer-events:none">
          <span style="font-size:16px;font-weight:800;letter-spacing:-0.3px;text-shadow:0 1px 6px rgba(0,0,0,0.6)">Reels</span>
          ${!media.videoUrl ? `<svg viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" stroke-width="2"><path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z"/><circle cx="12" cy="13" r="4"/></svg>` : ''}
        </div>
        <div class="sim-rail">
          <div class="sim-rail-item ${PREVIEW_LIKED ? 'liked' : ''}" onclick="togglePreviewLike()"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z"/></svg><span>${PREVIEW_LIKED ? '1,429' : '1.4K'}</span></div>
          <div class="sim-rail-item" onclick="togglePreviewIgComments()"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z"/></svg><span>48</span></div>
          <div class="sim-rail-item"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><line x1="22" y1="2" x2="11" y2="13"/><polygon points="22 2 15 22 11 13 2 9 22 2"/></svg><span>126</span></div>
          <div class="sim-rail-item" onclick="togglePreviewIgSave()"><svg viewBox="0 0 24 24" fill="${PREVIEW_IG_SAVED ? '#fff' : 'none'}" stroke="currentColor" stroke-width="2"><path d="M19 21l-7-5-7 5V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z"/></svg></div>
          <div class="sim-disc spinning">${_buildBrandAvatar(22, false)}</div>
        </div>
        <div class="sim-overlay-meta">
          <div class="sim-handle-row">
            ${brandBadge}
            <span class="sim-handle-name">${escapeHtml(handle)}</span>
            ${_svgVerified()}
            <span class="sim-follow-btn ${PREVIEW_FOLLOWING ? 'following' : ''}" onclick="togglePreviewFollow()">${PREVIEW_FOLLOWING ? 'Following' : 'Follow'}</span>
          </div>
          <div class="sim-caption-txt ${PREVIEW_EXPANDED ? 'sim-caption-scroll' : ''}">${_formatCaptionHtml(body || 'Preview Instagram Reels caption here...', 92, false)}</div>
          <div class="sim-audio-pill">
            <svg viewBox="0 0 24 24" width="10" height="10" fill="currentColor"><path d="M9 18V5l12-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="18" cy="16" r="3"/></svg>
            <span>${escapeHtml(handle)} · Original audio</span>
          </div>
        </div>
      </div>
      ${PREVIEW_IG_COMMENTS ? `
        <div class="sim-yt-drawer">
          <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;padding-bottom:6px;border-bottom:1px solid rgba(255,255,255,0.12)">
            <strong style="font-size:12px">Comments · 48</strong>
            <span style="cursor:pointer;font-size:11.5px;opacity:0.75" onclick="togglePreviewIgComments()">Close</span>
          </div>
          <div style="font-size:11.5px;line-height:1.45;color:#f1f5f9;margin-bottom:6px"><strong>${escapeHtml(handle)}</strong> ${escapeHtml(extra || 'Drop your specs or design code below — replies within 1 working day.')}</div>
          <div style="font-size:11.5px;line-height:1.45;color:#cbd5e1"><strong>trade_buyer_eu</strong> Interested in custom sizing &amp; private-label quote via ${escapeHtml(domain)}.</div>
        </div>` : ''}
      <div class="sim-tabbar">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/></svg>
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="3" width="18" height="18" rx="4"/><line x1="12" y1="8" x2="12" y2="16"/><line x1="8" y1="12" x2="16" y2="12"/></svg>
        <svg viewBox="0 0 24 24" fill="currentColor" style="opacity:1"><rect x="3" y="3" width="18" height="18" rx="4" fill="none" stroke="currentColor" stroke-width="2.2"/><polygon points="10 8.5 16 12 10 15.5 10 8.5"/></svg>
        <div onclick="setPreviewMediaMode('grid')" title="查看主页网格" style="cursor:pointer;display:inline-flex">${_buildBrandAvatar(22, false)}</div>
      </div>
      ${homeBar}`;
    return;
  }

  // ==================== 2. YOUTUBE SHORTS ====================
  if (pl.id === 'youtube') {
    const chrome = _buildDeviceChrome('youtube', !isDesktop, `youtube.com/shorts/${handle}`);
    if (isDesktop) {
      screen.innerHTML = `
        ${chrome}
        <div class="sim-scroll" style="background:#0f0f0f;color:#fff;padding:16px">
          <div style="position:relative;aspect-ratio:9/16;max-height:420px;margin:0 auto;border-radius:12px;overflow:hidden;background:#000">${_renderMediaTag(media, 'width:100%;height:100%;object-fit:cover')}</div>
          <div style="margin-top:12px">
            <div style="font-size:14px;font-weight:800;line-height:1.35">${escapeHtml(title || 'YouTube Shorts Title')}</div>
            <div style="display:flex;align-items:center;gap:8px;margin:10px 0">
              ${brandBadge}<strong style="font-size:12.5px">@${escapeHtml(bname)}</strong>
              <span class="sim-sub-btn" style="margin-left:auto">Subscribe</span>
            </div>
            <div style="font-size:12px;color:#cbd5e1;line-height:1.5;background:#1f1f23;padding:10px;border-radius:8px">${_formatCaptionHtml(body, 220, false)}</div>
            ${extra ? `<div style="margin-top:8px;font-size:11.5px;color:#e2e8f0;background:#18181b;border:1px solid #2e2e36;padding:8px 10px;border-radius:8px"><strong style="color:#93c5fd">Pinned by @${escapeHtml(bname)}:</strong> ${escapeHtml(extra)}</div>` : ''}
          </div>
        </div>`;
      return;
    }

    screen.innerHTML = `
      ${chrome}
      <div class="sim-media-full">
        ${_renderMediaTag(media, 'width:100%;height:100%;object-fit:cover', true, false, 'youtube', true)}
        <div style="position:absolute;inset:0;pointer-events:none;background:linear-gradient(180deg,rgba(0,0,0,0.42) 0%,rgba(0,0,0,0) 20%,rgba(0,0,0,0) 58%,rgba(0,0,0,0.88) 100%)"></div>
        <div style="position:absolute;top:43px;left:14px;right:14px;display:flex;align-items:center;justify-content:space-between;z-index:12;color:#fff;pointer-events:none">
          <span style="font-size:15.5px;font-weight:800;display:inline-flex;align-items:center;gap:5px;text-shadow:0 1px 6px rgba(0,0,0,0.6)"><span style="width:17px;height:17px;border-radius:5px;background:#ff0000;display:inline-flex;align-items:center;justify-content:center;font-size:9px">▶</span>Shorts</span>
          <div style="display:flex;align-items:center;gap:14px;filter:drop-shadow(0 1px 4px rgba(0,0,0,0.7))">
            <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.2"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>
            <svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor"><circle cx="12" cy="5" r="1.8"/><circle cx="12" cy="12" r="1.8"/><circle cx="12" cy="19" r="1.8"/></svg>
          </div>
        </div>
        <div class="sim-rail">
          <div class="sim-rail-item" onclick="togglePreviewLike()" style="color:${PREVIEW_LIKED ? '#3ea6ff' : '#fff'}"><svg viewBox="0 0 24 24" fill="currentColor"><path d="M1 21h4V9H1v12zm22-11c0-1.1-.9-2-2-2h-6.31l.95-4.57.03-.32c0-.41-.17-.79-.44-1.06L14.17 1 7.59 7.59C7.22 7.95 7 8.45 7 9v10c0 1.1.9 2 2 2h9c.83 0 1.54-.5 1.84-1.22l3.02-7.05c.09-.23.14-.47.14-.73v-2z"/></svg><span>${PREVIEW_LIKED ? '2,101' : '2.1K'}</span></div>
          <div class="sim-rail-item"><svg viewBox="0 0 24 24" fill="currentColor"><path d="M15 3H6c-.83 0-1.54.5-1.84 1.22l-3.02 7.05c-.09.23-.14.47-.14.73v2c0 1.1.9 2 2 2h6.31l-.95 4.57-.03.32c0 .41.17.79.44 1.06L9.83 23l6.59-6.59c.36-.36.58-.86.58-1.41V5c0-1.1-.9-2-2-2zm4 0v12h4V3h-4z"/></svg><span>Dislike</span></div>
          <div class="sim-rail-item" style="cursor:pointer" onclick="togglePreviewYtDrawer()"><svg viewBox="0 0 24 24" fill="currentColor"><path d="M20 2H4c-1.1 0-2 .9-2 2v18l4-4h14c1.1 0 2-.9 2-2V4c0-1.1-.9-2-2-2z"/></svg><span>64</span></div>
          <div class="sim-rail-item"><svg viewBox="0 0 24 24" fill="currentColor"><path d="M18 16.08c-.76 0-1.44.3-1.96.77L8.91 12.7c.05-.23.09-.46.09-.7s-.04-.47-.09-.7l7.05-4.11c.54.5 1.25.81 2.04.81 1.66 0 3-1.34 3-3s-1.34-3-3-3-3 1.34-3 3c0 .24.04.47.09.7L8.04 9.81C7.5 9.31 6.79 9 6 9c-1.66 0-3 1.34-3 3s1.34 3 3 3c.79 0 1.5-.31 2.04-.81l7.12 4.16c-.05.21-.08.43-.08.65 0 1.61 1.31 2.92 2.92 2.92s2.92-1.31 2.92-2.92c0-1.61-1.31-2.92-2.92-2.92z"/></svg><span>Share</span></div>
          <div class="sim-rail-item"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="17 1 21 5 17 9"/><path d="M3 11V9a4 4 0 0 1 4-4h14"/><polyline points="7 23 3 19 7 15"/><path d="M21 13v2a4 4 0 0 1-4 4H3"/></svg><span>Remix</span></div>
          <div class="sim-disc">${_buildBrandAvatar(22, false)}</div>
        </div>
        <div class="sim-overlay-meta">
          <div style="display:flex;align-items:center;gap:7px;margin-bottom:7px">
            ${brandBadge}
            <strong style="font-size:12px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">@${escapeHtml(ytHandle)}</strong>
            <span class="sim-sub-btn ${PREVIEW_SUBSCRIBED ? 'subscribed' : ''}" onclick="togglePreviewSubscribe()">${PREVIEW_SUBSCRIBED ? 'Subscribed' : 'Subscribe'}</span>
          </div>
          <div style="font-size:12.2px;font-weight:700;line-height:1.35;text-shadow:0 1px 4px rgba(0,0,0,0.8)">${escapeHtml(title || 'YouTube Shorts Title')}</div>
          ${extra ? `<div onclick="togglePreviewYtDrawer()" style="margin-top:8px;cursor:pointer;display:inline-flex;align-items:center;gap:6px;background:rgba(255,255,255,0.16);backdrop-filter:blur(8px);padding:4px 10px;border-radius:999px;font-size:10.5px;font-weight:700">Pinned Comment · Tap to inspect</div>` : ''}
        </div>
        ${!media.videoUrl ? `<div style="position:absolute;left:0;right:0;bottom:0;height:2.5px;background:rgba(255,255,255,0.28)"><div style="width:42%;height:100%;background:#ff0000"></div></div>` : ''}
      </div>
      ${PREVIEW_YT_DRAWER ? `
        <div class="sim-yt-drawer">
          <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;padding-bottom:6px;border-bottom:1px solid rgba(255,255,255,0.12)">
            <strong style="font-size:12.5px">Comments · 64</strong>
            <span style="cursor:pointer;font-size:12px;opacity:0.75" onclick="togglePreviewYtDrawer()">Close</span>
          </div>
          <div style="font-size:10.5px;color:#93c5fd;font-weight:700;margin-bottom:4px">Pinned by @${escapeHtml(bname)}</div>
          <div style="font-size:12px;line-height:1.45;color:#f1f5f9">${escapeHtml(extra || 'No pinned comment yet')}</div>
        </div>` : ''}
      <div class="sim-tabbar">
        <div class="tab-lbl"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/></svg><span>Home</span></div>
        <div class="tab-lbl" style="opacity:1;color:#fff"><svg viewBox="0 0 24 24" fill="currentColor"><polygon points="8 5 19 12 8 19 8 5"/></svg><span>Shorts</span></div>
        <div class="tab-lbl"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="9"/><line x1="12" y1="8" x2="12" y2="16"/><line x1="8" y1="12" x2="16" y2="12"/></svg><span></span></div>
        <div class="tab-lbl"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="7" width="18" height="13" rx="2"/><line x1="7" y1="3" x2="17" y2="3"/></svg><span>Subs</span></div>
        <div class="tab-lbl">${_buildBrandAvatar(20, false)}<span>You</span></div>
      </div>
      ${homeBar}`;
    return;
  }

  // ==================== 3. PINTEREST (TRUE 2:3 PIN DETAIL) ====================
  if (pl.id === 'pinterest') {
    const chrome = _buildDeviceChrome('pinterest', false, `pinterest.com/pin/${handle}`);
    screen.innerHTML = `
      ${chrome}
      <div class="sim-scroll" style="background:#fff;padding:6px 12px 18px">
        <div style="position:relative;width:100%;aspect-ratio:2/3;border-radius:18px;overflow:hidden;background:#11141c;box-shadow:0 6px 20px rgba(15,23,42,0.12)">
          ${media.imgUrl ? `<img src="${media.imgUrl}" style="width:100%;height:100%;object-fit:cover;display:block" />` : `<div style="height:100%;display:flex;align-items:center;justify-content:center;color:#94a3b8">2:3 Pin Preview</div>`}
          <span style="position:absolute;top:10px;right:10px;width:28px;height:28px;border-radius:50%;background:rgba(15,23,42,0.48);backdrop-filter:blur(6px);display:inline-flex;align-items:center;justify-content:center;color:#fff;font-size:12px;font-weight:700">···</span>
        </div>
        <div style="display:flex;align-items:center;justify-content:space-between;margin:11px 2px 10px">
          <div style="display:flex;align-items:center;gap:12px;color:#0f172a">
            <span onclick="togglePreviewPinLike()" style="cursor:pointer;display:inline-flex;align-items:center;gap:4px;font-size:12px;font-weight:700;color:${PREVIEW_PIN_LIKED ? '#E60023' : '#0f172a'}"><svg viewBox="0 0 24 24" width="18" height="18" fill="${PREVIEW_PIN_LIKED ? '#E60023' : 'none'}" stroke="${PREVIEW_PIN_LIKED ? '#E60023' : 'currentColor'}" stroke-width="2"><path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z"/></svg>${PREVIEW_PIN_LIKED ? '185' : '184'}</span>
            <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z"/></svg>
            <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2"><circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><line x1="8.59" y1="13.51" x2="15.42" y2="17.49"/><line x1="15.41" y1="6.51" x2="8.59" y2="10.49"/></svg>
          </div>
          <div style="display:flex;gap:6px">
            <span style="background:#efefef;color:#0f172a;padding:7px 13px;border-radius:999px;font-size:12px;font-weight:800">Visit</span>
            <span onclick="togglePreviewPinSave()" style="cursor:pointer;background:${PREVIEW_PIN_SAVED ? '#0f172a' : '#E60023'};color:#fff;padding:7px 16px;border-radius:999px;font-size:12px;font-weight:800">${PREVIEW_PIN_SAVED ? 'Saved' : 'Save'}</span>
          </div>
        </div>
        <div style="padding:0 2px">
          <div class="sim-pin-board-pill">Board · ${escapeHtml(pinBoard)}</div>
          <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:9px">
            <div style="display:flex;align-items:center;gap:8px">
              ${brandBadge}
              <div><strong style="font-size:12.5px;display:block;line-height:1.2">${escapeHtml(bname)}</strong><span style="font-size:10.5px;color:#64748b">${escapeHtml(domain)}</span></div>
            </div>
            <span onclick="togglePreviewFollow()" style="cursor:pointer;background:${PREVIEW_FOLLOWING ? '#0f172a' : '#f1f5f9'};color:${PREVIEW_FOLLOWING ? '#fff' : '#0f172a'};padding:5px 12px;border-radius:999px;font-size:11.5px;font-weight:700">${PREVIEW_FOLLOWING ? 'Following' : 'Follow'}</span>
          </div>
          <div style="font-size:14.5px;font-weight:800;line-height:1.3;color:#0f172a;margin-bottom:5px">${escapeHtml(title || 'Pinterest Pin Title')}</div>
          <div style="font-size:12px;line-height:1.5;color:#475569">${_formatCaptionHtml(body, 180, true)}</div>
        </div>
      </div>
      ${!isDesktop ? `
        <div class="sim-tabbar light">
          <svg viewBox="0 0 24 24" fill="currentColor"><path d="M10 20v-6h4v6h5v-8h3L12 3 2 12h3v8z"/></svg>
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/></svg>
          <div style="display:inline-flex">${_buildBrandAvatar(22, true)}</div>
        </div>${homeBar}` : ''}`;
    return;
  }

  // ==================== 4. FACEBOOK FEED (100% NATIVE iOS APP WITH BOTTOM TAB BAR) ====================
  if (pl.id === 'facebook') {
    const chrome = _buildDeviceChrome('facebook', false, `facebook.com/${handle}`);
    screen.innerHTML = `
      ${chrome}
      <div style="padding:7px 14px;border-bottom:1px solid #e4e6eb;display:flex;align-items:center;justify-content:space-between;background:#fff;flex-shrink:0">
        <strong style="color:#1877F2;font-size:19px;font-weight:900;letter-spacing:-0.8px">facebook</strong>
        <div style="display:flex;gap:7px;color:#050505">
          <span style="width:27px;height:27px;border-radius:50%;background:#f0f2f5;display:inline-flex;align-items:center;justify-content:center"><svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2.4"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg></span>
          <span style="width:27px;height:27px;border-radius:50%;background:#f0f2f5;display:inline-flex;align-items:center;justify-content:center"><svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2.2"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg></span>
          <span style="width:27px;height:27px;border-radius:50%;background:#f0f2f5;display:inline-flex;align-items:center;justify-content:center"><svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2.2"><path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z"/></svg></span>
        </div>
      </div>
      <div class="sim-scroll" style="background:#fff;padding-bottom:6px">
        <div style="padding:10px 13px 8px">
          <div style="display:flex;align-items:center;gap:9px;margin-bottom:7px">
            ${brandBadge}
            <div style="flex:1;min-width:0">
              <div style="display:flex;align-items:center;gap:4px"><strong style="font-size:12.5px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${escapeHtml(bname)}</strong>${_svgVerified('#1877F2')}</div>
              <div style="font-size:10.5px;color:#65676b;display:flex;align-items:center;gap:4px">Just now · <svg viewBox="0 0 24 24" width="10.5" height="10.5" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"/><line x1="2" y1="12" x2="22" y2="12"/><path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"/></svg></div>
            </div>
            <span style="color:#65676b;font-weight:900;font-size:13px">···</span>
          </div>
          <div style="font-size:12px;line-height:1.45;color:#050505;white-space:pre-wrap;word-break:break-word">${_formatCaptionHtml(body, 145, true)}</div>
        </div>
        <div class="sim-feed-media">${_renderMediaTag(media, 'width:100%;height:100%;object-fit:cover', true, false, 'facebook', false)}</div>
        <div style="padding:8px 13px;display:flex;justify-content:space-between;align-items:center;font-size:11px;color:#65676b;border-bottom:1px solid #e4e6eb">
          <span style="display:inline-flex;align-items:center;gap:5px"><span style="width:16px;height:16px;border-radius:50%;background:#1877F2;color:#fff;display:inline-flex;align-items:center;justify-content:center"><svg viewBox="0 0 24 24" width="10" height="10" fill="currentColor"><path d="M1 21h4V9H1v12zm22-11c0-1.1-.9-2-2-2h-6.31l.95-4.57.03-.32c0-.41-.17-.79-.44-1.06L14.17 1 7.59 7.59C7.22 7.95 7 8.45 7 9v10c0 1.1.9 2 2 2h9c.83 0 1.54-.5 1.84-1.22l3.02-7.05c.09-.23.14-.47.14-.73v-2z"/></svg></span>${PREVIEW_LIKED ? '143' : '142'}</span>
          <span>19 comments · 27 shares</span>
        </div>
        <div class="sim-fb-actions">
          <div class="sim-fb-act-btn ${PREVIEW_LIKED ? 'liked' : ''}" onclick="togglePreviewLike()">
            <svg viewBox="0 0 24 24" width="15" height="15" fill="${PREVIEW_LIKED ? '#1877F2' : 'none'}" stroke="currentColor" stroke-width="2"><path d="M14 9V5a3 3 0 0 0-3-3l-4 9v11h11.28a2 2 0 0 0 2-1.7l1.38-9a2 2 0 0 0-2-2.3zM7 22H4a2 2 0 0 1-2-2v-7a2 2 0 0 1 2-2h3"/></svg>
            <span>Like</span>
          </div>
          <div class="sim-fb-act-btn">
            <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z"/></svg>
            <span>Comment</span>
          </div>
          <div class="sim-fb-act-btn">
            <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2"><polyline points="15 14 20 9 15 4"/><path d="M4 20v-7a4 4 0 0 1 4-4h12"/></svg>
            <span>Share</span>
          </div>
        </div>
      </div>
      ${!isDesktop ? `
        <div class="sim-tabbar light">
          <div class="tab-lbl" style="opacity:1;color:#1877F2"><svg viewBox="0 0 24 24" fill="currentColor"><path d="M10 20v-6h4v6h5v-8h3L12 3 2 12h3v8z"/></svg><span>Home</span></div>
          <div class="tab-lbl"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="2" y="4" width="20" height="16" rx="3"/><polygon points="10 9 15 12 10 15 10 9"/></svg><span>Video</span></div>
          <div class="tab-lbl"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.87"/></svg><span>Friends</span></div>
          <div class="tab-lbl"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M13.73 21a2 2 0 0 1-3.46 0"/></svg><span>Alerts</span></div>
          <div class="tab-lbl"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><line x1="3" y1="6" x2="21" y2="6"/><line x1="3" y1="12" x2="21" y2="12"/><line x1="3" y1="18" x2="21" y2="18"/></svg><span>Menu</span></div>
        </div>${homeBar}` : ''}`;
    return;
  }

  // ==================== 5. THREADS (AUTHENTIC HORIZONTAL PEEK FILMSTRIP) ====================
  if (pl.id === 'threads') {
    const chrome = _buildDeviceChrome('threads', false, `threads.net/@${handle}`);
    const thSlides = media.slides || [];
    const thIdx = media.slideIdx || 0;
    const nextSlide = thSlides.length > 1 ? thSlides[(thIdx + 1) % thSlides.length] : null;
    const thMediaHtml = thSlides.length > 1
      ? `<div class="sim-th-strip" id="simSwipeStage" title="拖动或点击右侧预览图滑看多图">
           <div class="sim-th-card" id="simSwipeTrack">
             <img src="${thSlides[thIdx].url}" draggable="false" />
             <span class="sim-carousel-badge">${thIdx + 1}/${thSlides.length}</span>
           </div>
           ${nextSlide ? `<div class="sim-th-card peek" onclick="stepPreviewSlide(1)" title="点击查看下一张"><img src="${nextSlide.url}" draggable="false" /></div>` : ''}
         </div>
         <div class="sim-dots" style="padding:0 0 8px;justify-content:flex-start">${thSlides.map((_, i) => `<span class="sim-dot ${i === thIdx ? 'active' : ''}" onclick="jumpPreviewSlide(${i})"></span>`).join('')}</div>`
      : `<div style="position:relative;width:100%;aspect-ratio:4/5;border-radius:12px;overflow:hidden;border:1px solid #e2e8f0;background:#111;margin-bottom:10px">${_renderMediaTag(media, 'width:100%;height:100%;object-fit:cover;display:block', false, false)}</div>`;

    screen.innerHTML = `
      ${chrome}
      <div style="padding:7px 0 9px;text-align:center;border-bottom:1px solid #f1f5f9;background:#fff;flex-shrink:0">
        <span style="font-size:21px;font-weight:900;letter-spacing:-1px">@</span>
      </div>
      <div class="sim-scroll" style="background:#fff;padding:12px 13px 16px">
        <div style="display:grid;grid-template-columns:32px 1fr;gap:9px">
          <div style="display:flex;flex-direction:column;align-items:center">
            ${brandBadge}
            <div style="width:2px;flex:1;background:#e2e8f0;margin:8px 0;border-radius:2px;min-height:90px"></div>
            <div style="width:15px;height:15px;border-radius:50%;background:#e2e8f0;border:2px solid #fff"></div>
          </div>
          <div style="min-width:0">
            <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:4px">
              <div style="display:flex;align-items:center;gap:4px"><strong style="font-size:12.5px">${escapeHtml(handle)}</strong>${_svgVerified('#0095f6')}</div>
              <span style="font-size:11px;color:#94a3b8">2m ···</span>
            </div>
            <div style="font-size:12.3px;line-height:1.48;color:#0f172a;white-space:pre-wrap;word-break:break-word;margin-bottom:9px">${_formatCaptionHtml(body, 320, true)}</div>
            ${thMediaHtml}
            <div style="display:flex;gap:16px;color:#0f172a;margin-bottom:7px">
              <svg onclick="togglePreviewLike()" style="cursor:pointer" viewBox="0 0 24 24" width="18" height="18" fill="${PREVIEW_LIKED ? '#ff2e55' : 'none'}" stroke="${PREVIEW_LIKED ? '#ff2e55' : 'currentColor'}" stroke-width="2"><path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z"/></svg>
              <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z"/></svg>
              <svg onclick="togglePreviewThRepost()" style="cursor:pointer;color:${PREVIEW_TH_REPOSTED ? '#16a34a' : 'inherit'}" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2"><polyline points="17 1 21 5 17 9"/><path d="M3 11V9a4 4 0 0 1 4-4h14"/><polyline points="7 23 3 19 7 15"/><path d="M21 13v2a4 4 0 0 1-4 4H3"/></svg>
              <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2"><line x1="22" y1="2" x2="11" y2="13"/><polygon points="22 2 15 22 11 13 2 9 22 2"/></svg>
            </div>
            <div style="font-size:11px;color:#94a3b8;padding-bottom:10px">14 replies · ${PREVIEW_LIKED ? '90' : '89'} likes</div>
          </div>
        </div>
      </div>
      ${!isDesktop ? `
        <div class="sim-tabbar light">
          <svg viewBox="0 0 24 24" fill="currentColor"><path d="M10 20v-6h4v6h5v-8h3L12 3 2 12h3v8z"/></svg>
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/></svg>
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z"/></svg>
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/></svg>
        </div>${homeBar}` : ''}`;
    return;
  }

  // ==================== 6. WHATSAPP STATUS (LIVE VIDEO-SYNCED TOP PROGRESS BAR) ====================
  const chrome = _buildDeviceChrome('whatsapp', !isDesktop, `web.whatsapp.com/status`);
  screen.innerHTML = `
    ${chrome}
    <div class="sim-media-full" style="${isDesktop ? 'min-height:560px' : ''}">
      ${_renderMediaTag(media, 'width:100%;height:100%;object-fit:cover', true, false, 'whatsapp', true)}
      <div style="position:absolute;inset:0;pointer-events:none;background:linear-gradient(180deg,rgba(0,0,0,0.56) 0%,rgba(0,0,0,0) 22%,rgba(0,0,0,0) 68%,rgba(0,0,0,0.84) 100%)"></div>
      <div style="position:absolute;top:${isDesktop ? '14px' : '45px'};left:11px;right:11px;display:flex;gap:4px;z-index:12;pointer-events:none">
        <div style="flex:1;height:2.5px;background:rgba(255,255,255,0.34);border-radius:99px;overflow:hidden"><div id="simWaProgFill" style="width:0%;height:100%;background:#fff;border-radius:99px;transition:width .12s linear"></div></div>
        <div style="flex:1;height:2.5px;background:rgba(255,255,255,0.34);border-radius:99px"></div>
      </div>
      <div style="position:absolute;top:${isDesktop ? '25px' : '56px'};left:10px;right:12px;display:flex;align-items:center;justify-content:space-between;z-index:12;color:#fff;pointer-events:none">
        <div style="display:flex;align-items:center;gap:8px">
          <span style="font-size:19px;font-weight:400;line-height:1;opacity:0.92">‹</span>
          ${brandBadge}
          <div><strong style="font-size:12px;display:block;line-height:1.2">${escapeHtml(bname)}</strong><span style="font-size:10px;opacity:0.82">Today, 09:41</span></div>
        </div>
        <span style="font-size:14px;font-weight:800;letter-spacing:1px;opacity:0.92">···</span>
      </div>
      <div style="position:absolute;left:13px;right:13px;bottom:48px;z-index:12;background:rgba(0,0,0,0.56);backdrop-filter:blur(8px);padding:9px 13px;border-radius:10px;font-size:12px;line-height:1.45;text-align:center;color:#fff;pointer-events:none">
        ${escapeHtml(body || 'WhatsApp 12s Status caption preview')}
      </div>
      <div style="position:absolute;left:0;right:0;bottom:19px;text-align:center;font-size:11px;font-weight:700;color:rgba(255,255,255,0.88);z-index:12;pointer-events:none">⌃ Reply</div>
    </div>
    ${!isDesktop ? homeBar : ''}`;
}

function renderComplianceRadar() {
  const c = CURRENT_PROJECT?.copy || {};
  const allText = [c.ig_caption, c.fb_caption, c.yt_title, c.yt_desc, c.pin_title, c.pin_desc, c.th_caption, c.wa_caption].join(' ');
  const forbiddenDisclaimers = ['not a factory photo', 'ai product illustration', 'not actual production footage', 'process illustration', 'illustrative visual', 'not an actual'];
  const badDisc = forbiddenDisclaimers.filter(t => allText.toLowerCase().includes(t));

  const exclTerms = (ACTIVE_BRAND?.exclusions || '').split(/[,，;；]/).map(s => s.trim().toLowerCase()).filter(s => s.length >= 2);
  const badExcl = exclTerms.filter(t => allText.toLowerCase().includes(t));

  const hasEmoji = /[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u.test(allText);
  const thOver = (c.th_caption || '').length > 500;
  const hasUtm = /utm_source=/i.test(c.fb_caption || '') || /utm_source=/i.test(c.yt_desc || '') || /utm_source=/i.test(c.pin_link || '');
  const hasVideo = !!(CURRENT_PROJECT?.outputs?.video_report?.main_9x16?.file) || (CURRENT_PROJECT?.timeline_clips || []).some(x => x.type === 'video');

  const items = [
    { ok: badDisc.length === 0, txt: badDisc.length === 0 ? '零自曝免责词' : `命中免责词：${badDisc[0]}` },
    { ok: badExcl.length === 0, txt: badExcl.length === 0 ? '零品牌红线禁词' : `命中红线词：${badExcl[0]}` },
    { ok: !hasEmoji, txt: !hasEmoji ? '零 Emoji 纯净体' : '检测到 Emoji 需清除' },
    { ok: !thOver, txt: !thOver ? '各平台字数合规' : 'Threads 超 500 字' },
    { ok: hasUtm, txt: hasUtm ? 'UTM 追踪链接完整' : '待补全 UTM 链接' },
    { ok: hasVideo, txt: hasVideo ? '实拍视频素材就绪' : '待添加/合成视频' },
  ];
  const passed = items.filter(x => x.ok).length;
  const score = Math.round((passed / items.length) * 100);
  const ring = document.getElementById('complianceRing');
  const arc = document.getElementById('complianceRingArc');
  const scoreTxt = document.getElementById('complianceScoreTxt');
  const scoreSub = document.getElementById('complianceScoreSub');
  if (ring && arc && scoreTxt) {
    const circ = 100.53;
    arc.setAttribute('stroke-dashoffset', (circ * (1 - score / 100)).toFixed(2));
    scoreTxt.textContent = String(score);
    ring.classList.toggle('warn', score >= 65 && score < 100);
    ring.classList.toggle('bad', score < 65);
    if (scoreSub) {
      scoreSub.textContent = score === 100 ? '6/6 全项通过 · 可直接交付' : `已通过 ${passed}/${items.length} 项 · 请补齐高亮提醒`;
    }
  }
  document.getElementById('complianceRadar').innerHTML = items.map(it =>
    `<span class="radar-pill ${it.ok ? 'ok' : 'warn'}">${it.ok ? '✓' : '!'} ${escapeHtml(it.txt)}</span>`
  ).join('');
}

async function copyActivePlatformText() {
  const pl = PLATFORM_DEFS.find(x => x.id === ACTIVE_COMPOSER_PLAT) || PLATFORM_DEFS[0];
  const c = CURRENT_PROJECT?.copy || {};
  const parts = [];
  if (pl.titleKey && c[pl.titleKey]) parts.push(c[pl.titleKey]);
  if (c[pl.bodyKey]) parts.push(c[pl.bodyKey]);
  if (pl.extraKey && c[pl.extraKey]) parts.push(`\n[Pinned Comment]\n${c[pl.extraKey]}`);
  await copyRaw(parts.join('\n\n'));
}

async function rewriteActivePlatform(action) {
  if (!CURRENT_PROJECT) return;
  const pl = PLATFORM_DEFS.find(x => x.id === ACTIVE_COMPOSER_PLAT) || PLATFORM_DEFS[0];
  await saveCurrentProject(true);
  toast(`AI 正在精修 ${pl.name} 文案...`);
  try {
    const res = await api(`/api/projects/${CURRENT_PROJECT.id}/rewrite_field`, {
      method: 'POST', body: JSON.stringify({ field_key: pl.bodyKey, action }),
    });
    CURRENT_PROJECT.copy[pl.bodyKey] = res.text;
    setVal(`c_${pl.bodyKey}`, res.text);
    renderComposerUI();
    markDirty(false);
    toast(`${pl.name} 文案已精修完成`);
  } catch (e) {
    alert(`单平台精修失败：${e.message}`);
  }
}

async function generateCopyWithAI() {
  if (!CURRENT_PROJECT) return;
  await saveCurrentProject(true);
  const btn = document.getElementById('btnGenCopy');
  btn.disabled = true; btn.textContent = 'AI 撰稿中...';
  try {
    const res = await api(`/api/projects/${CURRENT_PROJECT.id}/generate_copy`, { method: 'POST', body: JSON.stringify({}) });
    CURRENT_PROJECT.copy = res.copy;
    bindProjectToForm();
    markDirty(false);
    toast('全平台英文文案已生成完毕');
  } catch (e) {
    alert(`文案生成失败：${e.message}`);
  } finally {
    btn.disabled = false; btn.textContent = 'AI 一键生成全平台初稿';
  }
}

async function generateVoiceoverWithAI() {
  if (!CURRENT_PROJECT) return;
  await saveCurrentProject(true);
  const btn = document.getElementById('btnGenVoScript');
  btn.disabled = true; btn.textContent = 'AI 正在写解说词...';
  try {
    const res = await api(`/api/projects/${CURRENT_PROJECT.id}/generate_vo_script`, { method: 'POST', body: JSON.stringify({}) });
    const lines = res.lines || [];
    CURRENT_PROJECT.voiceover_lines = lines;
    (CURRENT_PROJECT.timeline_clips || []).forEach((c, i) => { if (lines[i]) c.vo_line = lines[i]; });
    setVal('v3VoiceLines', lines.join('\n'));
    renderTimeline();
    toast(`已生成 ${lines.length} 句美式纪录片解说词并绑定到镜头`);
  } catch (e) {
    alert(`解说词生成失败：${e.message}`);
  } finally {
    btn.disabled = false; btn.textContent = 'AI 一键写逐镜解说词';
  }
}

// ==================== LIVE WYSIWYG CANVAS ====================
function onFocusSliderChange() {
  document.getElementById('lblFocusX').textContent = `${getVal('vp_x')}%`;
  document.getElementById('lblFocusY').textContent = `${getVal('vp_y')}%`;
  scheduleLivePreview();
}

function selectPreviewSlot(slot) {
  ACTIVE_PREVIEW_SLOT = slot;
  document.querySelectorAll('.slot-pill').forEach(el => el.classList.toggle('active', el.dataset.slot === slot));
  refreshLiveCanvas();
}

function scheduleLivePreview() {
  clearTimeout(PREVIEW_TIMER);
  PREVIEW_TIMER = setTimeout(refreshLiveCanvas, 180);
}

async function refreshLiveCanvas() {
  if (!CURRENT_PROJECT) return;
  pullFormIntoProject();
  const res = await api('/api/preview_html', {
    method: 'POST',
    body: JSON.stringify({ project: CURRENT_PROJECT, slot: ACTIVE_PREVIEW_SLOT }),
  });
  const vp = document.getElementById('liveViewport');
  const frame = document.getElementById('liveCanvasFrame');
  const scale = Math.min(408 / res.width, 560 / res.height);
  vp.style.width = `${Math.round(res.width * scale)}px`;
  vp.style.height = `${Math.round(res.height * scale)}px`;
  frame.style.width = `${res.width}px`;
  frame.style.height = `${res.height}px`;
  frame.style.transform = `scale(${scale})`;
  frame.srcdoc = res.html;
  const ratioMap = { cover_9x16: '9:16', pin_2x3: '2:3', post_4x5: '4:5', cover_16x9: '16:9' };
  const specBadge = document.getElementById('darkroomSpecBadge');
  if (specBadge) specBadge.textContent = `${res.width}×${res.height} · ${ratioMap[ACTIVE_PREVIEW_SLOT] || 'PRO'}`;
  toggleLiveGuides();
}

function toggleLiveGuides() {
  const is916 = ACTIVE_PREVIEW_SLOT === 'cover_9x16';
  document.getElementById('liveIgGuide').classList.toggle('on', is916 && document.getElementById('chkIgGrid').checked);
  document.getElementById('liveSafeGuide').classList.toggle('on', is916 && document.getElementById('chkSafeBot').checked);
}

function renderStudioPools() {
  const list = CURRENT_PROJECT?.i2i_images || [];
  document.getElementById('studioImagePool').innerHTML = list.map((img, i) => `
    <div style="border:1px solid var(--border);border-radius:9px;overflow:hidden;background:#fff">
      <img src="${fileUrl(img.abs_path)}" style="width:100%;height:142px;object-fit:cover;display:block;background:#11141c" />
      <div style="padding:7px 9px 2px;font-size:12px;font-weight:700">${escapeHtml(img.label)}</div>
      <div style="padding:6px 9px 9px;display:flex;flex-wrap:wrap;gap:4px">
        <button class="btn btn-soft btn-xs" onclick="assignPick('cover_bg', ${i})">设封面</button>
        <button class="btn btn-soft btn-xs" onclick="assignPick('pin_bg', ${i})">设图钉</button>
        <button class="btn btn-soft btn-xs" onclick="assignPick('post45_bg', ${i})">设4:5</button>
        <button class="btn btn-ghost btn-xs" onclick="removeI2I(${i})">删</button>
      </div>
    </div>
  `).join('') || '<div class="muted" style="grid-column:1/-1;padding:12px">暂无精修底图，前往「素材与镜头库」点击图片局部去标或上传实拍图。</div>';
}

async function assignPick(slot, idx) {
  const img = CURRENT_PROJECT.i2i_images[idx];
  if (!img) return;
  CURRENT_PROJECT.visual_picks[slot] = img.abs_path;
  if (slot === 'post45_bg') CURRENT_PROJECT.visual_picks.yt169_right = img.abs_path;
  await saveCurrentProject(true);
  refreshLiveCanvas();
  renderComposerUI();
  toast('已绑定底图并刷新预览');
}

async function removeI2I(idx) {
  CURRENT_PROJECT.i2i_images.splice(idx, 1);
  await saveCurrentProject(true);
  renderStudioPools();
}

// ==================== TIMELINE WITH THUMBNAIL & PER-CLIP VOICEOVER ====================
function renderNleVisualTrack(clips, total) {
  const ruler = document.getElementById('nleRuler');
  const vLane = document.getElementById('nleVideoLane');
  const aLane = document.getElementById('nleAudioLane');
  const sLane = document.getElementById('nleSubLane');
  if (!ruler || !vLane || !aLane || !sLane) return;

  const outroSec = 3.2;
  const totalWithOutro = Math.max(1, total + (clips.length ? outroSec : 0));
  const ticks = 6;
  ruler.innerHTML = Array.from({ length: ticks + 1 }, (_, i) => {
    const sec = (totalWithOutro / ticks) * i;
    return `<span>${sec.toFixed(1)}s</span>`;
  }).join('');

  if (!clips.length) {
    vLane.innerHTML = `<div style="flex:1;display:flex;align-items:center;justify-content:center;font-size:11px;color:#64748b">待插入干净视频镜头 · V1 主画面轨</div>`;
    aLane.innerHTML = `<div style="flex:1;display:flex;align-items:center;justify-content:center;font-size:10.5px;color:#64748b">美式神经旁白 + 行业立体声环境铺底 (-16 LUFS)</div>`;
    sLane.innerHTML = `<div style="flex:1;display:flex;align-items:center;justify-content:center;font-size:10.5px;color:#64748b">ASS 单行安全区字幕轨（自动避开收尾）</div>`;
    return;
  }

  const voLines = (CURRENT_PROJECT?.voiceover_lines || []);
  vLane.innerHTML = clips.map((c, i) => {
    const w = Math.max(8, ((parseFloat(c.duration || 3) / totalWithOutro) * 100));
    return `
      <div class="nle-v-block" style="flex:${w.toFixed(2)} 1 0" title="#${i + 1} ${escapeAttr(c.label || '')} (${c.duration}s)" onclick="scrollToClipCard(${i})">
        <img src="${thumbUrl(c.abs_path)}" loading="lazy" />
        <span>#${i + 1} · ${escapeHtml(c.step_title || c.label || `${c.duration}s`)}</span>
      </div>`;
  }).join('') + `<div class="nle-v-block" style="flex:${((outroSec / totalWithOutro) * 100).toFixed(2)} 1 0;background:linear-gradient(135deg,#0f172a,var(--accent));display:flex;align-items:center;justify-content:center"><span style="position:static;text-align:center">OUTRO</span></div>`;

  aLane.innerHTML = clips.map((c, i) => {
    const dur = parseFloat(c.duration || 3);
    const w = Math.max(8, (dur / totalWithOutro) * 100);
    const bars = Array.from({ length: Math.max(6, Math.min(22, Math.round(dur * 3.5))) }, (_, bi) => {
      const h = 4 + ((i * 7 + bi * 13) % 13);
      return `<i class="nle-wave-bar" style="height:${h}px"></i>`;
    }).join('');
    return `<div class="nle-a-block" style="flex:${w.toFixed(2)} 1 0" title="VO #${i + 1}: ${escapeAttr(c.vo_line || voLines[i] || '待配音')}">${bars}</div>`;
  }).join('') + `<div class="nle-a-block" style="flex:${((outroSec / totalWithOutro) * 100).toFixed(2)} 1 0;background:rgba(var(--accent-rgb),0.22);border-color:rgba(var(--accent-rgb),0.5);justify-content:center;font-size:9px;color:#fff;font-weight:800;white-space:nowrap">OUTRO BGM</div>`;

  sLane.innerHTML = clips.map((c, i) => {
    const w = Math.max(8, ((parseFloat(c.duration || 3) / totalWithOutro) * 100));
    const sub = (c.vo_line || voLines[i] || c.step_title || `Clip ${i + 1}`).slice(0, 26);
    return `<div class="nle-s-block" style="flex:${w.toFixed(2)} 1 0" title="${escapeAttr(c.vo_line || voLines[i] || '')}">${escapeHtml(sub)}</div>`;
  }).join('') + `<div class="nle-s-block outro" style="flex:${((outroSec / totalWithOutro) * 100).toFixed(2)} 1 0;justify-content:center">0 字幕防串入</div>`;
}

function scrollToClipCard(idx) {
  const rows = document.querySelectorAll('#timelineList .clip-row');
  const el = rows[idx];
  if (!el) return;
  el.scrollIntoView({ behavior: 'smooth', block: 'center' });
  el.style.borderColor = 'var(--accent)';
  setTimeout(() => { el.style.borderColor = ''; }, 1100);
}

function renderTimeline() {
  const clips = CURRENT_PROJECT?.timeline_clips || [];
  const total = clips.reduce((a, c) => a + parseFloat(c.duration || 0), 0);
  document.getElementById('timelineTotalDur').textContent = `共 ${clips.length} 段 · ${total.toFixed(1)} 秒`;
  renderNleVisualTrack(clips, total);
  document.getElementById('timelineList').innerHTML = clips.map((c, i) => `
    <div class="clip-row ${c.type === 'image' ? 'img-clip' : ''}">
      <div class="clip-layout">
        <img class="clip-thumb" src="${thumbUrl(c.abs_path)}" />
        <div>
          <div class="clip-top">
            <strong style="font-size:13px">#${i + 1} · ${escapeHtml(c.label || '')}</strong>
            <div style="display:flex;gap:4px">
              <button class="btn btn-ghost btn-xs" onclick="moveClip(${i}, -1)">上移</button>
              <button class="btn btn-ghost btn-xs" onclick="moveClip(${i}, 1)">下移</button>
              <button class="btn btn-ghost btn-xs" onclick="delClip(${i})">删</button>
            </div>
          </div>
          <div class="clip-inputs">
            ${c.type === 'video' ? `<input type="number" step="0.1" value="${c.start}" title="起点秒" onchange="editClip(${i},'start',parseFloat(this.value))" />` : `<input type="text" value="微推动效" disabled />`}
            ${c.type === 'video' ? `<input type="number" step="0.1" value="${c.end}" title="终点秒" onchange="editClip(${i},'end',parseFloat(this.value))" />` : `<input type="text" value="自动缩放" disabled />`}
            <input type="number" step="0.1" value="${c.duration}" title="时长(秒)" onchange="editClip(${i},'duration',parseFloat(this.value))" />
            <select onchange="editClip(${i},'focus',this.value)">
              <option value="center" ${c.focus==='center'?'selected':''}>居中主体</option>
              <option value="left" ${c.focus==='left'?'selected':''}>偏左主体</option>
              <option value="right" ${c.focus==='right'?'selected':''}>偏右主体</option>
            </select>
          </div>
          <div class="clip-texts">
            <input type="text" value="${escapeAttr(c.step_title || '')}" placeholder="左上角工序大词（如 01 / CASTING）" onchange="editClip(${i},'step_title',this.value)" />
            <input type="text" value="${escapeAttr(c.step_sub || '')}" placeholder="副说明" onchange="editClip(${i},'step_sub',this.value)" />
          </div>
          <input type="text" class="clip-vo-input" value="${escapeAttr(c.vo_line || '')}" placeholder="本镜头英文配音解说词（用于 V3 广播级出片与卡点字幕）" onchange="editClipVo(${i}, this.value)" />
        </div>
      </div>
    </div>
  `).join('') || '<div class="muted" style="padding:18px;text-align:center;border:1px dashed var(--border);border-radius:9px">时间轴为空。从右侧「零商标干净镜头库」一键插入，或去素材库截取新镜头。</div>';
}

function editClip(i, k, v) { CURRENT_PROJECT.timeline_clips[i][k] = v; markDirty(true); renderTimeline(); }
function editClipVo(i, v) {
  CURRENT_PROJECT.timeline_clips[i].vo_line = v;
  const lines = CURRENT_PROJECT.timeline_clips.map(c => (c.vo_line || '').trim()).filter(Boolean);
  CURRENT_PROJECT.voiceover_lines = lines;
  setVal('v3VoiceLines', lines.join('\n'));
  markDirty(true);
}
function moveClip(i, d) {
  const a = CURRENT_PROJECT.timeline_clips; const j = i + d;
  if (j < 0 || j >= a.length) return;
  [a[i], a[j]] = [a[j], a[i]]; markDirty(true); renderTimeline();
}
function delClip(i) { CURRENT_PROJECT.timeline_clips.splice(i, 1); markDirty(true); renderTimeline(); }

// ==================== ASSETS, DRAG-UPLOAD & VERIFIED CLIPS ====================
async function loadVault(page = 1) {
  VAULT_PAGE = page;
  const sku = document.getElementById('v_sku').value || 'ALL';
  const mt = document.getElementById('v_type').value || 'all';
  const sc = document.getElementById('v_scope').value || 'all';
  const q = document.getElementById('v_q').value || '';
  const data = await api(`/api/vault?brand_id=${encodeURIComponent(ACTIVE_BRAND.id)}&sku_code=${encodeURIComponent(sku)}&media_type=${encodeURIComponent(mt)}&source_scope=${encodeURIComponent(sc)}&q=${encodeURIComponent(q)}&page=${page}&page_size=25`);
  const maxPage = Math.max(1, Math.ceil(data.total / data.page_size));
  document.getElementById('vaultPageInfo').textContent = `共 ${data.total} 条 · 第 ${page} / ${maxPage} 页`;
  document.getElementById('btnPrevPage').disabled = page <= 1;
  document.getElementById('btnNextPage').disabled = page >= maxPage;

  document.getElementById('vaultGrid').innerHTML = data.items.map(it => {
    const isImg = it.media_type === 'image';
    const isSel = isImg && SELECTED_VAULT_PATHS.has(it.abs_path);
    const encP = encodeURIComponent(it.abs_path);
    return `
    <div class="asset-card ${isSel ? 'selected' : ''}" onclick="onVaultClick('${encP}','${it.media_type}','${encodeURIComponent(it.file_name)}')">
      <div class="asset-thumb">
        <span class="asset-badge ${it.media_type === 'video' ? 'video' : ''}">${it.media_type === 'video' ? '视频' : '图片'}</span>
        ${isImg ? `<label class="asset-chk-wrap" title="勾选以批量一键去标净化" onclick="event.stopPropagation()"><input type="checkbox" ${isSel ? 'checked' : ''} onchange="toggleVaultSelect('${encP}', this.checked)" /></label>` : ''}
        ${it.is_upload ? '<span class="asset-badge upload">已采集/上传</span>' : ''}
        <img loading="lazy" src="${thumbUrl(it.abs_path)}" alt="${escapeHtml(it.file_name)}" />
      </div>
      <div class="asset-name" title="${escapeHtml(it.file_name)}">${escapeHtml(it.file_name)}</div>
    </div>`;
  }).join('') || '<div class="muted" style="grid-column:1/-1;padding:24px;text-align:center">暂无匹配素材</div>';
  updateBatchBar();
}

function toggleVaultSelect(encPath, checked) {
  const p = decodeURIComponent(encPath);
  if (checked) SELECTED_VAULT_PATHS.add(p);
  else SELECTED_VAULT_PATHS.delete(p);
  updateBatchBar();
  // Highlight card visually without full reload
  document.querySelectorAll('#vaultGrid .asset-card').forEach(card => {
    const chk = card.querySelector('input[type="checkbox"]');
    if (chk) card.classList.toggle('selected', chk.checked);
  });
}

function clearVaultSelection() {
  SELECTED_VAULT_PATHS.clear();
  document.querySelectorAll('#vaultGrid .asset-card').forEach(card => {
    const chk = card.querySelector('input[type="checkbox"]');
    if (chk) chk.checked = false;
    card.classList.remove('selected');
  });
  updateBatchBar();
}

function updateBatchBar() {
  const bar = document.getElementById('vaultBatchBar');
  const cntEl = document.getElementById('batchSelCount');
  if (!bar || !cntEl) return;
  const onAssets = document.getElementById('view-assets')?.classList.contains('active');
  const n = SELECTED_VAULT_PATHS.size;
  cntEl.textContent = `已选 ${n} 张图片`;
  bar.classList.toggle('show', !!(onAssets && n > 0));
}

async function runBatchAutoPurify() {
  if (!CURRENT_PROJECT) return alert('请先选择或创建一个内容计划');
  const paths = Array.from(SELECTED_VAULT_PATHS);
  if (!paths.length) return;
  const goal = getVal('batchPurifyGoal') || 'auto_blank_oem';
  const { job_id } = await api(`/api/projects/${CURRENT_PROJECT.id}/auto_purify`, {
    method: 'POST',
    body: JSON.stringify({ source_paths: paths, goal, custom_logo_text: 'YOUR LOGO', flip_h: false }),
  });
  clearVaultSelection();
  watchJob(job_id, async res => {
    await openProject(CURRENT_PROJECT.id, false);
    toast(`批量全自动 OEM 净化完成：共 ${res?.count || paths.length} 张已加入本期底图池`);
  });
}

// ==================== V3.0 LIVE ASSET SONAR RADAR & CRAWLER CENTER ====================
function renderAssetRadar(scanning = false, hitCount = 0) {
  const scope = document.getElementById('assetRadarScope');
  const blipsLayer = document.getElementById('radarBlipsLayer');
  const liveDot = document.getElementById('radarLiveDot');
  const statusLbl = document.getElementById('radarStatusLabel');
  const headline = document.getElementById('radarMissionHeadline');
  const modeBadge = document.getElementById('radarModeBadge');
  const feed = document.getElementById('radarLiveFeedText');
  if (!scope || !blipsLayer) return;

  scope.classList.toggle('scanning', !!scanning);
  if (liveDot) liveDot.classList.toggle('scanning', !!scanning);

  const modeLabels = {
    shopify: 'SHOPIFY /PRODUCTS.JSON',
    web_image: 'GLOBAL HD WEB SEARCH',
    youtube: 'YOUTUBE HD B-ROLL SONAR',
    direct_url: 'DIRECT URL INTERCEPT',
  };
  if (modeBadge) modeBadge.textContent = modeLabels[CRAWL_MODE] || 'MULTI-SOURCE SONAR';

  const stores = CRAWL_META?.benchmark_stores || [];
  const checkedSet = new Set(Array.from(document.querySelectorAll('.cr-store-chk:checked')).map(x => x.value));
  let targets = [];
  if (CRAWL_MODE === 'shopify' && stores.length) {
    targets = stores.slice(0, 8).map(st => {
      const clean = st.name.replace(/\s*\(.*?\)/g, '').trim();
      const shortLbl = clean.length > 11 ? clean.split(/\s+/)[0].slice(0, 11) : clean;
      return {
        label: shortLbl,
        locked: checkedSet.has(st.domain),
      };
    });
  } else if (CRAWL_MODE === 'youtube') {
    targets = [
      { label: 'YT 1080p', locked: true },
      { label: 'Shorts', locked: true },
      { label: 'Factory B-roll', locked: true },
      { label: 'Studio Cam', locked: true },
      { label: 'No-Logo Filter', locked: true },
    ];
  } else if (CRAWL_MODE === 'web_image') {
    targets = [
      { label: 'HD Web', locked: true },
      { label: '≥1000px Gate', locked: true },
      { label: 'pHash Dedup', locked: true },
      { label: 'OEM Purify', locked: true },
    ];
  } else {
    targets = [
      { label: 'Direct Stream', locked: true },
      { label: 'EXIF Clean', locked: true },
      { label: 'RTX 4x Ready', locked: true },
    ];
  }

  // Deterministic polar constellation inside safe inner disk so labels never clip rim
  const slots = [
    [28, 28], [71, 26], [26, 67], [72, 66],
    [50, 18], [76, 47], [24, 47], [51, 80],
  ];
  blipsLayer.innerHTML = targets.map((t, i) => {
    const [x, y] = slots[i % slots.length];
    const cls = hitCount > 0 && t.locked ? 'hit' : (t.locked ? 'locked' : '');
    return `<div class="radar-blip ${cls}" style="left:${x}%;top:${y}%"><i></i><span>${escapeHtml(t.label)}</span></div>`;
  }).join('');

  const lockedCnt = targets.filter(t => t.locked).length;
  if (statusLbl) {
    statusLbl.textContent = scanning
      ? 'SCANNING · 全网高频扫网中'
      : (hitCount > 0 ? `LOCKED · 本轮入库 ${hitCount} 项` : `STANDBY · 已锁定 ${lockedCnt} 目标源`);
  }
  if (headline && ACTIVE_BRAND) {
    headline.textContent = scanning
      ? `正在为 ${ACTIVE_BRAND.name} 实时扫描目标星座并执行四级过滤...`
      : (hitCount > 0
          ? `${ACTIVE_BRAND.name} 本轮声呐扫描完成 · 共捕获 ${hitCount} 项高净度资产`
          : `已为 ${ACTIVE_BRAND.name} 锁定 ${lockedCnt} 个高权重采集坐标，随时启动扫网`);
  }
  const minW = getVal('cr_min_width') || '1000';
  const maxS = getVal('cr_max_sec') || '120';
  const rf2 = document.getElementById('rfVal2');
  if (rf2 && !scanning && !hitCount) rf2.textContent = CRAWL_MODE === 'youtube' ? `≤${maxS}s / 720p+` : `≥${minW}px`;
  if (feed && !scanning && !hitCount) {
    const sku = getVal('cr_sku') || 'ALL';
    feed.textContent = `坐标已校准 · 品牌 ${ACTIVE_BRAND?.name || ''} · 归类 ${sku} · 勾选下方对标站点可实时切换雷达锁定`;
  }
}

function setRadarTelemetryStage(stageIdx, vals = {}, feedMsg = '') {
  document.querySelectorAll('#radarFunnelSteps .rf-step').forEach((el, idx) => {
    el.classList.toggle('active', idx === stageIdx);
    el.classList.toggle('done', idx < stageIdx);
  });
  Object.entries(vals).forEach(([k, v]) => {
    const el = document.getElementById(k);
    if (el) el.textContent = v;
  });
  const feed = document.getElementById('radarLiveFeedText');
  if (feed && feedMsg) feed.textContent = feedMsg;
}

function updateCrawlerTargetLabel() {
  const el = document.getElementById('crawlerTargetProjectBadge');
  if (!el) return;
  el.textContent = CURRENT_PROJECT
    ? `当前关联计划：第 ${CURRENT_PROJECT.issue_no} 期 · ${CURRENT_PROJECT.title_cn}`
    : '当前关联计划：未选择（仅入库素材库）';
}

async function loadCrawlerMeta() {
  if (!ACTIVE_BRAND) return;
  CRAWL_META = await api(`/api/crawler/meta?brand_id=${encodeURIComponent(ACTIVE_BRAND.id)}`);
  const stores = CRAWL_META.benchmark_stores || [];
  const storeBox = document.getElementById('crStoreList');
  if (storeBox) {
    storeBox.innerHTML = stores.map((st, idx) => `
      <label class="store-chip">
        <input type="checkbox" class="cr-store-chk" value="${escapeAttr(st.domain)}" ${idx < 2 ? 'checked' : ''} onchange="renderAssetRadar(false)" />
        <span>${escapeHtml(st.name)}</span>
      </label>
    `).join('');
  }
  const bl = document.getElementById('crBlacklistPreview');
  if (bl) {
    bl.textContent = CRAWL_META.exclusions
      ? `自动拦截以下黑名单词：${CRAWL_META.exclusions}`
      : '当前品牌未设置排除黑名单（可在「品牌中心」配置）';
  }
  renderCrawlerHistory(CRAWL_META.history || []);
  updateCrawlerTargetLabel();
  onCrawlerSkuChange();
  setRadarTelemetryStage(0, {
    rfVal0: '就绪',
    rfVal1: '0 拦截',
    rfVal2: CRAWL_MODE === 'youtube' ? `≤${getVal('cr_max_sec') || '120'}s` : `≥${getVal('cr_min_width') || '1000'}px`,
    rfVal3: '0 入库',
  });
  renderAssetRadar(false);
}

function switchCrawlerMode(mode) {
  CRAWL_MODE = mode;
  document.querySelectorAll('#crawlerModeTabs .subtab').forEach(b => b.classList.toggle('active', b.dataset.cmode === mode));
  document.getElementById('cr_shopify_wrap').style.display = mode === 'shopify' ? 'block' : 'none';
  document.getElementById('cr_direct_wrap').style.display = mode === 'direct_url' ? 'block' : 'none';
  document.getElementById('cr_keywords_wrap').style.display = mode === 'direct_url' ? 'none' : 'block';
  document.getElementById('cr_minw_wrap').style.display = mode === 'youtube' ? 'none' : 'block';
  document.getElementById('cr_maxsec_wrap').style.display = mode === 'youtube' ? 'block' : 'none';
  document.getElementById('crAutoPurifyBox').style.display = mode === 'youtube' ? 'none' : 'block';
  document.getElementById('cr_limit_label').textContent = mode === 'youtube' ? '本次最多采集视频数（条）' : '本次最多采集图片数（张）';
  setVal('cr_limit', mode === 'youtube' ? 4 : 8);
  renderAssetRadar(false);
}

function onCrawlerSkuChange() {
  const code = getVal('cr_sku');
  const sku = (ACTIVE_BRAND?.product_lines || []).find(p => p.code === code);
  const kwEl = document.getElementById('cr_keywords');
  if (sku && kwEl) {
    const bid = (ACTIVE_BRAND?.id || '').toLowerCase();
    const suffix = bid.includes('genesis') ? 'custom luxury packaging oem'
      : (bid.includes('velaturo') ? 'hand painted canvas studio' : 'commercial gym oem');
    kwEl.placeholder = `留空自动按「${sku.name} ${suffix}」检索，也可手填英文关键词`;
  }
  renderAssetRadar(false);
}

function toggleCrawlerPurifyOpts() {
  const on = !!document.getElementById('cr_auto_purify_chk')?.checked;
  const opts = document.getElementById('crAutoPurifyOpts');
  if (opts) opts.style.display = on ? 'grid' : 'none';
}

async function startCrawlJob() {
  if (!ACTIVE_BRAND) return;
  const sku_code = getVal('cr_sku') || 'CRAWL';
  const keywords = getVal('cr_keywords').trim();
  const limit = parseInt(getVal('cr_limit') || '8', 10);
  const min_width = parseInt(getVal('cr_min_width') || '1000', 10);
  const max_video_sec = parseInt(getVal('cr_max_sec') || '120', 10);

  const domains = Array.from(document.querySelectorAll('.cr-store-chk:checked')).map(x => x.value);
  const customDoms = getVal('cr_custom_domains').split(/[\n,;，；]+/).map(s => s.trim()).filter(Boolean);
  customDoms.forEach(d => { if (!domains.includes(d)) domains.push(d); });

  const direct_urls = getVal('cr_direct_urls').split(/\r?\n/).map(s => s.trim()).filter(Boolean);
  if (CRAWL_MODE === 'shopify' && !domains.length) return alert('请至少勾选一个标杆站点，或填写自定义 Shopify 域名');
  if (CRAWL_MODE === 'direct_url' && !direct_urls.length) return alert('请至少粘贴一条有效的图片或 YouTube 链接');

  const autoChk = CRAWL_MODE !== 'youtube' && !!document.getElementById('cr_auto_purify_chk')?.checked;
  const auto_purify_goal = autoChk ? (getVal('cr_auto_goal') || 'auto_blank_oem') : '';
  const auto_purify_max = parseInt(getVal('cr_auto_max') || '4', 10);

  renderAssetRadar(true, 0);
  setRadarTelemetryStage(0, { rfVal0: '扫网中...', rfVal1: '检测中', rfVal2: CRAWL_MODE === 'youtube' ? `≤${max_video_sec}s` : `≥${min_width}px`, rfVal3: '排队入库' }, `声呐已启动 · 目标源 ${domains.length || direct_urls.length || 1} 个 · 正在抓取原片并过筛...`);

  const { job_id } = await api('/api/crawler/run', {
    method: 'POST',
    body: JSON.stringify({
      brand_id: ACTIVE_BRAND.id,
      sku_code,
      source_mode: CRAWL_MODE,
      keywords,
      domains,
      direct_urls,
      limit,
      min_width,
      max_video_sec,
      auto_purify_goal,
      auto_purify_max,
      custom_logo_text: 'YOUR LOGO',
      project_id: CURRENT_PROJECT?.id || null,
    }),
  });

  watchJob(job_id, async res => {
    const st = res?.stats || {};
    const saved = st.saved || 0;
    renderAssetRadar(false, saved);
    setRadarTelemetryStage(4, {
      rfVal0: '扫描完毕',
      rfVal1: `${st.blocked_blacklist || 0} 拦截`,
      rfVal2: `${st.skipped_quality_or_dup || 0} 筛除`,
      rfVal3: `${saved} 入库${res?.purified_items?.length ? ` / ${res.purified_items.length} 净化` : ''}`,
    }, `本轮扫描完成 · 成功入库 ${saved} 项高净度素材 · 拦截黑名单 ${st.blocked_blacklist || 0} 项`);
    renderCrawlResults(res);
    await loadCrawlerMeta();
    await loadVault(1);
    META = await api(`/api/meta?brand_id=${encodeURIComponent(ACTIVE_BRAND.id)}`);
    document.getElementById('topVaultChip').textContent = `资产 ${META.vault_stats.total} · 干净镜头 ${META.verified_clips_count}`;
    if (res?.purified_items?.length && CURRENT_PROJECT) {
      await openProject(CURRENT_PROJECT.id, false);
    }
    toast(`自动采集完成：入库 ${saved} 个` + (res?.purified_items?.length ? `，并已自动净化 ${res.purified_items.length} 张` : ''));
  }, j => {
    const p = j.progress || 0;
    const stg = p >= 80 ? 3 : (p >= 50 ? 2 : (p >= 25 ? 1 : 0));
    setRadarTelemetryStage(stg, {}, `[${p}%] ${j.message || '声呐扫描进行中...'}`);
  });
}

function renderCrawlResults(res) {
  const items = res?.items || [];
  const purified = res?.purified_items || [];
  LAST_CRAWL_ITEMS = items;
  const st = res?.stats || {};
  document.getElementById('crawlerResultSummary').innerHTML = `
    <div class="qc-badges" style="margin-bottom:4px">
      <div class="qc-badge">成功入库：${st.saved || 0} 个</div>
      <div class="qc-badge">黑名单自动拦截：${st.blocked_blacklist || 0} 个</div>
      <div class="qc-badge">画质/去重筛除：${st.skipped_quality_or_dup || 0} 个</div>
      ${purified.length ? `<div class="qc-badge">已全自动 OEM 去标加入本期：${purified.length} 张</div>` : ''}
    </div>
  `;
  const hasImgs = items.some(x => x.media_type === 'image');
  const btnAll = document.getElementById('btnPurifyAllCrawled');
  if (btnAll) btnAll.style.display = hasImgs ? 'inline-flex' : 'none';

  document.getElementById('crawlerResultGrid').innerHTML = items.map(it => {
    const encP = encodeURIComponent(it.abs_path);
    const encN = encodeURIComponent(it.file_name);
    return `
      <div class="crawl-item-card">
        <img src="${thumbUrl(it.abs_path)}" onclick="onVaultClick('${encP}','${it.media_type}','${encN}')" style="cursor:pointer" />
        <div class="crawl-item-foot">
          <div style="font-size:11.5px;font-weight:700;white-space:nowrap;overflow:hidden;text-overflow:ellipsis" title="${escapeAttr(it.title || it.file_name)}">${escapeHtml(it.file_name)}</div>
          <div class="muted" style="font-size:10.5px">${escapeHtml(it.source || '')}</div>
          ${it.media_type === 'image'
            ? `<button class="btn btn-primary btn-xs" style="justify-content:center" onclick="purifySingleCrawled('${encP}')">一键自动去标</button>`
            : `<button class="btn btn-dark btn-xs" style="justify-content:center" onclick="onVaultClick('${encP}','video','${encN}')">截取无标片段</button>`}
        </div>
      </div>
    `;
  }).join('') || '<div class="muted" style="grid-column:1/-1;padding:18px;text-align:center">本次未采集到新素材（可能均已存在或触发画质/黑名单过滤，可换关键词重试）</div>';
}

async function purifySingleCrawled(encPath) {
  if (!CURRENT_PROJECT) return alert('请先选择或新建一个内容计划');
  const p = decodeURIComponent(encPath);
  const goal = getVal('cr_auto_goal') || 'auto_blank_oem';
  const { job_id } = await api(`/api/projects/${CURRENT_PROJECT.id}/auto_purify`, {
    method: 'POST',
    body: JSON.stringify({ source_paths: [p], goal, custom_logo_text: 'YOUR LOGO', flip_h: false }),
  });
  watchJob(job_id, async () => {
    await openProject(CURRENT_PROJECT.id, false);
    toast('已完成全自动 OEM 去标并加入本期底图池');
  });
}

async function purifyAllCrawledImages() {
  if (!CURRENT_PROJECT) return alert('请先选择或新建一个内容计划');
  const imgPaths = LAST_CRAWL_ITEMS.filter(x => x.media_type === 'image').map(x => x.abs_path);
  if (!imgPaths.length) return;
  const goal = getVal('cr_auto_goal') || 'auto_blank_oem';
  const { job_id } = await api(`/api/projects/${CURRENT_PROJECT.id}/auto_purify`, {
    method: 'POST',
    body: JSON.stringify({ source_paths: imgPaths, goal, custom_logo_text: 'YOUR LOGO', flip_h: false }),
  });
  watchJob(job_id, async res => {
    await openProject(CURRENT_PROJECT.id, false);
    toast(`已全自动净化 ${res?.count || imgPaths.length} 张素材并加入本期底图池`);
  });
}

function renderCrawlerHistory(list) {
  const cnt = document.getElementById('crawlHistoryCount');
  const box = document.getElementById('crawlerHistoryList');
  if (cnt) cnt.textContent = `${list.length} 条`;
  if (!box) return;
  const modeNames = { shopify: '标杆站直采', web_image: '全网高清图', youtube: 'YouTube视频', direct_url: '链接直采' };
  box.innerHTML = list.slice(0, 8).map(h => {
    const dt = new Date((h.created_at || 0) * 1000).toLocaleString('zh-CN', { hour12: false });
    return `
      <div class="crawl-hist-row">
        <div>
          <strong style="color:var(--text)">${escapeHtml(modeNames[h.source_mode] || h.source_mode)} · ${escapeHtml(h.sku_code)}</strong>
          <div class="muted" style="font-size:11px">${escapeHtml(h.keywords || '')} · ${dt}</div>
        </div>
        <div style="display:flex;align-items:center;gap:8px;flex-shrink:0">
          <span class="status-tag st-approved">入库 ${h.stats?.saved || 0}</span>
          <button class="btn btn-ghost btn-xs" onclick="switchView('assets');setVal('v_scope','upload');loadVault(1)">去查看</button>
        </div>
      </div>
    `;
  }).join('') || '<div class="muted" style="padding:10px 0">暂无采集记录</div>';
}

function changeVaultPage(d) { loadVault(Math.max(1, VAULT_PAGE + d)); }

function setupDropzone() {
  const dz = document.getElementById('uploadDropzone');
  dz.addEventListener('dragover', e => { e.preventDefault(); dz.classList.add('dragover'); });
  dz.addEventListener('dragleave', () => dz.classList.remove('dragover'));
  dz.addEventListener('drop', e => {
    e.preventDefault(); dz.classList.remove('dragover');
    if (e.dataTransfer.files?.length) handleFileUpload(e.dataTransfer.files);
  });
}

async function handleFileUpload(fileList) {
  const statusEl = document.getElementById('uploadStatusTxt');
  const sku = document.getElementById('v_sku').value === 'ALL' ? 'UPLOAD' : document.getElementById('v_sku').value;
  let okCount = 0;
  for (const f of Array.from(fileList)) {
    statusEl.textContent = `正在上传入库：${f.name} (${(f.size / 1024 / 1024).toFixed(1)} MB)...`;
    try {
      await api(`/api/brands/${encodeURIComponent(ACTIVE_BRAND.id)}/upload?filename=${encodeURIComponent(f.name)}&sku_code=${encodeURIComponent(sku)}`, {
        method: 'POST', rawBody: true, body: f,
      });
      okCount++;
    } catch (e) {
      alert(`上传 ${f.name} 失败：${e.message}`);
    }
  }
  statusEl.textContent = `成功上传 ${okCount} 个文件到当前品牌空间`;
  toast(`已成功上传 ${okCount} 个素材`);
  await init(ACTIVE_BRAND.id);
}

async function loadVerifiedClips() {
  const res = await api(`/api/brands/${encodeURIComponent(ACTIVE_BRAND.id)}/clips`);
  VERIFIED_CLIPS = res.clips || [];
  document.getElementById('navClipCount').textContent = VERIFIED_CLIPS.length;
  renderVerifiedClipsUI();
}

function renderVerifiedClipsUI() {
  document.getElementById('vclipsCount').textContent = `${VERIFIED_CLIPS.length} 条已核验无标镜头`;
  document.getElementById('verifiedClipsGrid').innerHTML = VERIFIED_CLIPS.map(c => `
    <div class="vclip-card">
      <img src="${thumbUrl(c.abs_path)}" />
      <div class="vclip-body">
        <div style="font-weight:700;font-size:13px">${escapeHtml(c.name)}</div>
        <div class="muted">${c.start}s – ${c.end}s（${c.duration}s）· ${escapeHtml(c.tag || '无标')}</div>
        <div style="display:flex;gap:6px;margin-top:auto">
          <button class="btn btn-primary btn-xs" style="flex:1;justify-content:center" onclick="useVerifiedClip('${c.id}')">+ 插入时间轴</button>
          <button class="btn btn-ghost btn-xs" onclick="delVerifiedClip('${c.id}')">删</button>
        </div>
      </div>
    </div>
  `).join('') || '<div class="muted" style="grid-column:1/-1;padding:18px">暂无收藏镜头</div>';

  document.getElementById('studioVerifiedClips').innerHTML = VERIFIED_CLIPS.map(c => `
    <div style="display:flex;align-items:center;gap:10px;border:1px solid var(--border);border-radius:8px;padding:8px;margin-bottom:8px;background:#fff">
      <img src="${thumbUrl(c.abs_path)}" style="width:72px;height:50px;object-fit:cover;border-radius:5px;background:#11141c" />
      <div style="flex:1;min-width:0">
        <div style="font-weight:700;font-size:12.5px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${escapeHtml(c.name)}</div>
        <div class="muted" style="font-size:11.5px">${c.start}s–${c.end}s · ${escapeHtml(c.step_title)}</div>
      </div>
      <button class="btn btn-dark btn-xs" onclick="useVerifiedClip('${c.id}')">+ 加入</button>
    </div>
  `).join('') || '<div class="muted">暂无收藏镜头</div>';
}

async function useVerifiedClip(cid) {
  if (!CURRENT_PROJECT) return alert('请先选择一个内容计划');
  const c = VERIFIED_CLIPS.find(x => x.id === cid);
  if (!c) return;
  CURRENT_PROJECT.timeline_clips.push({
    id: Math.random().toString(36).slice(2, 9),
    type: 'video', abs_path: c.abs_path, label: c.name,
    start: c.start, end: c.end, duration: c.duration,
    focus: c.focus, zoom: c.zoom, step_title: c.step_title, step_sub: c.step_sub, vo_line: '',
  });
  await saveCurrentProject(true);
  renderTimeline();
  toast(`已插入干净镜头：${c.name}`);
}

async function delVerifiedClip(cid) {
  await api(`/api/brands/${encodeURIComponent(ACTIVE_BRAND.id)}/clips/${cid}`, { method: 'DELETE' });
  await loadVerifiedClips();
  toast('已移除收藏镜头');
}

// ==================== VIDEO CLIPPER & REAL PHOTO RETOUCHER ====================
async function onVaultClick(encPath, mtype, encName) {
  const absPath = decodeURIComponent(encPath);
  const fileName = decodeURIComponent(encName);
  if (mtype === 'video') await openVideoClipper(absPath, fileName);
  else openI2IModal(absPath, fileName);
}

async function openVideoClipper(absPath, fileName) {
  document.getElementById('vmTitle').textContent = `镜头截取器 · ${fileName}`;
  document.getElementById('vmPlayer').src = fileUrl(absPath);
  document.getElementById('filmstripGrid').innerHTML = '<div class="muted" style="grid-column:1/-1;padding:12px">正在生成抽帧缩略时间轴...</div>';
  document.getElementById('videoModal').classList.add('show');

  const data = await api(`/api/vault/filmstrip?path=${encodeURIComponent(absPath)}&max_frames=12`);
  ACTIVE_VIDEO_STRIP = data;
  const nextIdx = (CURRENT_PROJECT?.timeline_clips?.length || 0) + 1;
  setVal('vm_start', 0.5);
  setVal('vm_end', Math.min(data.duration, 4.0).toFixed(1));
  setVal('vm_dur', 3.6);
  setVal('vm_clip_name', fileName.replace(/\.[^.]+$/, '').slice(0, 22));
  setVal('vm_step_title', `${String(nextIdx).padStart(2, '0')} / FACTORY PROCESS`);
  setVal('vm_step_sub', 'Real workshop detail');

  document.getElementById('filmstripGrid').innerHTML = data.frames.map(f => `
    <div class="strip-frame" data-ts="${f.ts}" onclick="seekPlayerTo(${f.ts})">
      <img src="/cache/${f.rel_cache}" />
      <div class="ts">${f.ts.toFixed(1)}s</div>
    </div>
  `).join('');
}

function seekPlayerTo(ts) { document.getElementById('vmPlayer').currentTime = ts; }
function markPlayerTime(which) {
  const ts = parseFloat(document.getElementById('vmPlayer').currentTime || 0).toFixed(1);
  setVal(which === 'start' ? 'vm_start' : 'vm_end', ts);
  toast(`已将 ${ts} 秒设为${which === 'start' ? '起点' : '终点'}`);
}

async function extractFrameAsCover() {
  if (!ACTIVE_VIDEO_STRIP || !CURRENT_PROJECT) return;
  const ts = parseFloat(document.getElementById('vmPlayer').currentTime || getVal('vm_start') || 0.5);
  const res = await api('/api/vault/extract_frame', {
    method: 'POST', body: JSON.stringify({ abs_path: ACTIVE_VIDEO_STRIP.abs_path, ts, tag: CURRENT_PROJECT.id }),
  });
  CURRENT_PROJECT.visual_picks.cover_bg = res.abs_path;
  CURRENT_PROJECT.visual_picks.yt169_left = res.abs_path;
  await saveCurrentProject(true);
  toast(`已提取 ${ts.toFixed(1)}s 高清帧设为封面底图`);
}

async function addVideoClipToTimeline(saveToLibrary = false) {
  if (!ACTIVE_VIDEO_STRIP || !CURRENT_PROJECT) return;
  const clip = {
    id: Math.random().toString(36).slice(2, 9),
    type: 'video', abs_path: ACTIVE_VIDEO_STRIP.abs_path,
    label: getVal('vm_clip_name') || ACTIVE_VIDEO_STRIP.file_name,
    start: parseFloat(getVal('vm_start') || '0'),
    end: parseFloat(getVal('vm_end') || '3.8'),
    duration: parseFloat(getVal('vm_dur') || '3.6'),
    focus: getVal('vm_focus') || 'center',
    zoom: parseFloat(getVal('vm_zoom') || '1.05'),
    step_title: getVal('vm_step_title').trim(),
    step_sub: getVal('vm_step_sub').trim(),
    vo_line: '',
  };
  CURRENT_PROJECT.timeline_clips.push(clip);
  await saveCurrentProject(true);
  if (saveToLibrary) {
    await api(`/api/brands/${encodeURIComponent(ACTIVE_BRAND.id)}/clips`, {
      method: 'POST', body: JSON.stringify({ ...clip, name: clip.label, tag: '已核验无标' }),
    });
    await loadVerifiedClips();
  }
  renderTimeline();
  document.getElementById('vmPlayer').pause();
  closeModal('videoModal');
  toast(saveToLibrary ? '已加入时间轴并收藏' : '已加入时间轴');
}

let RT_DRAWING = false;
let RT_HAS_STROKE = false;

function switchRetouchTab(tab) {
  document.getElementById('rtTabLocal').classList.toggle('active', tab === 'local');
  document.getElementById('rtTabAI').classList.toggle('active', tab === 'ai');
  document.getElementById('rtPaneLocal').style.display = tab === 'local' ? 'grid' : 'none';
  document.getElementById('rtPaneAI').style.display = tab === 'ai' ? 'grid' : 'none';
}

function selectAutoGoal(goal) {
  ACTIVE_AUTO_GOAL = goal;
  document.querySelectorAll('#autoGoalList .auto-goal-card').forEach(c => c.classList.toggle('active', c.dataset.goal === goal));
  const customWrap = document.getElementById('autoCustomLogoWrap');
  const lblWrap = document.getElementById('autoLabel')?.closest('.field');
  if (customWrap) customWrap.style.display = goal === 'auto_your_brand' ? 'flex' : 'none';
  if (lblWrap) lblWrap.style.gridColumn = goal === 'auto_your_brand' ? '' : '1 / -1';
  const lblMap = {
    auto_blank_oem: '纯净无标OEM实拍',
    auto_your_brand: '客户定制位示意',
    auto_hd_restore: '单反级超清无标复刻',
  };
  const stem = (ACTIVE_I2I_SRC?.file_name || '').replace(/\.[^.]+$/, '').slice(0, 12);
  setVal('autoLabel', `${lblMap[goal] || 'OEM净化'}${stem ? ' · ' + stem : ''}`);
}

function openI2IModal(absPath, fileName) {
  ACTIVE_I2I_SRC = { abs_path: absPath, file_name: fileName };
  const url = fileUrl(absPath);
  const autoPrev = document.getElementById('autoSrcPreview');
  if (autoPrev) autoPrev.src = url;
  document.getElementById('i2iSrcPreview').src = url;
  document.getElementById('i2iSrcName').textContent = fileName;
  setVal('rtLabel', fileName.replace(/\.[^.]+$/, '').slice(0, 22));
  applyI2IPreset();
  selectAutoGoal('auto_blank_oem');
  const drawer = document.getElementById('expertRetouchDrawer');
  if (drawer) drawer.open = false;
  switchRetouchTab('local');
  document.getElementById('i2iModal').classList.add('show');
}

async function submitAutoPurifySingle() {
  if (!ACTIVE_I2I_SRC || !CURRENT_PROJECT) return alert('请先选择或新建一个内容计划');
  const body = {
    source_paths: [ACTIVE_I2I_SRC.abs_path],
    goal: ACTIVE_AUTO_GOAL || 'auto_blank_oem',
    custom_logo_text: getVal('autoCustomLogoText').trim() || 'YOUR LOGO',
    label: getVal('autoLabel').trim(),
    flip_h: false,
  };
  closeModal('i2iModal');
  const { job_id } = await api(`/api/projects/${CURRENT_PROJECT.id}/auto_purify`, {
    method: 'POST',
    body: JSON.stringify(body),
  });
  watchJob(job_id, async () => {
    await openProject(CURRENT_PROJECT.id, false);
    toast('全自动 OEM 净化完成，已加入本期底图池');
  });
}

function loadRetouchCanvas(srcUrl) {
  const baseC = document.getElementById('retouchBaseCanvas');
  const maskC = document.getElementById('retouchMaskCanvas');
  const bCtx = baseC.getContext('2d');
  const mCtx = maskC.getContext('2d');
  RT_HAS_STROKE = false;
  const img = new Image();
  img.crossOrigin = 'anonymous';
  img.onload = () => {
    const scale = Math.min(420 / img.width, 420 / img.height, 1);
    const dw = Math.round(img.width * scale);
    const dh = Math.round(img.height * scale);
    baseC.width = dw; baseC.height = dh;
    maskC.width = dw; maskC.height = dh;
    maskC.style.width = `${dw}px`; maskC.style.height = `${dh}px`;
    bCtx.clearRect(0, 0, dw, dh);
    bCtx.drawImage(img, 0, 0, dw, dh);
    mCtx.clearRect(0, 0, dw, dh);
  };
  img.src = srcUrl;

  const getPt = e => {
    const rect = maskC.getBoundingClientRect();
    return { x: (e.clientX - rect.left) * (maskC.width / rect.width), y: (e.clientY - rect.top) * (maskC.height / rect.height) };
  };
  maskC.onmousedown = e => {
    RT_DRAWING = true; RT_HAS_STROKE = true;
    const pt = getPt(e);
    mCtx.lineCap = 'round'; mCtx.lineJoin = 'round';
    mCtx.strokeStyle = 'rgba(200,16,46,0.72)';
    mCtx.lineWidth = parseInt(getVal('rtBrushSize') || '28', 10);
    mCtx.beginPath(); mCtx.moveTo(pt.x, pt.y); mCtx.lineTo(pt.x + 0.1, pt.y + 0.1); mCtx.stroke();
  };
  maskC.onmousemove = e => { if (!RT_DRAWING) return; const pt = getPt(e); mCtx.lineTo(pt.x, pt.y); mCtx.stroke(); };
  window.addEventListener('mouseup', () => { RT_DRAWING = false; });
}

function clearRetouchMask() {
  const maskC = document.getElementById('retouchMaskCanvas');
  maskC.getContext('2d').clearRect(0, 0, maskC.width, maskC.height);
  RT_HAS_STROKE = false;
}

async function submitRealRetouch() {
  if (!ACTIVE_I2I_SRC || !CURRENT_PROJECT) return;
  const maskC = document.getElementById('retouchMaskCanvas');
  const body = {
    source_abs_path: ACTIVE_I2I_SRC.abs_path,
    label: getVal('rtLabel') || '实拍精修图',
    mode: getVal('rtMode') || 'local_erase',
    mask_data_url: RT_HAS_STROKE ? maskC.toDataURL('image/png') : '',
    flip_h: !!document.getElementById('rtFlipH').checked,
    brightness: parseFloat(getVal('rtBri') || '1.0'),
    contrast: parseFloat(getVal('rtCon') || '1.06'),
    saturation: parseFloat(getVal('rtSat') || '1.04'),
    sharpness: parseFloat(getVal('rtShp') || '1.12'),
  };
  closeModal('i2iModal');
  const res = await api(`/api/projects/${CURRENT_PROJECT.id}/retouch`, { method: 'POST', body: JSON.stringify(body) });
  if (res.async && res.job_id) {
    watchJob(res.job_id, async () => { await openProject(CURRENT_PROJECT.id, false); toast('真图精修完成'); });
  } else {
    await openProject(CURRENT_PROJECT.id, false);
    toast('真图精修完成并已加入素材池');
  }
}

function applyI2IPreset() {
  const pid = getVal('i2iPresetSel');
  const p = META.i2i_presets.find(x => x.id === pid) || META.i2i_presets[0];
  setVal('i2iPrompt', p.prompt); setVal('i2iSize', p.size); setVal('i2iLabel', p.name.split('（')[0]);
}

async function useRawImageDirectly() {
  if (!ACTIVE_I2I_SRC || !CURRENT_PROJECT) return;
  CURRENT_PROJECT.i2i_images.push({
    id: Math.random().toString(36).slice(2, 9), label: getVal('rtLabel') || '原图素材',
    source_path: ACTIVE_I2I_SRC.abs_path, abs_path: ACTIVE_I2I_SRC.abs_path,
  });
  await saveCurrentProject(true);
  renderStudioPools();
  closeModal('i2iModal');
  toast('已加入素材池');
}

async function submitI2ITransform() {
  if (!ACTIVE_I2I_SRC || !CURRENT_PROJECT) return;
  const body = {
    source_abs_path: ACTIVE_I2I_SRC.abs_path,
    prompt: getVal('i2iPrompt'), size: getVal('i2iSize'), label: getVal('i2iLabel') || '品牌效果图',
  };
  closeModal('i2iModal');
  const { job_id } = await api(`/api/projects/${CURRENT_PROJECT.id}/i2i`, { method: 'POST', body: JSON.stringify(body) });
  watchJob(job_id, async () => { await openProject(CURRENT_PROJECT.id, false); toast('AI 重绘成图完成'); });
}

// ==================== RENDER, VIDEO V3, EXPORT & QC ====================
async function triggerRenderVisuals() {
  if (!CURRENT_PROJECT) return;
  await saveCurrentProject(true);
  const { job_id } = await api(`/api/projects/${CURRENT_PROJECT.id}/render_visuals`, { method: 'POST' });
  watchJob(job_id, async () => { await openProject(CURRENT_PROJECT.id, false); switchStudioTab('qc'); toast('高清静图与官网4卡已渲染完毕'); });
}

async function triggerBuildVideos() {
  if (!CURRENT_PROJECT) return;
  await saveCurrentProject(true);
  const { job_id } = await api(`/api/projects/${CURRENT_PROJECT.id}/build_videos`, { method: 'POST' });
  watchJob(job_id, async () => { await openProject(CURRENT_PROJECT.id, false); switchStudioTab('qc'); toast('极速无配音视频已完成'); });
}

async function triggerBuildVideosV3() {
  if (!CURRENT_PROJECT) return;
  await saveCurrentProject(true);
  const voice = document.getElementById('v3VoiceSelect')?.value || 'en-US-AndrewMultilingualNeural';
  const enable_gpu_sr = document.getElementById('v3GpuSrCheck')?.checked ?? true;
  const clipLines = (CURRENT_PROJECT.timeline_clips || []).map(c => (c.vo_line || '').trim()).filter(Boolean);
  const boxLines = (document.getElementById('v3VoiceLines')?.value || '').split(/\r?\n/).map(s => s.trim()).filter(Boolean);
  const voiceover_lines = clipLines.length ? clipLines : boxLines;
  const { job_id } = await api(`/api/projects/${CURRENT_PROJECT.id}/build_videos_v3`, {
    method: 'POST',
    body: JSON.stringify({ voice, enable_gpu_sr, voiceover_lines }),
  });
  watchJob(job_id, async () => { await openProject(CURRENT_PROJECT.id, false); switchStudioTab('qc'); toast('V3 广播级超分+配音+字幕视频已完成'); });
}

async function triggerAutoPipeline() {
  if (!CURRENT_PROJECT) return;
  await saveCurrentProject(true);
  const { job_id } = await api(`/api/projects/${CURRENT_PROJECT.id}/auto_pipeline`, { method: 'POST' });
  watchJob(job_id, async () => { await openProject(CURRENT_PROJECT.id, false); switchView('studio'); switchStudioTab('qc'); toast('自动流水线已完成'); });
}

async function triggerExport() {
  if (!CURRENT_PROJECT) return;
  await saveCurrentProject(true);
  const { job_id } = await api(`/api/projects/${CURRENT_PROJECT.id}/export`, { method: 'POST' });
  watchJob(job_id, async () => { await openProject(CURRENT_PROJECT.id, false); switchView('publish'); toast('分发包与剪映草稿已生成'); });
}

async function updateStatusFromStudio() {
  if (!CURRENT_PROJECT) return;
  const st = getVal('stStatusSelect');
  await api(`/api/projects/${CURRENT_PROJECT.id}/status`, { method: 'PATCH', body: JSON.stringify({ status: st }) });
  CURRENT_PROJECT.status = st;
  await refreshProjects(false);
  updateStepperProgress();
  toast('状态已更新');
}

async function approveAndGoPublish() {
  if (!CURRENT_PROJECT) return;
  await api(`/api/projects/${CURRENT_PROJECT.id}/status`, { method: 'PATCH', body: JSON.stringify({ status: 'approved' }) });
  CURRENT_PROJECT.status = 'approved';
  setVal('stStatusSelect', 'approved');
  await refreshProjects(false);
  switchView('publish');
  toast('已审核批准，可分发打包');
}

async function removeCampaign(pid) {
  if (!confirm('确定删除该内容计划？（不会删除硬盘上已导出的成品文件夹）')) return;
  await api(`/api/projects/${pid}`, { method: 'DELETE' });
  if (CURRENT_PROJECT && CURRENT_PROJECT.id === pid) CURRENT_PROJECT = null;
  await refreshProjects(true);
  toast('已删除计划');
}

function renderQCWall() {
  const out = CURRENT_PROJECT?.outputs || {};
  const vr = out.video_report || {};
  const vmap = out.visuals_map || {};
  const badges = [];
  if (vr.main_9x16) {
    if (vr.mode === 'v3_broadcast_pro') badges.push(`<div class="qc-badge">V3 广播级（RTX 超分 + 美式男声 + 卡点字幕）</div>`);
    badges.push(`<div class="qc-badge">主视频 ${vr.main_9x16.width}x${vr.main_9x16.height} · ${vr.main_9x16.duration}s</div>`);
    badges.push(`<div class="qc-badge ${vr.main_9x16.black_frames > 0 ? 'warn' : ''}">黑帧：${vr.main_9x16.black_frames} 帧</div>`);
    badges.push(`<div class="qc-badge">响度：${vr.main_9x16.lufs} LUFS</div>`);
  } else {
    badges.push(`<div class="qc-badge warn">尚未生成主视频</div>`);
  }
  badges.push(`<div class="qc-badge ${Object.keys(vmap).length ? '' : 'warn'}">高清静图：${Object.keys(vmap).length} 张</div>`);
  document.getElementById('qcBadges').innerHTML = badges.join('');

  document.getElementById('qcVideoPlayer').innerHTML = vr.main_9x16
    ? `<video controls style="width:100%;max-height:440px;background:#000;border-radius:9px" src="${fileUrl(vr.main_9x16.file)}"></video>`
    : '<div class="muted">请先在「视频剪辑与配音」点击 V3 广播级出片</div>';
  document.getElementById('qcCheckSheet').innerHTML = vr.check_sheet
    ? `<img src="${fileUrl(vr.check_sheet)}" style="width:100%;border-radius:9px;border:1px solid var(--border)" />`
    : '<div class="muted">出片后自动生成 12 帧全景抽检图</div>';

  document.getElementById('qcVisualsGrid').innerHTML = Object.entries(vmap).map(([k, p]) => `
    <div style="border:1px solid var(--border);border-radius:9px;overflow:hidden;background:#fff">
      <div style="background:#11141c;height:220px;display:flex;align-items:center;justify-content:center">
        <img src="${fileUrl(p)}" style="max-width:100%;max-height:100%;object-fit:contain" />
      </div>
      <div style="padding:7px 10px;font-size:12px;font-weight:700">${escapeHtml(k)}</div>
    </div>
  `).join('') || '<div class="muted" style="grid-column:1/-1">尚未导出高清静图</div>';
}

function renderExportSummary() {
  const out = CURRENT_PROJECT?.outputs || {};
  const box = document.getElementById('exportResultBox');
  if (!out.zip_path) {
    box.innerHTML = '<div class="muted">尚未生成分发包。请先完成视频与静图渲染，然后点击右上角「一键生成多平台分发包」。</div>';
    return;
  }
  const c = CURRENT_PROJECT.copy || {};
  const pubLinks = CURRENT_PROJECT.published_links || {};
  const linksHtml = Object.keys(pubLinks).length ? `
    <div style="margin-bottom:14px;padding:12px 14px;background:#ecfdf3;border:1px solid #bbf7d0;border-radius:9px">
      <strong style="font-size:12.5px;color:#15803d;display:block;margin-bottom:6px">线上已发布实绩链接</strong>
      <div style="display:flex;flex-wrap:wrap;gap:10px">
        ${Object.entries(pubLinks).map(([k, u]) => `<a href="${escapeAttr(u)}" target="_blank" style="color:#15803d;font-weight:700;font-size:12px">${escapeHtml(k.toUpperCase())} ↗</a>`).join('')}
      </div>
    </div>` : '';

  const launchChannels = [
    { id: 'instagram', name: 'Instagram', spec: '9:16 Reel + 4:5 多图轮播', ready: !!(c.ig_caption && out.zip_path) },
    { id: 'facebook', name: 'Facebook', spec: '9:16 Reel + UTM 询盘链', ready: !!(c.fb_caption && out.zip_path) },
    { id: 'youtube', name: 'YouTube Shorts', spec: '9:16 Shorts + 首评置顶', ready: !!(c.yt_title && out.zip_path) },
    { id: 'pinterest', name: 'Pinterest', spec: '2:3 高搜图钉 + UTM 直链', ready: !!(c.pin_title && out.zip_path) },
    { id: 'threads', name: 'Threads', spec: '≤500 字短平快 + 轮播组图', ready: !!(c.th_caption && out.zip_path) },
  ];
  const launchMatrixHtml = `
    <div class="launch-matrix">
      ${launchChannels.map(ch => `
        <div class="launch-ch-card ${ch.ready ? 'ready' : ''}">
          <strong>${escapeHtml(ch.name)}</strong>
          <span>${escapeHtml(ch.spec)}</span>
          <div class="launch-ch-state" style="${ch.ready ? '' : 'color:#b45309'}">${ch.ready ? '包内资产就绪' : '待补全文案'}</div>
        </div>
      `).join('')}
    </div>
  `;

  box.innerHTML = `
    ${linksHtml}
    ${launchMatrixHtml}
    <div class="qc-badges">
      <div class="qc-badge">分发压缩包 CRC 无损：${out.zip_size_mb} MB</div>
      <div class="qc-badge">启用平台：${(ACTIVE_BRAND.active_platforms || []).join(' / ')}</div>
      ${out.draft_dir ? '<div class="qc-badge">剪映草稿：0 断链可精修</div>' : ''}
    </div>
    <div style="display:flex;flex-wrap:wrap;gap:8px;margin-bottom:14px">
      <button class="btn btn-primary" onclick="openInExplorer('${escapeAttr(out.zip_path)}')">定位分发压缩包</button>
      <button class="btn btn-dark" onclick="openInExplorer('${escapeAttr(out.export_dir)}')">打开成品总目录</button>
      ${out.dashboard_path ? `<button class="btn btn-ghost" onclick="openInExplorer('${escapeAttr(out.dashboard_path)}')">定位离线总览看板</button>` : ''}
      ${out.draft_dir ? `<button class="btn btn-ghost" onclick="openInExplorer('${escapeAttr(out.draft_dir)}')">定位剪映草稿</button>` : ''}
    </div>
    <div style="margin-bottom:14px">
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px">
        <strong>多平台分发代理指令（上传压缩包后一键复制）</strong>
        <button class="btn btn-green btn-sm" onclick="copyTextById('pubPromptBox')">一键复制指令</button>
      </div>
      <div class="code-box" id="pubPromptBox">${escapeHtml(out.grok_prompt || '')}</div>
    </div>
    <div class="grid-2">
      <div style="background:var(--surface-2);border:1px solid var(--border);border-radius:9px;padding:12px">
        <div style="display:flex;justify-content:space-between;margin-bottom:6px"><strong>YouTube 首评置顶</strong><button class="btn btn-ghost btn-xs" onclick="copyRaw('${escapeAttr(c.yt_pinned||'')}')">复制</button></div>
        <div class="muted">${escapeHtml(c.yt_pinned || '')}</div>
      </div>
      <div style="background:var(--surface-2);border:1px solid var(--border);border-radius:9px;padding:12px">
        <div style="display:flex;justify-content:space-between;margin-bottom:6px"><strong>WhatsApp 12秒配文</strong><button class="btn btn-ghost btn-xs" onclick="copyRaw('${escapeAttr(c.wa_caption||'')}')">复制</button></div>
        <div class="muted">${escapeHtml(c.wa_caption || '')}</div>
      </div>
    </div>
  `;
}

// ==================== BRAND KIT, SETTINGS, TASKS, HELPERS ====================
function bindBrandKitForm() {
  const b = ACTIVE_BRAND; const th = b.theme || {};
  setVal('bk_name', b.name); setVal('bk_model', b.business_model || 'B2B_OEM');
  setVal('bk_web', b.website); setVal('bk_email', b.email);
  setVal('bk_tagline', b.tagline); setVal('bk_pos', b.positioning);
  setVal('bk_mission', b.mission || '');
  const oemChk = document.getElementById('bk_oem_only');
  if (oemChk) oemChk.checked = (b.oem_only !== undefined) ? !!b.oem_only : ((b.business_model || 'B2B_OEM') === 'B2B_OEM');
  setVal('bk_excl', b.exclusions); setVal('bk_comp', b.compliance_text);
  setVal('bk_dark', th.primary_dark || '#17191D'); setVal('bk_accent', th.accent_color || '#C8102E');
  setVal('bk_ribbon', (th.ribbon_colors || []).join(', '));
  setVal('bk_logo_white', th.logo_white_svg || ''); setVal('bk_logo_dark', th.logo_dark_svg || '');
  setVal('bk_out_root', b.paths?.output_root || ''); setVal('bk_vault_root', b.paths?.vault_root || '');
  document.getElementById('bkWhitePreview').innerHTML = `<div style="width:150px">${th.logo_white_svg || ''}</div>`;
  document.getElementById('bkDarkPreview').innerHTML = `<div style="width:150px">${th.logo_dark_svg || ''}</div>`;
  const act = new Set(b.active_platforms || []);
  document.getElementById('bkPlatformsBox').innerHTML = META.all_platforms.map(p => `
    <label style="display:inline-flex;align-items:center;gap:5px;cursor:pointer;font-weight:600">
      <input type="checkbox" class="bk-plat-chk" value="${p.id}" ${act.has(p.id) ? 'checked' : ''} /> ${p.name}
    </label>
  `).join('');
}

async function saveBrandKit() {
  const b = JSON.parse(JSON.stringify(ACTIVE_BRAND));
  b.name = getVal('bk_name').trim(); b.business_model = getVal('bk_model');
  b.website = getVal('bk_web').trim(); b.email = getVal('bk_email').trim();
  b.tagline = getVal('bk_tagline').trim(); b.positioning = getVal('bk_pos').trim();
  b.mission = getVal('bk_mission').trim();
  b.oem_only = !!document.getElementById('bk_oem_only')?.checked;
  b.exclusions = getVal('bk_excl').trim(); b.compliance_text = getVal('bk_comp').trim();
  b.theme.primary_dark = getVal('bk_dark'); b.theme.accent_color = getVal('bk_accent');
  b.theme.ribbon_colors = getVal('bk_ribbon').split(',').map(x => x.trim()).filter(Boolean);
  b.theme.logo_white_svg = getVal('bk_logo_white').trim(); b.theme.logo_dark_svg = getVal('bk_logo_dark').trim();
  b.paths.output_root = getVal('bk_out_root').trim(); b.paths.vault_root = getVal('bk_vault_root').trim();
  const checked = Array.from(document.querySelectorAll('.bk-plat-chk:checked')).map(x => x.value);
  b.active_platforms = checked;
  b.skipped_platforms = META.all_platforms.map(x => x.id).filter(id => !checked.includes(id));
  await api(`/api/brands/${encodeURIComponent(b.id)}`, { method: 'PUT', body: JSON.stringify(b) });
  await init(b.id);
  toast(`品牌规范已保存：${b.name}`);
}

function openNewBrandModal() { document.getElementById('newBrandModal').classList.add('show'); }
async function submitNewBrand() {
  const name = getVal('nb_name').trim();
  if (!name) return alert('请填写品牌英文名称');
  const created = await api('/api/brands', {
    method: 'POST',
    body: JSON.stringify({ name, business_model: getVal('nb_model'), website: getVal('nb_web').trim(), accent_color: getVal('nb_accent'), positioning: getVal('nb_pos').trim() }),
  });
  closeModal('newBrandModal');
  CURRENT_PROJECT = null;
  await init(created.id);
  switchView('brandkit');
  toast(`已创建新品牌空间：${created.name}`);
}

function openNewCampaignModal() {
  const nextNo = PROJECTS.reduce((m, p) => Math.max(m, p.issue_no || 0), 0) + 1;
  setVal('nc_issue', nextNo); setVal('nc_title', ''); setVal('nc_brief', '');
  document.getElementById('newCampModal').classList.add('show');
}

async function submitNewCampaign() {
  const proj = await api('/api/projects', {
    method: 'POST',
    body: JSON.stringify({
      brand_id: ACTIVE_BRAND.id,
      issue_no: parseInt(getVal('nc_issue') || '1', 10),
      title_cn: getVal('nc_title').trim() || '新内容计划',
      sku_code: getVal('nc_sku'), template_id: getVal('nc_tpl'),
      topic_brief: getVal('nc_brief').trim(), scheduled_date: getVal('nc_date'),
    }),
  });
  closeModal('newCampModal');
  await refreshProjects(false);
  await openProject(proj.id, true);
  toast(`已创建计划：第 ${proj.issue_no} 期`);
}

function watchJob(jid, onDone, onProgress = null) {
  openTaskDrawer();
  const timer = setInterval(async () => {
    try {
      await refreshTaskList();
      const j = await api(`/api/jobs/${jid}`);
      if (onProgress && j.status === 'running') onProgress(j);
      if (j.status === 'done') { clearInterval(timer); if (onDone) await onDone(j.result); }
      else if (j.status === 'failed') { clearInterval(timer); alert(`任务失败：${j.error}`); }
    } catch (_) { clearInterval(timer); }
  }, 1100);
}

async function pollTaskCounter() {
  try {
    const res = await api('/api/jobs');
    const b = document.getElementById('runningBadge');
    b.textContent = res.running;
    b.classList.toggle('show', res.running > 0);
    const pill = document.getElementById('liveJobPill');
    const activeJob = (res.jobs || []).find(j => j.status === 'running');
    if (pill) {
      pill.classList.toggle('show', !!activeJob);
      if (activeJob) {
        document.getElementById('liveJobText').textContent = `${activeJob.label || '处理中'} · ${activeJob.progress || 0}%`;
      }
    }
  } catch (_) {}
  setTimeout(pollTaskCounter, 3000);
}

async function openTaskDrawer() { document.getElementById('taskDrawer').classList.add('show'); await refreshTaskList(); }
function closeTaskDrawer() { document.getElementById('taskDrawer').classList.remove('show'); }

async function refreshTaskList() {
  const res = await api('/api/jobs');
  const b = document.getElementById('runningBadge');
  b.textContent = res.running; b.classList.toggle('show', res.running > 0);
  document.getElementById('taskListContainer').innerHTML = (res.jobs || []).map(j => `
    <div class="job-item">
      <div style="display:flex;justify-content:space-between;font-weight:700;font-size:13px">
        <span>${escapeHtml(j.label || j.kind)}</span>
        <span class="status-tag ${j.status==='done'?'st-approved':j.status==='failed'?'st-published':'st-producing'}">${j.status==='done'?'已完成':j.status==='failed'?'失败':'运行中'}</span>
      </div>
      <div class="prog-bar"><div style="width:${j.progress || 0}%"></div></div>
      <div class="muted">${j.progress || 0}% · ${escapeHtml(j.message || '')}</div>
    </div>
  `).join('') || '<div class="muted">暂无后台任务记录</div>';
}

let LAST_RELAY_DATA = null;

async function refreshRelayStatusUI() {
  const pill = document.getElementById('relayStatusPill');
  const txt = document.getElementById('relayStatusText');
  const btnStop = document.getElementById('btnStopRelay');
  const btnStart = document.getElementById('btnStartRelay');
  const outBox = document.getElementById('relayLinksOutput');
  if (!pill || !txt) return;
  try {
    const q = CURRENT_PROJECT ? `?project_id=${encodeURIComponent(CURRENT_PROJECT.id)}` : '';
    const st = await api(`/api/relay/status${q}`);
    pill.classList.toggle('online', !!st.online);
    const rec = st.project_record;
    if (rec && rec.files?.length) {
      LAST_RELAY_DATA = rec;
      txt.textContent = `本期已上公网 CDN · ${st.public_base_url.replace(/^https?:\/\//, '')}/${rec.rel_subdir}`;
      if (btnStop) btnStop.style.display = 'inline-flex';
      if (btnStart) btnStart.textContent = '重新同步本期公网 CDN 直链';
      renderRelayOutputBox(rec);
    } else {
      LAST_RELAY_DATA = null;
      txt.textContent = `永久 CDN 就绪 · ${st.public_base_url.replace(/^https?:\/\//, '')}`;
      if (btnStop) btnStop.style.display = 'none';
      if (btnStart) btnStart.textContent = '一键推送本期至公网 CDN 并生成指令';
      if (outBox) outBox.style.display = 'none';
    }
  } catch (_) {}
}

async function activateProjectDirectLinks() {
  if (!CURRENT_PROJECT) return alert('请先选择一个已渲染或已打包的内容计划');
  const btn = document.getElementById('btnStartRelay');
  const btnTop = document.getElementById('btnGenDirectLinksTop');
  const txt = document.getElementById('relayStatusText');
  if (btn) { btn.disabled = true; btn.textContent = '正在推送至永久 HTTPS CDN 并实测 200 OK...'; }
  if (btnTop) btnTop.disabled = true;
  if (txt) txt.textContent = '正在推送本期高清视频与图集至永久公网 CDN...';
  try {
    const { job_id } = await api(`/api/projects/${encodeURIComponent(CURRENT_PROJECT.id)}/public_links`, { method: 'POST' });
    watchJob(job_id, async res => {
      LAST_RELAY_DATA = res;
      renderRelayOutputBox(res);
      await refreshRelayStatusUI();
      if (btn) btn.disabled = false;
      if (btnTop) btnTop.disabled = false;
      toast(res?.all_verified_ok
        ? `本期全部 ${res.files.length} 个文件已上线永久 HTTPS CDN 并通过外网 200 OK 校验！`
        : `本期已推送至公网 CDN（共 ${res?.files?.length || 0} 项），边缘缓存同步中`);
    });
  } catch (e) {
    alert(`推送公网 CDN 失败：${e.message}`);
    if (btn) { btn.disabled = false; btn.textContent = '一键推送本期至公网 CDN 并生成指令'; }
    if (btnTop) btnTop.disabled = false;
  }
}

function renderRelayOutputBox(data) {
  const box = document.getElementById('relayLinksOutput');
  if (!box || !data) return;
  box.style.display = 'block';
  const files = data.files || [];
  const checks = data.verified_checks || {};
  const mp4Check = Object.entries(checks).find(([k]) => k.endsWith('.mp4'))?.[1];
  const ctHint = mp4Check?.content_type ? ` · ${mp4Check.content_type}` : '';
  const verifiedBadge = data.all_verified_ok
    ? `<span style="background:rgba(34,197,94,0.18);color:#4ade80;border:1px solid rgba(34,197,94,0.45);padding:2px 9px;border-radius:999px;font-size:10.5px;font-weight:800">外网实测 HTTP 200 OK${escapeHtml(ctHint)} · Metricool 可直拉</span>`
    : `<span style="background:rgba(245,158,11,0.18);color:#fbbf24;border:1px solid rgba(245,158,11,0.45);padding:2px 9px;border-radius:999px;font-size:10.5px;font-weight:800">CDN 刚推送 · 几秒内全球生效</span>`;

  box.innerHTML = `
    <div style="display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;margin-bottom:10px">
      <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap">
        <strong style="font-size:13px;color:#fff">本期永久公网 HTTPS 直链（共 ${files.length} 项 · 关电脑也能定时发）</strong>
        ${verifiedBadge}
      </div>
      <div style="display:flex;gap:7px;flex-wrap:wrap">
        <button class="btn btn-xs" style="background:rgba(255,255,255,0.12);color:#fff" onclick="copyRaw('${escapeAttr(data.manifest_url)}')">复制 JSON 清单直链</button>
        <button class="btn btn-green btn-sm" onclick="copyTextById('directGrokPromptBox')">一键复制免传包直链指令（直接发 DAVID / Parker）</button>
      </div>
    </div>
    <div class="relay-file-grid">
      ${files.map(f => `
        <div class="relay-file-chip">
          <div class="relay-file-meta">
            <strong title="${escapeAttr(f.name)}">${escapeHtml(f.name)}</strong>
            <span>${f.kind === 'video' ? `MP4 · ${f.size_mb} MB` : (f.kind === 'manifest' ? 'JSON 清单' : `JPG · ${f.size_kb} KB`)}</span>
          </div>
          <button class="btn btn-xs" style="background:rgba(56,189,248,0.18);color:#7dd3fc;flex-shrink:0" onclick="copyRaw('${escapeAttr(f.url)}')">复制链接</button>
        </div>
      `).join('')}
    </div>
    <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px">
      <span style="font-size:11.5px;font-weight:700;color:#cbd5e1">免传 ZIP · 永久直链版 GrokBot 发布指令（复制粘贴即可触发 Metricool API 自动排期，0 次登浏览器）</span>
    </div>
    <div class="relay-prompt-box" id="directGrokPromptBox">${escapeHtml(data.direct_grok_prompt || '')}</div>
  `;
}

async function stopPublicRelay() {
  if (!CURRENT_PROJECT) return;
  if (!confirm('确定从公网 CDN 下架本期素材？（建议等 Metricool 排期成功后再下架）')) return;
  await api(`/api/projects/${encodeURIComponent(CURRENT_PROJECT.id)}/public_links`, { method: 'DELETE' });
  LAST_RELAY_DATA = null;
  await refreshRelayStatusUI();
  toast('已从公网 CDN 下架本期素材');
}

function bindIntegrationsForm() {
  const itg = META.integrations || {};
  setVal('int_mc_token', itg.metricool_api_token || '');
  setVal('int_mc_blog', itg.metricool_blog_id || '');
  setVal('int_webhook', itg.webhook_url || '');
  setVal('int_public_base', itg.public_base_url || '');
}

async function saveIntegrations() {
  const cfg = await api('/api/config');
  cfg.integrations = {
    metricool_enabled: !!getVal('int_mc_token').trim(),
    metricool_api_token: getVal('int_mc_token').trim(),
    metricool_blog_id: getVal('int_mc_blog').trim(),
    webhook_url: getVal('int_webhook').trim(),
    public_base_url: getVal('int_public_base').trim(),
  };
  await api('/api/config', { method: 'PUT', body: JSON.stringify(cfg) });
  await refreshRelayStatusUI();
  toast('渠道连接配置已保存');
}

async function openSettingsModal() {
  FULL_CONFIG = await api('/api/config');
  setVal('cfg_ds_url', FULL_CONFIG.apis.deepseek_base_url);
  setVal('cfg_ds_key', FULL_CONFIG.apis.deepseek_api_key);
  setVal('cfg_ds_model', FULL_CONFIG.apis.deepseek_model);
  setVal('cfg_img_url', FULL_CONFIG.apis.image_base_url);
  setVal('cfg_img_key', FULL_CONFIG.apis.image_api_key);
  setVal('cfg_img_model', FULL_CONFIG.apis.image_model);
  setVal('cfg_jy_root', FULL_CONFIG.paths.jianying_root);
  document.getElementById('settingsModal').classList.add('show');
}

async function saveSettings() {
  FULL_CONFIG.apis.deepseek_base_url = getVal('cfg_ds_url').trim();
  FULL_CONFIG.apis.deepseek_api_key = getVal('cfg_ds_key').trim();
  FULL_CONFIG.apis.deepseek_model = getVal('cfg_ds_model');
  FULL_CONFIG.apis.image_base_url = getVal('cfg_img_url').trim();
  FULL_CONFIG.apis.image_api_key = getVal('cfg_img_key').trim();
  FULL_CONFIG.apis.image_model = getVal('cfg_img_model').trim();
  FULL_CONFIG.paths.jianying_root = getVal('cfg_jy_root').trim();
  await api('/api/config', { method: 'PUT', body: JSON.stringify(FULL_CONFIG) });
  closeModal('settingsModal');
  toast('系统设置已保存');
}

async function openInExplorer(p) {
  if (!p) return;
  await api('/api/open_explorer', { method: 'POST', body: JSON.stringify({ path: p }) });
}
async function copyTextById(id) { await copyRaw(document.getElementById(id)?.textContent || ''); }
async function copyRaw(txt) {
  try { await navigator.clipboard.writeText(txt); toast('已复制到剪贴板'); }
  catch (_) { const ta = document.createElement('textarea'); ta.value = txt; document.body.appendChild(ta); ta.select(); document.execCommand('copy'); ta.remove(); toast('已复制到剪贴板'); }
}
function closeModal(id) {
  document.getElementById(id)?.classList.remove('show');
  if (id === 'videoModal') document.getElementById('vmPlayer')?.pause();
}

// Global Shortcuts (Ctrl+S to save, Esc to close modals)
window.addEventListener('keydown', e => {
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') {
    e.preventDefault();
    if (CURRENT_PROJECT) saveCurrentProject(false);
  }
  if (e.key === 'Escape') {
    document.querySelectorAll('.modal-mask.show').forEach(m => m.classList.remove('show'));
    closeTaskDrawer();
  }
});

window.addEventListener('resize', () => {
  requestAnimationFrame(fitDeviceToViewport);
});

window.addEventListener('DOMContentLoaded', () => {
  setupDropzone();
  init();
});
