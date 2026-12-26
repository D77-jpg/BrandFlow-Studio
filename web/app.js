let jobPollStarted = false;
let META = null;
let ACTIVE_BRAND = null;
let PROJECTS = [];
let CURRENT_PROJECT = null;
let VERIFIED_CLIPS = [];
let VAULT_PAGE = 1;
let vaultRequest = 0;
let ACTIVE_PREVIEW_SLOT = 'cover_9x16';
let PREVIEW_TIMER = null;
let ACTIVE_VIDEO_STRIP = null;
let ACTIVE_I2I_SRC = null;
let FULL_CONFIG = null;

// V2.0 Product UI state
let OVERVIEW_MODE = 'gallery';
let CAL_YEAR = new Date().getFullYear();
let CAL_MONTH = new Date().getMonth();
let ACTIVE_COMPOSER_PLAT = 'instagram';
let COMPOSER_MODE = 'single';
let IS_DIRTY = false;
let editVersion = 0;
let savedProject = null;
let previewRequest = 0;
let listRequest = 0;
const savingProjects = new WeakSet();
const changedOnServer = new WeakSet();
let kitSnapshot = '';
let integrationsSnapshot = '';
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
    id: 'instagram', name: 'Instagram', sub: '短视频与多图',
    color: '#E1306C', max: 2200, fold: 125,
    hint: '开头先说产品亮点，首条评论可补充询价方式。',
    bodyKey: 'ig_caption', bodyLabel: 'Instagram 发布文案',
    extraKey: 'ig_first_comment', extraLabel: '首条评论',
    icon: `<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2"><rect x="2" y="2" width="20" height="20" rx="5"/><path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z"/><line x1="17.5" y1="6.5" x2="17.51" y2="6.5"/></svg>`
  },
  {
    id: 'facebook', name: 'Facebook', sub: '短视频与相册',
    color: '#1877F2', max: 2000, fold: 160,
    hint: '说明适合哪些买家、能提供哪些定制服务，附上询价链接。',
    bodyKey: 'fb_caption', bodyLabel: 'Facebook 发布文案',
    icon: `<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2"><path d="M18 2h-3a5 5 0 0 0-5 5v3H7v4h3v8h4v-8h3l1-4h-4V7a1 1 0 0 1 1-1h3z"/></svg>`
  },
  {
    id: 'youtube', name: 'YouTube Shorts', sub: '短视频',
    color: '#FF0000', max: 5000, titleMax: 100,
    hint: '标题开头放产品关键词，置顶评论可邀请买家留言询价。',
    titleKey: 'yt_title', titleLabel: '视频标题',
    bodyKey: 'yt_desc', bodyLabel: '视频简介',
    extraKey: 'yt_pinned', extraLabel: '置顶评论',
    icon: `<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2"><path d="M22.54 6.42a2.78 2.78 0 0 0-1.94-2C18.88 4 12 4 12 4s-6.88 0-8.6.46a2.78 2.78 0 0 0-1.94 2A29 29 0 0 0 1 11.75a29 29 0 0 0 .46 5.33A2.78 2.78 0 0 0 3.4 19c1.72.46 8.6.46 8.6.46s6.88 0 8.6-.46a2.78 2.78 0 0 0 1.94-2 29 29 0 0 0 .46-5.25 29 29 0 0 0-.46-5.33z"/><polygon points="9.75 15.02 15.5 11.75 9.75 8.48 9.75 15.02"/></svg>`
  },
  {
    id: 'pinterest', name: 'Pinterest', sub: '竖版图片',
    color: '#E60023', max: 500, titleMax: 100,
    hint: '写清产品名称、材质和用途，方便买家搜索。',
    titleKey: 'pin_title', titleLabel: '图片标题',
    bodyKey: 'pin_desc', bodyLabel: '图片说明',
    icon: `<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"/><path d="M8 20l4-9"/><path d="M10.7 14c.437 1.263 1.43 2 2.55 2c2.071 0 3.75-1.554 3.75-4a5 5 0 1 0-9.7 1.7"/></svg>`
  },
  {
    id: 'threads', name: 'Threads', sub: '短帖',
    color: '#111827', max: 500,
    hint: '分享一个生产细节或采购建议，控制在 500 个字符内。',
    bodyKey: 'th_caption', bodyLabel: 'Threads 正文',
    icon: `<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="4"/><path d="M16 8v5a3 3 0 0 0 6 0v-1a10 10 0 1 0-3.92 7.94"/></svg>`
  },
  {
    id: 'whatsapp', name: 'WhatsApp', sub: '客户动态',
    color: '#25D366', max: 200,
    hint: '用一两句话介绍新品或交货进展，结尾可附官网。',
    bodyKey: 'wa_caption', bodyLabel: 'WhatsApp 动态配文',
    icon: `<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z"/></svg>`
  },
];

function toast(msg) {
  const el = document.getElementById('toast');
  el.textContent = msg;
  el.classList.add('show');
  clearTimeout(toast.timer);
  toast.timer = setTimeout(() => el.classList.remove('show'), 3200);
}

function formState(selector) {
  return JSON.stringify(Array.from(document.querySelectorAll(selector), el =>
    el.type === 'checkbox' ? el.checked : el.value));
}

function kitState() {
  return formState('#view-brandkit :is(input, select, textarea):not(.hl-kit-ctrl)');
}

function integrationState() {
  return formState('#view-publish input[id^="int_"]');
}

function pendingSettings() {
  const pending = [];
  if (kitSnapshot && kitSnapshot !== kitState()) pending.push('品牌设置');
  if (integrationsSnapshot && integrationsSnapshot !== integrationState()) pending.push('连接信息');
  return pending;
}

function confirmDiscardEdits(changingBrand = false) {
  const pending = changingBrand ? pendingSettings() : [];
  if (IS_DIRTY) pending.unshift('本期计划');
  return !pending.length || confirm(pending.join('、') + '还有未保存的修改。确定放弃这些修改并继续吗？');
}

function markDirty(dirty = true) {
  if (dirty) ++editVersion;
  IS_DIRTY = dirty;
  const ind = document.getElementById('saveIndicator');
  const txt = document.getElementById('saveStatusText');
  if (!ind || !txt) return;
  ind.classList.toggle('dirty', dirty);
  txt.textContent = !CURRENT_PROJECT ? '未选择计划' : dirty ? '未保存' : '已保存';
}

window.addEventListener('beforeunload', event => {
  if (!IS_DIRTY && !pendingSettings().length) return;
  event.preventDefault();
  event.returnValue = true;
});

class RequestError extends Error {}

window.addEventListener('unhandledrejection', event => {
  if (event.reason instanceof RequestError) {
    event.preventDefault();
    toast(friendlyError(event.reason));
  }
});

async function api(url, opts = {}) {
  const headers = opts.rawBody ? (opts.headers || {}) : { 'Content-Type': 'application/json', ...(opts.headers || {}) };
  let res;
  try { res = await fetch(url, { ...opts, headers }); }
  catch (error) { throw new RequestError(error.message); }
  if (!res.ok) {
    let errText = await res.text();
    try { errText = JSON.parse(errText).detail || errText; } catch (_) {}
    const error = new RequestError(errText || `HTTP ${res.status}`);
    error.status = res.status;
    throw error;
  }
  return res.json();
}

function fileUrl(p) { return p ? `/api/file?path=${encodeURIComponent(p)}&t=${Date.now()}` : ''; }
function thumbUrl(p) { return p ? `/api/vault/thumb?path=${encodeURIComponent(p)}` : ''; }
function setVal(id, v) {
  const el = document.getElementById(id);
  if (!el) return;
  el.value = v ?? '';
  if (el.tagName === 'TEXTAREA' && typeof autoSizeTextarea === 'function') autoSizeTextarea(el);
}
function getVal(id) { const el = document.getElementById(id); return el ? el.value : ''; }
function escapeHtml(s) { return String(s || '').replace(/[&<>"']/g, m => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[m])); }

// ==================== BOOTSTRAP & BRAND THEME ====================
async function init(brandId = null) {
  META = await api(brandId ? `/api/meta?brand_id=${encodeURIComponent(brandId)}` : '/api/meta');
  ACTIVE_BRAND = META.brand;
  applyBrandTheme(ACTIVE_BRAND);

  renderBrandMenu(META.brands, ACTIVE_BRAND);
  document.getElementById('topVaultChip').textContent =
    `品牌素材 ${META.vault_stats.total} · 收藏镜头 ${META.verified_clips_count}`;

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
  if (byId('view-studio').classList.contains('active')) {
    requestAnimationFrame(fitDeviceToViewport);
    if (byId('sub-canvas').classList.contains('active')) refreshLiveCanvas();
  }
  if (!jobPollStarted) {
    jobPollStarted = true;
    pollTaskCounter();
  }
}


function applyBrandTheme(brand) {
  const th = brand.theme || {};
  const accent = th.accent_color || '#C8102E';
  const dark = th.primary_dark || '#0F1219';
  document.documentElement.style.setProperty('--brand-color', accent);
  document.documentElement.style.setProperty('--brand-dark', dark);
  document.getElementById('ovBrandTitle').textContent = `${brand.name} · 内容排期`;
  document.getElementById('ovBrandSub').textContent = brand.tagline || brand.positioning || '';
}

async function switchBrand(bid) {
  const trigger = byId('brandSelect');
  if (bid === ACTIVE_BRAND.id || trigger.disabled || !confirmDiscardEdits(true)) return;
  trigger.disabled = true;
  try {
    await api(`/api/brands/${encodeURIComponent(bid)}/activate`, { method: 'POST' });
    CURRENT_PROJECT = null;
    clearVaultSelection();
    resetBrandWorkspace();
    await init(bid);
    toast(`已切换至 ${ACTIVE_BRAND.name}`);
  } finally {
    trigger.disabled = false;
    if (document.activeElement === document.body) trigger.focus({ preventScroll: true });
  }
}

// ==================== NAVIGATION ====================
function switchView(viewId) {
  document.querySelector('.sync-menu').open = false;
  document.querySelector('.stage').scrollTop = 0;
  document.querySelectorAll('.nav-item').forEach(b => b.setAttribute('aria-current', b.dataset.view === viewId ? 'page' : 'false'));
  document.querySelectorAll('.nav-item').forEach(el => el.classList.toggle('active', el.dataset.view === viewId));
  document.querySelectorAll('.view').forEach(el => el.classList.toggle('active', el.id === `view-${viewId}`));
  if (viewId !== 'overview') byId('focusVideo')?.pause();
  if (viewId !== 'studio') byId('view-studio').querySelectorAll('video').forEach(el => el.pause());
  if (viewId === 'studio' && CURRENT_PROJECT) {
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
  if (viewId === 'crawler') { loadCrawlerMeta(!!CRAWL_META); updateCrawlerTargetLabel(); }
  if (typeof autoSizeAllTextareas === 'function') autoSizeAllTextareas(byId(`view-${viewId}`) || document);
}

function switchStudioTab(sub) {
  byId('view-studio').querySelectorAll('video').forEach(el => el.pause());
  document.querySelectorAll('#view-studio .step-pill').forEach(el => el.classList.toggle('active', el.dataset.sub === sub));
  document.querySelectorAll('#view-studio .subpane').forEach(el => el.classList.toggle('active', el.id === `sub-${sub}`));
  if (sub === 'copy') { renderComposerUI(); requestAnimationFrame(fitDeviceToViewport); }
  if (sub === 'canvas') refreshLiveCanvas();
  if (sub === 'video') { renderTimeline(); renderVerifiedClipsUI(); }
  if (sub === 'qc') renderQCWall();
  updateStepperProgress();
  if (typeof autoSizeAllTextareas === 'function') autoSizeAllTextareas(byId(`sub-${sub}`) || document);
}

function switchAssetTab(asub) {
  document.querySelectorAll('#view-assets .subtab').forEach(el => el.classList.toggle('active', el.dataset.asub === asub));
  document.getElementById('asub-raw').style.display = asub === 'raw' ? 'block' : 'none';
  document.getElementById('asub-clips').style.display = asub === 'clips' ? 'block' : 'none';
  byId('vaultFilters').hidden = asub === 'clips';
  if (asub === 'clips') renderVerifiedClipsUI();
  updateBatchBar();
}

function switchOverviewMode(mode) {
  OVERVIEW_MODE = mode;
  byId('ovModeGallery').hidden = mode !== 'gallery';
  document.querySelectorAll('#view-overview .seg-btn').forEach(b => b.classList.toggle('active', b.dataset.ov === mode));
  const igEl = document.getElementById('ovModeIgGrid');
  if (igEl) igEl.style.display = mode === 'iggrid' ? 'block' : 'none';
  document.getElementById('ovModeKanban').style.display = mode === 'kanban' ? 'block' : 'none';
  document.getElementById('ovModeCalendar').style.display = mode === 'calendar' ? 'block' : 'none';
  document.getElementById('ovModeTable').style.display = mode === 'table' ? 'block' : 'none';
  if (mode === 'iggrid' && typeof renderIgFeedGridPlanner === 'function') renderIgFeedGridPlanner();
  if (mode === 'calendar') renderCalendar();
}

// ==================== OVERVIEW: KANBAN / CALENDAR / TABLE ====================
async function refreshProjects(selectFirst = false) {
  const request = ++listRequest;
  const brand = ACTIVE_BRAND;
  const res = await api(`/api/projects?brand_id=${encodeURIComponent(ACTIVE_BRAND.id)}`);
  if (request !== listRequest || brand !== ACTIVE_BRAND) return;
  PROJECTS = (res.projects || []).sort((a, b) => (a.issue_no || 0) - (b.issue_no || 0));
  updateOverviewStats();
  const dated = PROJECTS.map(p => p.scheduled_date).filter(d => /^\d{4}-\d{2}-\d{2}/.test(d || '')).sort();
  if (dated.length) {
    const [yy, mm] = dated[0].split('-').map(Number);
    CAL_YEAR = yy;
    CAL_MONTH = mm - 1;
  }
  renderProjectViews();
  if (!PROJECTS.length) {
    renderExportSummary();
    updateCrawlerTargetLabel();
    if (byId('view-publish').classList.contains('active')) refreshRelayStatusUI();
  }
  if (selectFirst && PROJECTS.length > 0 && !CURRENT_PROJECT) {
    // Prefer ready-to-review / in-progress episodes so Hero preview showcases playable video immediately
    const pick = PROJECTS.find(p => p.status === 'pending_review')
      || PROJECTS.find(p => p.status === 'producing')
      || PROJECTS.find(p => p.status === 'approved')
      || PROJECTS.find(p => p.status === 'draft')
      || PROJECTS[0];
    await openProject(pick.id, false);
  } else {
    renderFocus();
  }
}

function renderKanban() {
  const cols = META.statuses || [];
  const colColors = { draft: '#94a3b8', producing: '#2563eb', pending_review: '#f59e0b', approved: '#16a34a', published: 'var(--accent)' };
  document.getElementById('kanbanBoard').innerHTML = cols.map(st => {
    const items = visibleProjects().filter(p => (p.status || 'draft') === st.id);
    const cards = items.map(p => {
      const hasTitle = !!p.title_cn;
      const hasVisual = !!(p.cover_thumb || (p.i2i_count || 0) > 0);
      const hasClips = (p.clips_count || 0) > 0;
      const hasPkg = !!p.has_export;
      return `
      <div class="kb-card" onclick="openProject('${p.id}', true)">
        <div class="kb-thumb">
          ${p.cover_thumb ? `<img src="${thumbUrl(p.cover_thumb)}" loading="lazy" />` : `<div style="height:100%;display:flex;align-items:center;justify-content:center;color:#64748b;font-size:11.5px;font-weight:700">${escapeHtml(p.sku_code)}</div>`}
          <span class="kb-issue-pill">第 ${p.issue_no} 期</span>
          ${p.has_export ? '<span class="kb-v3-pill">已打包</span>' : ''}
        </div>
        <div class="kb-body">
          <div class="kb-title">${escapeHtml(p.title_cn)}</div>
          <div class="kb-meta">
            <span>${escapeHtml(p.sku_cn || p.sku_code)}</span>
            <span>${escapeHtml(p.scheduled_date || '待排期')}</span>
          </div>
          <div class="kb-lamps" title="主题、配图、镜头和打包进度">
            <div class="kb-lamp ${hasTitle ? 'on done' : ''}"><i></i><span>主题</span></div>
            <div class="kb-lamp ${hasVisual ? 'on done' : ''}"><i></i><span>配图</span></div>
            <div class="kb-lamp ${hasClips ? 'on' : ''}"><i></i><span>镜头</span></div>
            <div class="kb-lamp ${hasPkg ? 'on done' : ''}"><i></i><span>打包</span></div>
          </div>
          <div class="kb-foot" onclick="event.stopPropagation()">
            <button class="btn btn-dark btn-xs" style="flex:1;justify-content:center" onclick="openProject('${p.id}', true)">进入工坊</button>
            ${p.has_export ? `<button class="btn btn-soft btn-xs" onclick="openProject('${p.id}', false).then(opened => opened && switchView('publish'))">分发</button>` : ''}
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
    const matched = visibleProjects().filter(p => (p.scheduled_date || '').startsWith(iso));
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
  document.getElementById('campaignTableBody').innerHTML = visibleProjects().map(p => `
    <tr>
      <td><strong>第 ${p.issue_no} 期 · ${escapeHtml(p.title_cn)}</strong></td>
      <td>${escapeHtml(p.sku_code)} · ${escapeHtml(p.sku_cn)}</td>
      <td>${escapeHtml(p.scheduled_date || '未排期')}</td>
      <td>${p.clips_count} 镜头 · ${p.i2i_count} 精修图 ${p.has_export ? '· 已打包' : ''}</td>
      <td><span class="status-tag st-${p.status}">${statusLabels[p.status] || p.status}</span></td>
      <td>
        <div style="display:flex;gap:6px">
          <button class="btn btn-dark btn-xs" onclick="openProject('${p.id}', true)">进入工坊</button>
          <button class="btn btn-ghost btn-xs" onclick="openProject('${p.id}', false).then(opened => opened && switchView('publish'))">分发</button>
          <button class="btn btn-ghost btn-xs" onclick="removeCampaign('${p.id}')">删除</button>
        </div>
      </td>
    </tr>
  `).join('') || '<tr><td colspan="6" class="muted" style="text-align:center;padding:24px">暂无内容计划</td></tr>';
}

// ==================== OPEN / BIND / SAVE PROJECT ====================
let projectRequest = 0;
async function openProject(pid, jumpToStudio = false, discardConfirmed = false) {
  if (IS_DIRTY && !discardConfirmed) {
    if (pid === CURRENT_PROJECT?.id) {
      if (jumpToStudio) switchView('studio');
      return true;
    }
    if (!confirmDiscardEdits()) return false;
  }
  const request = ++projectRequest;
  const version = editVersion;
  const project = await api(`/api/projects/${pid}`);
  if (request !== projectRequest || (project.brand_id && project.brand_id !== ACTIVE_BRAND.id)) return false;
  if (version !== editVersion) {
    toast('刚刚有新修改，请保存后再切换计划');
    return false;
  }
  clearTimeout(PREVIEW_TIMER);
  ++previewRequest;
  CURRENT_PROJECT = project;
  savedProject = structuredClone(project);
  PREVIEW_SLIDE_IDX = 0;
  const hasAnyVid = !!(CURRENT_PROJECT?.outputs?.video_report?.main_9x16?.file) ||
    (CURRENT_PROJECT?.timeline_clips || []).some(c => c.type === 'video' && c.abs_path);
  const slideCnt = (CURRENT_PROJECT?.i2i_images || []).length;
  // Auto-select 'video' for video posts, or 'image' (multi-slide carousel) for carousel-only posts
  PREVIEW_MEDIA_MODE = hasAnyVid ? 'video' : (slideCnt > 0 ? 'image' : 'video');
  document.querySelectorAll('.device-toolbar [data-pmode]').forEach(b => b.classList.toggle('active', b.dataset.pmode === PREVIEW_MEDIA_MODE));
  bindProjectToForm();
  renderFocus();
  renderProjectHeading();
  if (byId('view-publish').classList.contains('active') && !jumpToStudio) refreshRelayStatusUI();
  markDirty(false);
  if (jumpToStudio) switchView('studio');
  else if (byId('view-studio').classList.contains('active') && byId('sub-canvas').classList.contains('active')) refreshLiveCanvas();
  return true;
}

function renderProjectHeading() {
  if (!CURRENT_PROJECT) return;
  document.getElementById('railCampTitle').textContent = `第 ${CURRENT_PROJECT.issue_no} 期 · ${CURRENT_PROJECT.title_cn}`;
  document.getElementById('stCampHeader').textContent = `第 ${CURRENT_PROJECT.issue_no} 期 · ${CURRENT_PROJECT.title_cn}`;
  document.getElementById('stCampMeta').textContent = `${ACTIVE_BRAND.name} · ${CURRENT_PROJECT.sku_code} (${CURRENT_PROJECT.sku_cn}) · 排期 ${CURRENT_PROJECT.scheduled_date || '未设'}`;
  document.getElementById('pubCampName').textContent = `第 ${CURRENT_PROJECT.issue_no} 期 · ${CURRENT_PROJECT.title_cn}`;
  updateCrawlerTargetLabel();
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

  restoreVoiceLines(p);

  const fx = vp.cover_bg_x ?? 55;
  const fy = vp.cover_bg_y ?? 50;
  setVal('vp_x', fx);
  setVal('vp_y', fy);
  document.getElementById('lblFocusX').textContent = `${fx}%`;
  document.getElementById('lblFocusY').textContent = `${fy}%`;

  // V3.2 aesthetic & video style controls
  const defAe = ACTIVE_BRAND?.aesthetic_preset || (['genesis', 'velaturo'].includes(ACTIVE_BRAND?.id) ? 'editorial_minimal' : 'studio_proof');
  const ae = p.aesthetic_preset || defAe;
  const mm = p.minimal_mark || (ae === 'editorial_minimal' ? 'center_logo' : 'none');
  const gp = p.grade_preset || 'original';
  const dt = p.dual_track_ig_clean !== undefined ? !!p.dual_track_ig_clean : (ae === 'editorial_minimal');
  syncAestheticBarUI(ae, mm, gp, dt);
  setVal('v3VideoStyle', p.video_style || (ae === 'editorial_minimal' ? 'quiet_film' : 'studio_proof'));
  const subChk = byId('v3ShowSubs');
  if (subChk) subChk.checked = p.show_subtitles !== undefined ? !!p.show_subtitles : true;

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
  p.sku_code = getVal('p_sku_code') || p.sku_code;
  const skuObj = (ACTIVE_BRAND.product_lines || []).find(x => x.code === p.sku_code);
  if (skuObj) { p.sku_name = skuObj.name; p.sku_cn = skuObj.cn; }
  p.scheduled_date = getVal('p_sched_date');
  p.template_id = getVal('p_template_id') || p.template_id;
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

  p.voiceover_lines = readVoiceLines();

  p.visual_picks = p.visual_picks || {};
  p.visual_picks.cover_bg_x = parseInt(getVal('vp_x') || '55', 10);
  p.visual_picks.cover_bg_y = parseInt(getVal('vp_y') || '50', 10);
  p.visual_picks.cover_bg_pos = `${p.visual_picks.cover_bg_x}% ${p.visual_picks.cover_bg_y}%`;

  const activeAeBtn = document.querySelector('#stAestheticPills .ae-pill.active');
  if (activeAeBtn) p.aesthetic_preset = activeAeBtn.dataset.ae;
  if (byId('stMinimalMark')) p.minimal_mark = getVal('stMinimalMark') || 'none';
  if (byId('stGradePreset')) p.grade_preset = getVal('stGradePreset') || 'original';
  if (byId('stDualTrack')) p.dual_track_ig_clean = !!byId('stDualTrack').checked;
  if (byId('v3VideoStyle')) p.video_style = getVal('v3VideoStyle') || 'studio_proof';
  if (byId('v3ShowSubs')) p.show_subtitles = !!byId('v3ShowSubs').checked;
}

function syncAestheticBarUI(ae, mm, gp, dt) {
  document.querySelectorAll('#stAestheticPills .ae-pill').forEach(btn => {
    btn.classList.toggle('active', btn.dataset.ae === ae);
  });
  setVal('stMinimalMark', mm || 'none');
  setVal('stGradePreset', gp || 'original');
  const dtEl = byId('stDualTrack');
  if (dtEl) dtEl.checked = !!dt;
  const mmWrap = byId('stMinimalMarkWrap');
  if (mmWrap) mmWrap.style.opacity = ae === 'editorial_minimal' ? '1' : '0.52';
}

function selectAestheticPreset(presetId) {
  if (!CURRENT_PROJECT) return;
  const curMark = getVal('stMinimalMark') || 'center_logo';
  const nextMark = presetId === 'editorial_minimal' ? (curMark === 'none' ? 'center_logo' : curMark) : 'none';
  const nextDual = presetId === 'editorial_minimal' ? true : !!byId('stDualTrack')?.checked;
  syncAestheticBarUI(presetId, nextMark, getVal('stGradePreset') || 'original', nextDual);
  if (byId('v3VideoStyle')) {
    setVal('v3VideoStyle', presetId === 'editorial_minimal' ? 'quiet_film' : 'studio_proof');
  }
  pullFormIntoProject();
  markDirty(true);
  scheduleLivePreview();
}

function onAestheticControlChange() {
  if (!CURRENT_PROJECT) return;
  pullFormIntoProject();
  markDirty(true);
  scheduleLivePreview();
}

// Compare against the last loaded version so a background task cannot be
// erased by a tab that still shows the earlier plan.
function mergeProjectEdits(base, draft, latest) {
  const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
  const merged = structuredClone(latest);
  let conflict = false;
  function apply(target, original, edited) {
    for (const [key, value] of Object.entries(edited)) {
      const before = original?.[key];
      if (same(value, before) || same(value, target[key])) continue;
      if (!same(target[key], before)) conflict = true;
      target[key] = value;
    }
  }
  const { copy, visual_picks, i2i_images, outputs, revision, updated_at, folder_name, ...fields } = draft;
  apply(merged, base, fields);
  apply(merged.copy ||= {}, base.copy, copy || {});
  apply(merged.visual_picks ||= {}, base.visual_picks, visual_picks || {});
  // Keep both local removals and images added by other tasks.
  const key = item => item.id || item.abs_path;
  const initial = new Set((base.i2i_images || []).map(key));
  const keep = new Set((i2i_images || []).map(key));
  merged.i2i_images = (latest.i2i_images || []).filter(item => !initial.has(key(item)) || keep.has(key(item)));
  const existing = new Set(merged.i2i_images.map(key));
  merged.i2i_images.push(...(i2i_images || []).filter(item => !initial.has(key(item)) && !existing.has(key(item))));
  return { merged, conflict };
}

async function saveCurrentProject(silent = false) {
  const project = CURRENT_PROJECT;
  if (!project) return false;
  if (byId('stStatusSelect').disabled) {
    toast('正在更新计划状态，请稍后再试');
    return false;
  }
  if (savingProjects.has(project)) {
    toast('正在保存，请稍后再试');
    return false;
  }
  savingProjects.add(project);
  const version = editVersion;
  const stillCurrent = () => project === CURRENT_PROJECT && version === editVersion;
  try {
    pullFormIntoProject();
    const draft = structuredClone(project);
    const url = `/api/projects/${project.id}`;
    const put = data => api(url, {
      method: 'PUT', headers: { 'If-Match': `"${data.revision || '0'}"` }, body: JSON.stringify(data),
    });
    let saved, mergedChanges = false;
    if (!changedOnServer.has(project)) {
      try {
        saved = await put(draft);
      } catch (error) {
        if (error.status !== 412 || !stillCurrent()) throw error;
      }
    }
    if (!saved) {
      const latest = await api(url);
      if (!stillCurrent()) return false;
      const { merged, conflict } = mergeProjectEdits(savedProject, draft, latest);
      if (conflict && !confirm('同一处内容已在别处更新。要用此处的修改覆盖它吗？取消后会保留当前草稿。')) {
        markDirty();
        return false;
      }
      saved = await put(merged);
      mergedChanges = true;
    }
    if (project !== CURRENT_PROJECT) return false;
    if (!stillCurrent()) {
      // Rebase the new edits without replacing the field the user is typing in.
      if (!mergedChanges) {
        project.revision = saved.revision;
        savedProject = saved;
      }
      toast('已保存上一版，刚才的修改还需保存');
      return false;
    }
    changedOnServer.delete(project);
    savedProject = structuredClone(saved);
    Object.assign(project, saved);
    if (mergedChanges) bindProjectToForm();
    renderProjectHeading();
    markDirty(false);
    if (!silent) toast('本期计划已保存');
    try { await refreshProjects(false); }
    catch { toast('计划已保存，总览暂时未能刷新'); }
    if (!stillCurrent()) return false;
    updateStepperProgress();
    return true;
  } catch (error) {
    if (project === CURRENT_PROJECT) {
      markDirty();
      toast('保存未完成。' + friendlyError(error));
    }
    return false;
  } finally {
    savingProjects.delete(project);
  }
}

function updateStepperProgress() {
  if (!CURRENT_PROJECT) return;
  const c = CURRENT_PROJECT.copy || {};
  const out = CURRENT_PROJECT.outputs || {};
  const enabled = PLATFORM_DEFS.filter(p => ACTIVE_BRAND.active_platforms?.includes(p.id));
  const doneCopy = enabled.length > 0 && enabled.every(p => c[p.bodyKey]?.trim() && (!p.titleKey || c[p.titleKey]?.trim()));
  const doneCanvas = !!(out.visuals_map && Object.keys(out.visuals_map).length) || !!(CURRENT_PROJECT.visual_picks?.cover_bg);
  const doneVideo = !!(out.video_report?.main_9x16?.file);
  const doneQc = ['approved', 'published'].includes(CURRENT_PROJECT.status);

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
  document.getElementById('btnToggleBrief').textContent = open ? '收起要点' : '编辑要点';
}

function onMetaFieldChange() {
  pullFormIntoProject();
  renderProjectHeading();
  renderBriefSummary();
  markDirty(true);
}

function renderBriefSummary() {
  if (!CURRENT_PROJECT) return;
  const p = CURRENT_PROJECT;
  const tpl = (META?.templates || []).find(t => t.id === p.template_id);
  const briefTxt = (p.topic_brief || '').trim();
  document.getElementById('briefSummaryChips').innerHTML = `
    <span class="brief-chip accent">${escapeHtml(tpl ? tpl.name.split('（')[0] : '内容要点')}</span>
    <span class="muted" style="font-size:12px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;min-width:0;flex:1" title="${escapeHtml(briefTxt)}">${escapeHtml(briefTxt || '点击「编辑要点」，填写本期想向买家介绍的内容。')}</span>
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
    iphone: 'iPhone 16 Pro · 模拟预览',
    android: 'Galaxy S25 Ultra · 模拟预览',
    desktop: '电脑端 · 模拟预览',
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
  byId('copyCombined').hidden = !pl.titleKey && !pl.extraKey;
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
        <div class="mini-plat-preview">${escapeHtml(body || '暂无文案，点击填写')}</div>
      </div>
    `;
  }).join('');

  updateComposerMetricsAndPhone();
  renderComplianceRadar();
  if (typeof autoSizeAllTextareas === 'function') autoSizeAllTextareas(byId('composerSinglePane'));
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
  updateStepperProgress();
  updateComposerMetricsAndPhone();
  renderComplianceRadar();
  if (typeof autoSizeAllTextareas === 'function') autoSizeAllTextareas(byId('composerSinglePane'));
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
    foldEl.textContent = body.length > pl.fold ? `· 约 ${pl.fold} 字后可能折叠` : '';
  } else {
    foldEl.textContent = '';
  }

  // Extract hashtags & UTM
  const tags = body.match(/#[A-Za-z0-9_]+/g) || [];
  const hasUtm = /utm_source=/i.test(body) || (pl.id === 'pinterest' && /utm_source=/i.test(c.pin_link || ''));
  const domain = (ACTIVE_BRAND?.website || '').replace(/^https?:\/\//i, '').split('/')[0].replace(/^www\./i, '').toLowerCase();
  const hasDomain = domain && body.toLowerCase().includes(domain);
  document.getElementById('compUtmBadge').innerHTML = hasUtm
    ? '<span class="utm-chip">已添加来源追踪</span>'
    : (hasDomain ? '<span class="utm-chip" style="background:#eff6ff;color:#1d4ed8">已提及官网</span>' : '<span class="muted" style="font-size:11.5px">未提及官网</span>');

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
          <span style="font-size:11px;color:#64748b;font-weight:700">主页预览</span>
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
  const allText = PLATFORM_DEFS.flatMap(p => [c[p.titleKey], c[p.bodyKey], c[p.extraKey]]).filter(Boolean).join(' ').trim();
  const tooLong = PLATFORM_DEFS.filter(p =>
    (c[p.bodyKey] || '').length > p.max || (p.titleKey && (c[p.titleKey] || '').length > p.titleMax)
  ).map(p => p.name);
  const forbiddenDisclaimers = ['not a factory photo', 'ai product illustration', 'not actual production footage', 'process illustration', 'illustrative visual', 'not an actual'];
  const badDisc = forbiddenDisclaimers.filter(t => allText.toLowerCase().includes(t));

  const exclTerms = (ACTIVE_BRAND?.exclusions || '').split(/[,，;；]/).map(s => s.trim().toLowerCase()).filter(s => s.length >= 2);
  const badExcl = exclTerms.filter(t => allText.toLowerCase().includes(t));

  const hasEmoji = /[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u.test(allText);
  const hasUtm = /utm_source=./i.test(allText) || /utm_source=./i.test(c.pin_link || '');
  const hasVideo = !!(CURRENT_PROJECT?.outputs?.video_report?.main_9x16?.file) || (CURRENT_PROJECT?.timeline_clips || []).some(x => x.type === 'video');

  const items = allText ? [
    { ok: !badDisc.length, txt: badDisc.length ? `请核对说明「${badDisc[0]}」` : '未见免责声明' },
    { ok: !badExcl.length, txt: badExcl.length ? `请检查排除词「${badExcl[0]}」` : '无排除词' },
    { ok: !hasEmoji, txt: hasEmoji ? '含表情符号，请确认' : '无表情符号' },
    { ok: !tooLong.length, txt: tooLong.length ? `${tooLong.join('、')} 字数超限` : '标题和正文未超限' },
    { ok: hasUtm, txt: hasUtm ? '含追踪链接' : '未添加来源追踪' },
    { ok: hasVideo, txt: hasVideo ? '已有视频' : '未添加视频' },
  ] : [];
  const passed = items.filter(x => x.ok).length;
  const score = items.length ? Math.round((passed / items.length) * 100) : 0;
  const ring = document.getElementById('complianceRing');
  const arc = document.getElementById('complianceRingArc');
  const scoreTxt = document.getElementById('complianceScoreTxt');
  const scoreSub = document.getElementById('complianceScoreSub');
  if (ring && arc && scoreTxt) {
    const circ = 100.53;
    arc.setAttribute('stroke-dashoffset', (circ * (1 - score / 100)).toFixed(2));
    scoreTxt.textContent = allText ? String(score) : '–';
    ring.classList.toggle('warn', score >= 65 && score < 100);
    ring.classList.toggle('bad', !!allText && score < 65);
    if (scoreSub) {
      scoreSub.textContent = allText ? `已通过 ${passed} / ${items.length} 项检查` : '填写文案后自动检查';
    }
  }
  document.getElementById('complianceRadar').innerHTML = items.map(it =>
    `<span class="radar-pill ${it.ok ? 'ok' : 'warn'}">${it.ok ? '✓' : '!'} ${escapeHtml(it.txt)}</span>`
  ).join('');
}

// These two channels use the same fields as the distribution package.
const extraPublishChannels = [
  {id:'linkedin', name:'LinkedIn', bodyKey:'li_caption', extraKey:'li_comment', color:'#0a66c2', icon:''},
  {id:'tiktok', name:'TikTok', bodyKey:'ig_caption', color:'#111318', icon:''},
];

function copyPlatformText(platform, part) {
  const pl = [...PLATFORM_DEFS, ...extraPublishChannels].find(x => x.id === platform);
  const c = CURRENT_PROJECT?.copy || {};
  if (!pl) return;
  if (part) return copyRaw(c[pl[part + 'Key']]);
  return copyRaw([c[pl.titleKey], c[pl.bodyKey], c[pl.extraKey]].filter(Boolean).join('\n\n'));
}

function copyActivePlatformText(part) {
  return copyPlatformText(ACTIVE_COMPOSER_PLAT, part);
}

function canApplyGeneratedContent(project, version) {
  if (project !== CURRENT_PROJECT) {
    toast('生成已完成，可回到原计划查看');
    return false;
  }
  changedOnServer.add(project);
  if (version !== editVersion) {
    toast('生成期间内容有修改，已保留手动编辑的内容');
    return false;
  }
  return true;
}

async function rewriteActivePlatform(action) {
  if (!CURRENT_PROJECT) return;
  const pl = PLATFORM_DEFS.find(x => x.id === ACTIVE_COMPOSER_PLAT) || PLATFORM_DEFS[0];
  if (!await saveCurrentProject(true)) return;
  const project = CURRENT_PROJECT;
  const version = editVersion;
  toast(`AI 正在精修 ${pl.name} 文案...`);
  try {
    const res = await api(`/api/projects/${project.id}/rewrite_field`, {
      method: 'POST', body: JSON.stringify({ field_key: pl.bodyKey, action }),
    });
    if (!canApplyGeneratedContent(project, version)) return;
    savedProject.copy[pl.bodyKey] = res.text;
    CURRENT_PROJECT.copy[pl.bodyKey] = res.text;
    setVal(`c_${pl.bodyKey}`, res.text);
    renderComposerUI();
    markDirty(false);
    toast(`${pl.name} 文案已精修完成`);
  } catch (e) {
    alert(`文案修改失败：${friendlyError(e)}`);
  }
}

async function generateCopyWithAI() {
  if (!CURRENT_PROJECT) return;
  if (!await saveCurrentProject(true)) return;
  const project = CURRENT_PROJECT;
  const version = editVersion;
  const btn = document.getElementById('btnGenCopy');
  btn.disabled = true; btn.textContent = 'AI 撰稿中...';
  try {
    const res = await api(`/api/projects/${project.id}/generate_copy`, { method: 'POST', body: JSON.stringify({}) });
    if (!canApplyGeneratedContent(project, version)) return;
    savedProject.copy = structuredClone(res.copy);
    CURRENT_PROJECT.copy = res.copy;
    bindProjectToForm();
    markDirty(false);
    toast('各平台英文文案已生成，请核对后发布');
  } catch (e) {
    alert(`文案生成失败：${friendlyError(e)}`);
  } finally {
    btn.disabled = false; btn.textContent = 'AI 生成各平台文案';
  }
}

async function generateVoiceoverWithAI() {
  if (!CURRENT_PROJECT) return;
  if (!await saveCurrentProject(true)) return;
  const project = CURRENT_PROJECT;
  const version = editVersion;
  const btn = document.getElementById('btnGenVoScript');
  btn.disabled = true; btn.textContent = '正在生成旁白…';
  try {
    const res = await api(`/api/projects/${project.id}/generate_vo_script`, { method: 'POST', body: JSON.stringify({}) });
    if (!canApplyGeneratedContent(project, version)) return;
    const lines = res.lines || [];
    writeVoiceLines(lines);
    savedProject.voiceover_lines = [...CURRENT_PROJECT.voiceover_lines];
    savedProject.timeline_clips = structuredClone(CURRENT_PROJECT.timeline_clips);
    renderTimeline();
    toast(`已生成 ${lines.length} 句旁白，请核对镜头顺序`);
  } catch (e) {
    alert(`旁白生成失败：${friendlyError(e)}`);
  } finally {
    btn.disabled = false; btn.textContent = 'AI 生成旁白';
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
  ++previewRequest;
  clearTimeout(PREVIEW_TIMER);
  PREVIEW_TIMER = setTimeout(refreshLiveCanvas, 180);
}

async function refreshLiveCanvas() {
  if (!CURRENT_PROJECT) return;
  pullFormIntoProject();
  clearTimeout(PREVIEW_TIMER);
  const request = ++previewRequest;
  const project = CURRENT_PROJECT;
  const res = await api('/api/preview_html', {
    method: 'POST',
    body: JSON.stringify({ project: CURRENT_PROJECT, slot: ACTIVE_PREVIEW_SLOT }),
  });
  if (request !== previewRequest || project !== CURRENT_PROJECT) return;
  const vp = document.getElementById('liveViewport');
  const frame = document.getElementById('liveCanvasFrame');
  const scale = Math.min(408 / res.width, 560 / res.height);
  vp.style.width = `${Math.round(res.width * scale)}px`;
  vp.style.height = `${Math.round(res.height * scale)}px`;
  frame.style.width = `${res.width}px`;
  frame.style.height = `${res.height}px`;
  frame.style.transform = `scale(${scale})`;
  frame.srcdoc = res.html;
  const ratioMap = {
    cover_9x16: '9:16',
    ig_clean_cover_9x16: '9:16 · IG 纯净',
    pin_2x3: '2:3',
    post_4x5: '4:5',
    cover_16x9: '16:9',
  };
  const specBadge = document.getElementById('darkroomSpecBadge');
  if (specBadge) specBadge.textContent = `${res.width}×${res.height} · ${ratioMap[ACTIVE_PREVIEW_SLOT] || 'PRO'}`;
  toggleLiveGuides();
}

function toggleLiveGuides() {
  const is916 = ACTIVE_PREVIEW_SLOT === 'cover_9x16' || ACTIVE_PREVIEW_SLOT === 'ig_clean_cover_9x16';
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
        <button class="btn btn-soft btn-xs" onclick="assignPick('pin_bg', ${i})">用于 Pinterest</button>
        <button class="btn btn-soft btn-xs" onclick="assignPick('post45_bg', ${i})">设为 4:5 配图</button>
        <button class="btn btn-ghost btn-xs" onclick="removeI2I(${i})">删除</button>
      </div>
    </div>
  `).join('') || '<div class="muted" style="grid-column:1/-1;padding:12px">暂无配图。请到「素材库」选择图片，或上传实拍图。</div>';
}

async function assignPick(slot, idx) {
  const img = CURRENT_PROJECT.i2i_images[idx];
  if (!img) return;
  CURRENT_PROJECT.visual_picks[slot] = img.abs_path;
  if (slot === 'post45_bg') CURRENT_PROJECT.visual_picks.yt169_right = img.abs_path;
  markDirty(); if (!await saveCurrentProject(true)) return;
  refreshLiveCanvas();
  renderComposerUI();
  toast('已选用这张图片');
}

async function removeI2I(idx) {
  CURRENT_PROJECT.i2i_images.splice(idx, 1);
  markDirty(); if (!await saveCurrentProject(true)) return;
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
  ruler.hidden = !clips.length;
  document.querySelector('.timeline-hint').hidden = !clips.length;
  ruler.innerHTML = Array.from({ length: ticks + 1 }, (_, i) => {
    const sec = (totalWithOutro / ticks) * i;
    return `<span>${sec.toFixed(1)}s</span>`;
  }).join('');

  if (!clips.length) {
    vLane.innerHTML = `<div class="track-hint">添加镜头后可预览画面顺序</div>`;
    aLane.innerHTML = `<div class="track-hint">可为每个镜头添加旁白</div>`;
    sLane.innerHTML = `<div class="track-hint">字幕随旁白显示</div>`;
    return;
  }

  vLane.innerHTML = clips.map((c, i) => {
    const w = Math.max(8, ((parseFloat(c.duration || 3) / totalWithOutro) * 100));
    return `
      <div class="nle-v-block" style="flex:${w.toFixed(2)} 1 0" title="#${i + 1} ${escapeHtml(c.label || '')} (${c.duration}s)" onclick="scrollToClipCard(${i})">
        <img src="${thumbUrl(c.abs_path)}" loading="lazy" />
        <span>#${i + 1} · ${escapeHtml(c.step_title || c.label || `${c.duration}s`)}</span>
      </div>`;
  }).join('') + `<div class="nle-v-block" style="flex:${((outroSec / totalWithOutro) * 100).toFixed(2)} 1 0;background:linear-gradient(135deg,#0f172a,var(--accent));display:flex;align-items:center;justify-content:center"><span style="position:static;text-align:center">片尾</span></div>`;

  aLane.innerHTML = clips.map((c, i) => {
    const dur = parseFloat(c.duration || 3);
    const w = Math.max(8, (dur / totalWithOutro) * 100);
    const bars = Array.from({ length: Math.max(6, Math.min(22, Math.round(dur * 3.5))) }, (_, bi) => {
      const h = 4 + ((i * 7 + bi * 13) % 13);
      return `<i class="nle-wave-bar" style="height:${h}px"></i>`;
    }).join('');
    return `<div class="nle-a-block" style="flex:${w.toFixed(2)} 1 0" title="旁白 ${i + 1}: ${escapeHtml(c.vo_line || '待配音')}">${bars}</div>`;
  }).join('') + `<div class="nle-a-block" style="flex:${((outroSec / totalWithOutro) * 100).toFixed(2)} 1 0;background:rgba(var(--accent-rgb),0.22);border-color:rgba(var(--accent-rgb),0.5);justify-content:center;font-size:9px;color:#fff;font-weight:800;white-space:nowrap">音乐</div>`;

  sLane.innerHTML = clips.map((c, i) => {
    const w = Math.max(8, ((parseFloat(c.duration || 3) / totalWithOutro) * 100));
    const sub = (c.vo_line || c.step_title || `镜头 ${i + 1}`).slice(0, 26);
    return `<div class="nle-s-block" style="flex:${w.toFixed(2)} 1 0" title="${escapeHtml(c.vo_line || '')}">${escapeHtml(sub)}</div>`;
  }).join('') + `<div class="nle-s-block outro" style="flex:${((outroSec / totalWithOutro) * 100).toFixed(2)} 1 0;justify-content:center">无字幕</div>`;
}

function scrollToClipCard(idx) {
  const rows = document.querySelectorAll('#timelineList .clip-row');
  const el = rows[idx];
  if (!el) return;
  el.scrollIntoView({ behavior: 'smooth', block: 'center' });
  el.style.borderColor = 'var(--accent)';
  setTimeout(() => { el.style.borderColor = ''; }, 1100);
}

function updateVoiceHint() {
  const count = (CURRENT_PROJECT?.timeline_clips || []).filter(c => c.type === 'video').length;
  const lines = readVoiceLines().length;
  const hint = byId('voiceHint');
  hint.classList.toggle('mismatch', !!count && lines > count);
  hint.textContent = !count ? '生成配音视频前，请先添加视频镜头。' :
    lines > count ? `有 ${count} 段视频和 ${lines} 行旁白。请把同一镜头的旁白写在一行，避免遗漏。` :
    `共 ${count} 段视频。每行旁白对应一段，成片时长会随配音调整。`;
}

function renderTimeline() {
  updateVoiceHint();
  const clips = CURRENT_PROJECT?.timeline_clips || [];
  const total = clips.reduce((a, c) => a + parseFloat(c.duration || 0), 0);
  document.getElementById('timelineTotalDur').textContent = clips.length ? `${clips.length} 段镜头 · 共 ${total.toFixed(1)} 秒（不含片尾）` : '';
  renderNleVisualTrack(clips, total);
  document.getElementById('timelineList').innerHTML = clips.map((c, i) => `
    <div class="clip-row ${c.type === 'image' ? 'img-clip' : ''}">
      <div class="clip-layout">
        <img class="clip-thumb" src="${thumbUrl(c.abs_path)}" />
        <div>
          <div class="clip-top">
            <strong style="font-size:13px">#${i + 1} · ${escapeHtml(c.label || '')}</strong>
            <div style="display:flex;gap:4px">
              <button class="btn btn-ghost btn-xs" ${i === 0 ? 'disabled' : ''} onclick="moveClip(${i}, -1)">上移</button>
              <button class="btn btn-ghost btn-xs" ${i === clips.length - 1 ? 'disabled' : ''} onclick="moveClip(${i}, 1)">下移</button>
              <button class="btn btn-ghost btn-xs" onclick="delClip(${i})">移除</button>
            </div>
          </div>
          <div class="clip-inputs">
            ${c.type === 'video' ? `
              <label>起点（秒）<input type="number" step="0.1" min="0" value="${c.start}" onchange="editClip(${i},'start',this.valueAsNumber)" /></label>
              <label>终点（秒）<input type="number" step="0.1" min="0" value="${c.end}" onchange="editClip(${i},'end',this.valueAsNumber)" /></label>`
              : '<span class="clip-effect">图片自动缓慢放大</span>'}
            <label>成片时长（秒）<input type="number" step="0.1" min="0.1" value="${c.duration}" onchange="editClip(${i},'duration',this.valueAsNumber)" /></label>
            <label>主体位置<select onchange="editClip(${i},'focus',this.value)">
              <option value="center" ${c.focus==='center'?'selected':''}>居中主体</option>
              <option value="left" ${c.focus==='left'?'selected':''}>偏左主体</option>
              <option value="right" ${c.focus==='right'?'selected':''}>偏右主体</option>
            </select></label>
          </div>
          <div class="clip-texts">
            <input type="text" value="${escapeHtml(c.step_title || '')}" placeholder="镜头标题（显示在左上角）" onchange="editClip(${i},'step_title',this.value)" />
            <input type="text" value="${escapeHtml(c.step_sub || '')}" placeholder="补充说明" onchange="editClip(${i},'step_sub',this.value)" />
          </div>
          <input type="text" class="clip-vo-input" value="${escapeHtml(c.vo_line || '')}" placeholder="${c.type === 'video' ? '输入这段镜头的英文旁白，用于配音和字幕' : '图片备注（仅视频镜头参与配音）'}" oninput="editClipVo(${i}, this.value)" />
        </div>
      </div>
    </div>
  `).join('') || '<div class="muted" style="padding:18px;text-align:center;border:1px dashed var(--border);border-radius:9px">还没有镜头。可从「收藏镜头」添加，或到素材库截取视频片段。</div>';
}

function editClip(i, k, v) {
  const clip = CURRENT_PROJECT.timeline_clips[i];
  if ((k === 'start' && v >= clip.end) || (k === 'end' && v <= clip.start)) {
    toast('终点必须晚于起点');
  } else if (['start','end','duration'].includes(k) && (!Number.isFinite(v) || v < 0 || (k !== 'start' && !v))) {
    toast('请填写有效的秒数，终点和成片时长须大于零');
  } else {
    clip[k] = v;
    markDirty();
  }
  renderTimeline();
}
function videoClips() {
  return (CURRENT_PROJECT?.timeline_clips || []).filter(c => c.type === 'video');
}

// Empty lines in the middle are intentional silent shots. Never shift the
// following narration forward, or discard unassigned lines from a draft.
function trimVoiceLines(lines) {
  const result = lines.map(line => (line || '').trim());
  while (result.length && !result.at(-1)) result.pop();
  return result;
}

function readVoiceLines() {
  return trimVoiceLines(getVal('v3VoiceLines').split(/\r?\n/));
}

function writeVoiceLines(lines, updateBox = true) {
  const next = trimVoiceLines(lines);
  CURRENT_PROJECT.voiceover_lines = next;
  videoClips().forEach((clip, i) => { clip.vo_line = next[i] || ''; });
  if (updateBox) setVal('v3VoiceLines', next.join('\n'));
}

function restoreVoiceLines(project) {
  const clips = videoClips();
  const lines = project.voiceover_lines || [];
  const assigned = clips.map(clip => clip.vo_line || '');
  // Older versions stripped blank rows and kept clip edits separately.
  if (assigned.some(Boolean)) {
    const tail = lines.slice(clips.length);
    writeVoiceLines([...assigned, ...tail]);
  } else {
    writeVoiceLines(lines);
  }
}

function syncAddedClip() {
  writeVoiceLines(readVoiceLines());
}

function onVoiceoverEdit() {
  if (!CURRENT_PROJECT) return;
  writeVoiceLines(readVoiceLines(), false);
  renderTimeline();
  markDirty();
}

function editClipVo(i, value) {
  const clip = CURRENT_PROJECT.timeline_clips[i];
  clip.vo_line = value.trim();
  if (clip.type === 'video') {
    const lines = readVoiceLines();
    const index = videoClips().indexOf(clip);
    while (lines.length <= index) lines.push('');
    lines[index] = value;
    writeVoiceLines(lines);
  }
  updateVoiceHint();
  renderNleVisualTrack(CURRENT_PROJECT.timeline_clips, CURRENT_PROJECT.timeline_clips.reduce((sum, c) => sum + Number(c.duration || 0), 0));
  markDirty();
}

function changeClipOrder(i, offset) {
  const clips = CURRENT_PROJECT.timeline_clips;
  const j = i + offset;
  if (!clips[i] || !clips[j]) return;
  const extra = readVoiceLines().slice(videoClips().length);
  if (offset) [clips[i], clips[j]] = [clips[j], clips[i]];
  else clips.splice(i, 1);
  writeVoiceLines([...videoClips().map(c => c.vo_line), ...extra]);
  markDirty();
  renderTimeline();
}
function moveClip(i, d) { changeClipOrder(i, d); }
function delClip(i) { changeClipOrder(i, 0); }

// ==================== ASSETS, DRAG-UPLOAD & VERIFIED CLIPS ====================
async function loadVault(page = 1) {
  VAULT_PAGE = page;
  const sku = document.getElementById('v_sku').value || 'ALL';
  const mt = document.getElementById('v_type').value || 'all';
  const sc = document.getElementById('v_scope').value || 'all';
  const q = document.getElementById('v_q').value || '';
  const request = ++vaultRequest;
  const data = await api(`/api/vault?brand_id=${encodeURIComponent(ACTIVE_BRAND.id)}&sku_code=${encodeURIComponent(sku)}&media_type=${encodeURIComponent(mt)}&source_scope=${encodeURIComponent(sc)}&q=${encodeURIComponent(q)}&page=${page}&page_size=25`);
  if (request !== vaultRequest) return;
  if (page === 1 && sku === 'ALL' && mt === 'all' && sc === 'all' && !q) {
    renderAssetStack(data.items);
  }
  const maxPage = Math.max(1, Math.ceil(data.total / data.page_size));
  document.getElementById('vaultPageInfo').textContent = `共 ${data.total} 条 · 第 ${page} / ${maxPage} 页`;
  document.getElementById('btnPrevPage').disabled = page <= 1;
  document.getElementById('btnNextPage').disabled = page >= maxPage;

  document.getElementById('vaultGrid').innerHTML = data.items.map(it => {
    const isImg = it.media_type === 'image';
    const isSel = isImg && SELECTED_VAULT_PATHS.has(it.abs_path);
    const encP = encodeURIComponent(it.abs_path).replaceAll("'", '%27');
    const encN = encodeURIComponent(it.file_name).replaceAll("'", '%27');
    return `
    <div class="asset-card ${isSel ? 'selected' : ''}">
      <div class="asset-thumb">
        <button class="asset-open" aria-label="预览 ${escapeHtml(it.file_name)}" onclick="onVaultClick('${encP}','${it.media_type}','${encN}')">
          ${thumb(it.abs_path)}
          <span class="asset-badge">${isImg ? '图片' : '视频'}${!isImg && it.duration ? ' · ' + _fmtSec(it.duration) : ''}</span>
        </button>
        ${isImg ? `<label class="asset-chk-wrap" title="选择图片，批量处理"><input type="checkbox" aria-label="选择 ${escapeHtml(it.file_name)}" ${isSel ? 'checked' : ''} onchange="toggleVaultSelect('${encP}', this.checked)" /></label>` : ''}
      </div>
      <button class="asset-name" onclick="this.parentElement.querySelector('.asset-open').click()">${escapeHtml(it.file_name)}</button>
      <div class="asset-meta">
        <span>${it.is_upload ? '已入库' : '本地素材'}</span>
        <span>${it.width && it.height ? it.width + ' × ' + it.height : escapeHtml(productLabel(it.sku_code))}</span>
      </div>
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
  bar.classList.toggle('show', onAssets && !byId('vaultFilters').hidden && n > 0);
}

function pictureResult(result, total) {
  const count = result?.count ?? result?.items?.length ?? 0;
  return `已将 ${count} 张图片加入本期` + (total > count ? `，${total - count} 张未处理成功` : '');
}

async function runBatchAutoPurify() {
  if (!CURRENT_PROJECT) return alert('请先选择或创建一个内容计划');
  const paths = Array.from(SELECTED_VAULT_PATHS);
  if (!paths.length) return;
  const goal = getVal('batchPurifyGoal') || 'auto_blank_oem';
  const brand = ACTIVE_BRAND;
  await startProjectJob('auto_purify', { source_paths: paths, goal, custom_logo_text: 'YOUR LOGO', flip_h: false },
    res => toast(pictureResult(res, paths.length)));
  if (brand === ACTIVE_BRAND) clearVaultSelection();
}

// Collection settings and progress
function crawlerDomains() {
  const checked = Array.from(document.querySelectorAll('.cr-store-chk:checked'), el => el.value);
  const custom = getVal('cr_custom_domains').split(/[\n,;，；]+/).map(s => s.trim()).filter(Boolean);
  return [...new Set([...checked, ...custom])];
}

function crawlerLinks() {
  return getVal('cr_direct_urls').split(/\r?\n/).map(s => s.trim()).filter(Boolean);
}

function renderAssetRadar() {
  if (currentQueue) return;
  const width = `宽度至少 ${getVal('cr_min_width')} 像素`;
  const duration = `最长 ${getVal('cr_max_sec')} 秒`;
  const info = {
    shopify: `已选 ${crawlerDomains().length} 个网站`,
    direct_url: `已填 ${crawlerLinks().length} 条链接`,
    web_image: width,
    youtube: duration,
  };
  setRadarTelemetryStage(0, {rfVal0:'待开始', rfVal1:'待检查', rfVal2: CRAWL_MODE === 'youtube' ? duration : width, rfVal3:'待保存'}, info[CRAWL_MODE]);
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
  byId('crawlPlanHint').textContent = CURRENT_PROJECT ? '处理后的图片会加入当前计划。' : '未选择计划，采集的素材将保存在素材库。';
  const el = document.getElementById('crawlerTargetProjectBadge');
  if (!el) return;
  el.textContent = CURRENT_PROJECT
    ? `当前计划 · 第 ${CURRENT_PROJECT.issue_no} 期 · ${CURRENT_PROJECT.title_cn}`
    : '未选择计划';
}

async function loadCrawlerMeta(historyOnly = false) {
  if (!ACTIVE_BRAND) return;
  const brandId = ACTIVE_BRAND.id;
  const meta = await api(`/api/crawler/meta?brand_id=${encodeURIComponent(brandId)}`);
  if (brandId !== ACTIVE_BRAND.id) return;
  CRAWL_META = meta;
  if (historyOnly) return renderCrawlerHistory(CRAWL_META.history || []);
  const draft = crawlDrafts.get(brandId);
  if (draft) {
    for (const id of crawlInputs) setVal(id, draft[id]);
  }
  const sku = draft?.cr_sku || CURRENT_PROJECT?.sku_code;
  if (sku && [...byId('cr_sku').options].some(option => option.value === sku)) setVal('cr_sku', sku);
  const stores = CRAWL_META.benchmark_stores || [];
  const storeBox = document.getElementById('crStoreList');
  if (storeBox) {
    storeBox.innerHTML = stores.map((st, idx) => `
      <label class="store-chip">
        <input type="checkbox" class="cr-store-chk" value="${escapeHtml(st.domain)}" ${idx < 2 ? 'checked' : ''} onchange="renderAssetRadar()" />
        <span>${escapeHtml(st.name.split(' (')[0])}<small>${escapeHtml(st.domain)}</small></span>
      </label>
    `).join('') || '<span class="muted">还没有同行网站，可在下方填写域名</span>';
  }
  const bl = document.getElementById('crBlacklistPreview');
  if (bl) {
    bl.innerHTML = exclusionChips(CRAWL_META.exclusions) || '暂无排除词，可在品牌中心添加';
  }
  renderCrawlerHistory(CRAWL_META.history || []);
  updateCrawlerTargetLabel();
  onCrawlerSkuChange();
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
  document.getElementById('cr_limit_label').textContent = mode === 'youtube' ? '最多采集视频（条）' : mode === 'direct_url' ? '最多采集数量' : '最多采集图片（张）';
  byId('cr_limit').max = mode === 'youtube' ? 10 : mode === 'direct_url' ? 15 : 30;
  setVal('cr_limit', mode === 'youtube' ? 4 : 8);
  renderAssetRadar();
}

function onCrawlerSkuChange() {
  const code = getVal('cr_sku');
  const sku = (ACTIVE_BRAND?.product_lines || []).find(p => p.code === code);
  const kwEl = document.getElementById('cr_keywords');
  if (sku && kwEl) {
    kwEl.placeholder = `留空按「${sku.name}」搜索，或输入英文关键词`;
  }
  renderAssetRadar();
}

function toggleCrawlerPurifyOpts() {
  const on = !!document.getElementById('cr_auto_purify_chk')?.checked;
  const opts = document.getElementById('crAutoPurifyOpts');
  if (opts) opts.style.display = on ? 'grid' : 'none';
}

async function startCrawlJob() {
  if (!ACTIVE_BRAND) return;
  if (currentQueue) return toast('上一次采集还在进行，请等待完成。');
  const sku_code = getVal('cr_sku') || 'CRAWL';
  const keywords = getVal('cr_keywords').trim();
  const limit = byId('cr_limit').valueAsNumber;
  if (!Number.isInteger(limit) || limit < 1 || !byId('cr_limit').reportValidity()) {
    return toast('请输入 1 到 ' + byId('cr_limit').max + ' 之间的采集数量');
  }
  const min_width = parseInt(getVal('cr_min_width') || '1000', 10);
  const max_video_sec = parseInt(getVal('cr_max_sec') || '120', 10);

  const domains = crawlerDomains();
  const direct_urls = crawlerLinks();
  if (CRAWL_MODE === 'shopify' && !domains.length) return alert('请选择同行网站，或填写 Shopify 店铺域名');
  if (CRAWL_MODE === 'direct_url' && !direct_urls.length) return alert('请至少粘贴一条有效的图片或 YouTube 链接');
  if (CRAWL_MODE === 'direct_url' && direct_urls.length > 15) return toast('每次最多可检查 15 个链接，请分批提交');

  const autoChk = CRAWL_MODE !== 'youtube' && !!document.getElementById('cr_auto_purify_chk')?.checked;
  const auto_purify_goal = autoChk ? (getVal('cr_auto_goal') || 'auto_blank_oem') : '';
  const auto_purify_max = parseInt(getVal('cr_auto_max') || '4', 10);

  const projectId = CURRENT_PROJECT?.id;
  const brandId = ACTIVE_BRAND.id;
  const queue = beginCrawlPreview(brandId, sku_code);
  byId('crawlPreviewTitle').textContent = '本次采集';
  byId('scanDetails').open = true;
  byId('crawlerResultGrid').replaceChildren();
  byId('btnPurifyAllCrawled').style.display = 'none';
  byId('crawlerResultSummary').textContent = '正在查找素材…';
  setRadarTelemetryStage(0, { rfVal0: '查找中', rfVal1: '待检查', rfVal3: '待保存' }, '正在查找素材…');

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
  }).catch(error => {
    failCrawlPreview(queue, error.message);
    return {};
  });
  if (!job_id) return;

  watchJob(job_id, async res => {
    if (queue !== currentQueue) return;
    currentQueue = null;
    const st = res?.stats || {};
    const saved = st.saved || 0;
    setRadarTelemetryStage(4, {
      rfVal0: '查找完成',
      rfVal1: `跳过 ${st.blocked_blacklist || 0} 项`,
      rfVal2: `跳过 ${st.skipped_quality_or_dup || 0} 项`,
      rfVal3: `已保存 ${saved} 项`,
    }, `采集完成，已保存 ${saved} 项素材`);
    renderCrawlResults(res);
    await loadCrawlerMeta(true);
    await loadVault(1);
    const meta = await api(`/api/meta?brand_id=${encodeURIComponent(brandId)}`);
    if (brandId !== ACTIVE_BRAND.id) return;
    META.vault_stats = meta.vault_stats;
    updateOverviewStats();
    if (res?.purified_items?.length && projectId && projectId === CURRENT_PROJECT?.id) {
      await refreshJobProject(projectId);
    }
    toast(`已保存 ${saved} 项素材` + (res?.purified_items?.length ? `，其中 ${res.purified_items.length} 张已处理` : ''));
  }, j => {
    if (queue !== currentQueue) return;
    previewNewUploads(queue);
    const p = j.progress || 0;
    const label = taskProgress({...j, kind:'crawl'});
    byId('crawlerResultSummary').textContent = `${label} · ${p}%`;
    const saving = /入库|净化|已处理链接|下载高清/.test(j.message || '');
    const checking = saving || /候选图/.test(j.message || '');
    setRadarTelemetryStage(saving ? 3 : checking ? 1 : 0, {
      rfVal0: '查找中', rfVal1: checking ? '检查中' : '待检查', rfVal3: saving ? '处理中' : '待保存',
    }, label);
  }, error => failCrawlPreview(queue, error));
}

function renderCrawlResults(res) {
  const items = res?.items || [];
  const purified = res?.purified_items || [];
  LAST_CRAWL_ITEMS = items;
  const st = res?.stats || {};
  document.getElementById('crawlerResultSummary').innerHTML = `
    <div class="qc-badges" style="margin-bottom:4px">
      <div class="qc-badge">已保存 ${st.saved || 0} 个</div>
      <div class="qc-badge">含排除词，已跳过 ${st.blocked_blacklist || 0} 个</div>
      <div class="qc-badge">画质不符或重复，已跳过 ${st.skipped_quality_or_dup || 0} 个</div>
      ${purified.length ? `<div class="qc-badge">已处理 ${purified.length} 张图片</div>` : ''}
    </div>
  `;
  const hasImgs = items.some(x => x.media_type === 'image');
  const btnAll = document.getElementById('btnPurifyAllCrawled');
  if (btnAll) btnAll.style.display = hasImgs ? 'inline-flex' : 'none';

  document.getElementById('crawlerResultGrid').innerHTML = items.map(it => {
    const encP = encodeURIComponent(it.abs_path).replaceAll("'", '%27');
    const encN = encodeURIComponent(it.file_name).replaceAll("'", '%27');
    return `
      <div class="crawl-item-card">
        <img src="${thumbUrl(it.abs_path)}" onclick="onVaultClick('${encP}','${it.media_type}','${encN}')" style="cursor:pointer" />
        <div class="crawl-item-foot">
          <div style="font-size:11.5px;font-weight:700;white-space:nowrap;overflow:hidden;text-overflow:ellipsis" title="${escapeHtml(it.title || it.file_name)}">${escapeHtml(it.file_name)}</div>
          <div class="muted" style="font-size:10.5px">${escapeHtml(it.source || '')}</div>
          ${it.media_type === 'image'
            ? `<button class="btn btn-primary btn-xs" style="justify-content:center" onclick="purifySingleCrawled('${encP}')">去标并加入本期</button>`
            : `<button class="btn btn-dark btn-xs" style="justify-content:center" onclick="onVaultClick('${encP}','video','${encN}')">截取镜头</button>`}
        </div>
      </div>
    `;
  }).join('') || '<div class="muted" style="grid-column:1/-1;padding:18px;text-align:center">没有找到符合条件的新素材。可更换关键词或调整筛选条件。</div>';
}

async function purifySingleCrawled(encPath) {
  if (!CURRENT_PROJECT) return alert('请先选择或新建一个内容计划');
  const p = decodeURIComponent(encPath);
  const goal = getVal('cr_auto_goal') || 'auto_blank_oem';
  await startProjectJob('auto_purify', { source_paths: [p], goal, custom_logo_text: 'YOUR LOGO', flip_h: false },
    () => toast('图片已处理并加入本期'));
}

async function purifyAllCrawledImages() {
  if (!CURRENT_PROJECT) return alert('请先选择或新建一个内容计划');
  const imgPaths = LAST_CRAWL_ITEMS.filter(x => x.media_type === 'image').map(x => x.abs_path);
  if (!imgPaths.length) return;
  const goal = getVal('cr_auto_goal') || 'auto_blank_oem';
  await startProjectJob('auto_purify', { source_paths: imgPaths, goal, custom_logo_text: 'YOUR LOGO', flip_h: false },
    res => toast(pictureResult(res, imgPaths.length)));
}

function productLabel(code) {
  const sku = (code || '').replace(/^crawled_/i, '');
  const line = ACTIVE_BRAND?.product_lines?.find(x => x.code === sku);
  return line?.cn || line?.name || sku;
}

async function renderCrawlerHistory(list) {
  const cnt = document.getElementById('crawlHistoryCount');
  const box = document.getElementById('crawlerHistoryList');
  if (cnt) cnt.textContent = `${list.length} 条`;
  if (!box) return;
  const modeNames = { shopify: '同行网站', web_image: '图片搜索', youtube: 'YouTube 视频', direct_url: '指定链接' };
  const recent = list.slice(0, 8);
  const brandId = ACTIVE_BRAND.id;
  const source = CRAWL_META;
  const files = await resolveHistoryItems(recent, brandId).catch(() => new Map());
  if (ACTIVE_BRAND.id !== brandId || source !== CRAWL_META) return;
  box.innerHTML = recent.map(h => {
    const dt = new Date((h.created_at || 0) * 1000).toLocaleString('zh-CN', { hour12: false });
    return `
      <div class="crawl-hist-row">
        <div>
          <strong style="color:var(--text)">${escapeHtml(modeNames[h.source_mode] || h.source_mode)} · ${escapeHtml(productLabel(h.sku_code))}</strong>
          <div class="muted" style="font-size:11px">${escapeHtml([h.keywords, dt].filter(Boolean).join(' · '))}</div>
        </div>
        <div class="history-images">${(h.items || []).slice(0,3).map(it => {
          const path = files.get(it.abs_path || it.file_name);
          return path ? thumb(path, it.file_name) : '';
        }).join('')}</div>
        <div style="display:flex;align-items:center;gap:8px;flex-shrink:0">
          <span class="status-tag ${h.stats?.saved ? 'st-approved' : 'st-draft'}">已保存 ${h.stats?.saved || 0}</span>
          <button class="btn btn-ghost btn-xs" ${h.items?.length ? '' : 'disabled'}>去查看</button>
        </div>
      </div>
    `;
  }).join('') || '<div class="muted" style="padding:10px 0">暂无采集记录</div>';
  box.querySelectorAll('button').forEach((button, i) => {
    button.onclick = () => showCrawlRecord(recent[i], files);
  });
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
  const brandId = ACTIVE_BRAND.id;
  const files = Array.from(fileList);
  byId('fileUploadInput').value = '';
  if (!files.length) return;
  const sku = document.getElementById('v_sku').value === 'ALL' ? 'UPLOAD' : document.getElementById('v_sku').value;
  let okCount = 0;
  for (const f of files) {
    if (brandId === ACTIVE_BRAND.id) statusEl.textContent = `正在上传 ${f.name} (${(f.size / 1024 / 1024).toFixed(1)} MB)...`;
    try {
      await api(`/api/brands/${encodeURIComponent(brandId)}/upload?filename=${encodeURIComponent(f.name)}&sku_code=${encodeURIComponent(sku)}`, {
        method: 'POST', rawBody: true, body: f,
      });
      okCount++;
    } catch (e) {
      alert(`上传 ${f.name} 失败：${friendlyError(e)}`);
    }
  }
  if (brandId !== ACTIVE_BRAND.id) return;
  statusEl.textContent = okCount === files.length ? `已上传 ${okCount} 个文件` :
    `上传完成 ${okCount} / ${files.length}，有 ${files.length - okCount} 个文件未上传成功`;
  toast(statusEl.textContent);
  if (!okCount) return;
  const meta = await api(`/api/meta?brand_id=${encodeURIComponent(brandId)}`);
  if (brandId !== ACTIVE_BRAND.id) return;
  META.vault_stats = meta.vault_stats;
  updateOverviewStats();
  await loadVault(1);
}

async function loadVerifiedClips() {
  const brand = ACTIVE_BRAND;
  const res = await api(`/api/brands/${encodeURIComponent(brand.id)}/clips`);
  if (brand !== ACTIVE_BRAND) return;
  VERIFIED_CLIPS = res.clips || [];
  byId('clipCount').textContent = VERIFIED_CLIPS.length;
  byId('kpiClips').textContent = VERIFIED_CLIPS.length;
  renderClipFilm();
  byId('topVaultChip').textContent = `品牌素材 ${META.vault_stats.total} · 收藏镜头 ${VERIFIED_CLIPS.length}`;
  renderVerifiedClipsUI();
}

function renderVerifiedClipsUI() {
  document.getElementById('vclipsCount').textContent = `${VERIFIED_CLIPS.length} 条收藏镜头`;
  document.getElementById('verifiedClipsGrid').innerHTML = VERIFIED_CLIPS.map(c => `
    <div class="vclip-card">
      <img src="${thumbUrl(c.abs_path)}" />
      <div class="vclip-body">
        <div style="font-weight:700;font-size:13px">${escapeHtml(c.name)}</div>
        <div class="muted">${c.start}–${c.end} 秒 · 成片 ${c.duration} 秒 · ${escapeHtml(c.tag === '已核验无标' ? '已收藏' : c.tag || '已收藏')}</div>
        <div style="display:flex;gap:6px;margin-top:auto">
          <button class="btn btn-primary btn-xs" style="flex:1;justify-content:center" onclick="useVerifiedClip('${c.id}')">+ 插入时间轴</button>
          <button class="btn btn-ghost btn-xs" onclick="delVerifiedClip('${c.id}')">移除</button>
        </div>
      </div>
    </div>
  `).join('') || '<div class="muted" style="grid-column:1/-1;padding:18px">暂无收藏镜头</div>';

  document.getElementById('studioVerifiedClips').innerHTML = VERIFIED_CLIPS.map(c => `
    <div style="display:flex;align-items:center;gap:10px;border:1px solid var(--border);border-radius:8px;padding:8px;margin-bottom:8px;background:#fff">
      <img src="${thumbUrl(c.abs_path)}" style="width:72px;height:50px;object-fit:cover;border-radius:5px;background:#11141c" />
      <div style="flex:1;min-width:0">
        <div style="font-weight:650;font-size:12.5px;overflow-wrap:anywhere">${escapeHtml(c.name)}</div>
        <div class="muted" style="font-size:11.5px" title="${escapeHtml(c.step_title)}">${c.start}–${c.end} 秒 · 成片 ${c.duration} 秒</div>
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
  syncAddedClip();
  markDirty(); if (!await saveCurrentProject(true)) return;
  renderTimeline();
  toast(`已添加镜头 ${c.name}`);
}

async function delVerifiedClip(cid) {
  if (!confirm('将这个镜头移出收藏？已加入计划的镜头会保留。')) return;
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

let videoStripRequest = 0;
async function openVideoClipper(absPath, fileName) {
  const request = ++videoStripRequest;
  ACTIVE_VIDEO_STRIP = null;
  document.getElementById('vmTitle').textContent = `截取镜头 · ${fileName}`;
  document.getElementById('vmPlayer').src = fileUrl(absPath);
  document.getElementById('filmstripGrid').innerHTML = '<div class="muted" style="grid-column:1/-1;padding:12px">正在预览视频画面…</div>';
  document.getElementById('videoModal').classList.add('show');

  let data;
  try {
    data = await api(`/api/vault/filmstrip?path=${encodeURIComponent(absPath)}&max_frames=12`);
  } catch (err) {
    if (request === videoStripRequest) byId('filmstripGrid').textContent = '视频预览失败，请检查原文件后重试。';
    return;
  }
  if (request !== videoStripRequest) return;
  ACTIVE_VIDEO_STRIP = data;
  const nextIdx = (CURRENT_PROJECT?.timeline_clips?.length || 0) + 1;
  setVal('vm_start', data.duration > 0.5 ? 0.5 : 0);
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
  if (!CURRENT_PROJECT) return toast('请先选择或新建一个计划');
  if (!ACTIVE_VIDEO_STRIP) return toast('请等待视频预览加载完成');
  const source = ACTIVE_VIDEO_STRIP;
  const project = CURRENT_PROJECT;
  const ts = byId('vmPlayer').currentTime;
  const res = await api('/api/vault/extract_frame', {
    method: 'POST', body: JSON.stringify({ abs_path: ACTIVE_VIDEO_STRIP.abs_path, ts, tag: CURRENT_PROJECT.id }),
  });
  if (source !== ACTIVE_VIDEO_STRIP || project !== CURRENT_PROJECT) return;
  CURRENT_PROJECT.visual_picks.cover_bg = res.abs_path;
  CURRENT_PROJECT.visual_picks.yt169_left = res.abs_path;
  markDirty(); if (!await saveCurrentProject(true)) return;
  toast(`已提取 ${ts.toFixed(1)} 秒处的画面作为封面`);
}

async function addVideoClipToTimeline(saveToLibrary = false) {
  if (!CURRENT_PROJECT) return toast('请先选择或新建一个计划');
  if (!ACTIVE_VIDEO_STRIP) return toast('请等待视频预览加载完成');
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
  if (clip.start < 0 || clip.end <= clip.start || clip.end > ACTIVE_VIDEO_STRIP.duration + .05 || clip.duration <= 0 || clip.zoom <= 0) {
    return toast('请检查起止时间、成片时长和放大倍数，终点须晚于起点且不超过视频长度');
  }
  CURRENT_PROJECT.timeline_clips.push(clip);
  syncAddedClip();
  markDirty(); if (!await saveCurrentProject(true)) return;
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

function switchRetouchTab(tab) {
  const modes = {quick:'rtPaneQuick', local:'rtPaneLocal', ai:'rtPaneAI'};
  for (const [name, id] of Object.entries(modes)) {
    const button = document.querySelector(`[data-editor="${name}"]`);
    button.classList.toggle('active', name === tab);
    button.setAttribute('aria-pressed', String(name === tab));
    byId(id).hidden = name !== tab;
  }
  if (tab === 'local') retouch.start();
}

function selectAutoGoal(goal) {
  ACTIVE_AUTO_GOAL = goal;
  document.querySelectorAll('#autoGoalList .auto-goal-card').forEach(c => c.classList.toggle('active', c.dataset.goal === goal));
  const customWrap = document.getElementById('autoCustomLogoWrap');
  const lblWrap = document.getElementById('autoLabel')?.closest('.field');
  if (customWrap) customWrap.style.display = goal === 'auto_your_brand' ? 'flex' : 'none';
  if (lblWrap) lblWrap.style.gridColumn = goal === 'auto_your_brand' ? '' : '1 / -1';
  const lblMap = {
    auto_blank_oem: '去除标志',
    auto_your_brand: '客户定制位示意',
    auto_hd_restore: '提升清晰度',
  };
  const stem = (ACTIVE_I2I_SRC?.file_name || '').replace(/\.[^.]+$/, '').slice(0, 12);
  setVal('autoLabel', `${lblMap[goal] || '图片处理'}${stem ? ' · ' + stem : ''}`);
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
  retouch.dispose();
  switchRetouchTab('quick');
  byId('i2iModal').querySelector('.modal-box').scrollTop = 0;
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
  await startProjectJob('auto_purify', body, () => toast('图片已处理并加入本期'));
}

async function submitRealRetouch() {
  if (!ACTIVE_I2I_SRC || !CURRENT_PROJECT) return toast('请先选择或新建一个内容计划');
  const source = ACTIVE_I2I_SRC;
  const projectId = CURRENT_PROJECT.id;
  const button = byId('rtSave');
  if (button.disabled) return;
  const body = {
    source_abs_path: source.abs_path,
    label: getVal('rtLabel') || '实拍精修图',
    ...retouch.values(),
  };
  byId('rtPaneLocal').inert = true;
  button.disabled = true;
  button.textContent = '正在保存…';
  let res;
  try {
    res = await api(`/api/projects/${projectId}/retouch`, {method:'POST', body:JSON.stringify(body)});
  } catch (error) {
    if (source === ACTIVE_I2I_SRC) {
      byId('rtPaneLocal').inert = false;
      button.disabled = false;
      button.textContent = '重新保存';
    }
    return toast('图片未能保存。' + friendlyError(error));
  }
  const stillOpen = source === ACTIVE_I2I_SRC && byId('i2iModal').classList.contains('show');
  if (stillOpen) closeModal('i2iModal');
  if (res.async && res.job_id) {
    watchProjectJob(res.job_id, projectId, () => toast('图片已修好，可在任务中心查看成图'));
  } else {
    const result = res.result || res;
    if (!result.abs_path) return toast('未能读取修好的图片，请重新打开计划查看');
    if (stillOpen) showRetouchResult(result.abs_path);
    if (CURRENT_PROJECT?.id !== projectId) return toast('图片已修好并加入原计划');
    await refreshJobProject(projectId);
    toast('图片已修好并加入本期');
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
  markDirty(); if (!await saveCurrentProject(true)) return;
  renderStudioPools();
  closeModal('i2iModal');
  toast('图片已加入本期');
}

async function submitI2ITransform() {
  if (!ACTIVE_I2I_SRC || !CURRENT_PROJECT) return;
  const body = {
    source_abs_path: ACTIVE_I2I_SRC.abs_path,
    prompt: getVal('i2iPrompt'), size: getVal('i2iSize'), label: getVal('i2iLabel') || '品牌效果图',
  };
  closeModal('i2iModal');
  await startProjectJob('i2i', body, () => toast('AI 图片已生成'));
}

// Keep the destination selected at submission time, even if the user
// changes plans before the server returns a task number.
async function startProjectJob(action, payload, onDone) {
  const projectId = CURRENT_PROJECT.id;
  const { job_id } = await api(`/api/projects/${projectId}/${action}`, {
    method: 'POST', body: payload ? JSON.stringify(payload) : undefined,
  });
  watchProjectJob(job_id, projectId, onDone);
}

async function refreshJobProject(projectId) {
  const project = CURRENT_PROJECT;
  if (project?.id !== projectId) return false;
  if (!IS_DIRTY && !savingProjects.has(project)) return openProject(projectId, false);
  const latest = await api(`/api/projects/${projectId}`);
  if (project !== CURRENT_PROJECT) return false;
  changedOnServer.add(project);
  // Keep text inputs, cursor and manual image choices intact during editing.
  const { merged } = mergeProjectEdits(savedProject, project, latest);
  project.i2i_images = merged.i2i_images;
  project.visual_picks = merged.visual_picks;
  project.outputs = merged.outputs;
  renderStudioPools();
  renderQCWall();
  renderExportSummary();
  updateStepperProgress();
  return false;
}

function watchProjectJob(jobId, projectId, onDone) {
  watchJob(jobId, async result => {
    if (projectId !== CURRENT_PROJECT?.id) return toast('任务已完成，可在原计划中查看');
    if (!await refreshJobProject(projectId)) return toast('任务已完成，当前编辑内容已保留');
    await onDone?.(result);
  });
}

async function triggerRenderVisuals() {
  if (!await saveCurrentProject(true)) return;
  await startProjectJob('render_visuals', null, () => {
    switchStudioTab('qc');
    toast('配图已生成，请检查预览');
  });
}

async function triggerBuildVideos() {
  if (!await saveCurrentProject(true)) return;
  await startProjectJob('build_videos', null, () => {
    switchStudioTab('qc');
    toast('无配音视频已生成');
  });
}

async function triggerBuildVideosV3() {
  if (!await saveCurrentProject(true)) return;
  const voice = getVal('v3VoiceSelect') || 'en-US-AndrewMultilingualNeural';
  const enable_gpu_sr = byId('v3GpuSrCheck')?.checked ?? true;
  const video_style = getVal('v3VideoStyle') || 'studio_proof';
  const show_subtitles = byId('v3ShowSubs')?.checked ?? true;
  const count = videoClips().length;
  const voiceover_lines = readVoiceLines();
  if (!count) return toast('请先从素材库添加视频镜头');
  if (voiceover_lines.length > count) return toast('旁白行数超过视频镜头数，请合并多出的行后再制作');
  await startProjectJob('build_videos_v3', { voice, enable_gpu_sr, voiceover_lines, video_style, show_subtitles }, () => {
    switchStudioTab('qc');
    toast(video_style === 'quiet_film' ? '静奢极简片已生成，请检查预览' : '配音视频已生成，请检查字幕和声音');
  });
}

async function triggerAutoPipeline() {
  if (!await saveCurrentProject(true)) return;
  await startProjectJob('auto_pipeline', null, () => {
    switchView('studio');
    switchStudioTab('qc');
    toast('自动制作完成，请审核本期内容');
  });
}

async function triggerExport() {
  if (!await saveCurrentProject(true)) return;
  await startProjectJob('export', null, () => {
    switchView('publish');
    toast('本期内容已打包');
  });
}

async function updateStatusFromStudio(status = getVal('stStatusSelect')) {
  const project = CURRENT_PROJECT;
  if (!project) return false;
  const select = byId('stStatusSelect');
  if (select.disabled) return false;
  if (savingProjects.has(project)) {
    select.value = project.status;
    toast('计划正在保存，请稍后再更改状态');
    return false;
  }
  select.disabled = true;
  const previous = project.status;
  try {
    await api(`/api/projects/${project.id}/status`, { method: 'PATCH', body: JSON.stringify({ status }) });
    if (project !== CURRENT_PROJECT) return false;
    project.status = status;
    savedProject.status = status;
    changedOnServer.add(project);
    select.value = status;
    try { await refreshProjects(false); }
    catch { toast('状态已保存，总览暂时未能刷新'); return false; }
    if (project !== CURRENT_PROJECT) return false;
    updateStepperProgress();
    toast('状态已更新');
    return true;
  } catch (error) {
    if (project === CURRENT_PROJECT) select.value = project.status = previous;
    throw error;
  } finally {
    select.disabled = false;
  }
}

async function approveAndGoPublish() {
  if (!CURRENT_PROJECT || (IS_DIRTY && !await saveCurrentProject(true))) return;
  if (!await updateStatusFromStudio('approved') || IS_DIRTY) return;
  switchView('publish');
  toast('已批准，可打包或复制文案');
}

async function removeCampaign(pid) {
  if (!confirm('确定删除该内容计划？（不会删除硬盘上已导出的成品文件夹）')) return;
  await api(`/api/projects/${pid}`, { method: 'DELETE' });
  if (CURRENT_PROJECT?.id === pid) {
    CURRENT_PROJECT = null;
    markDirty(false);
  }
  await refreshProjects(true);
  toast('已删除计划');
}

function visualName(key, index) {
  const names = {
    cover_9x16:'竖版封面 · 9:16', cover_16x9:'横版封面 · 16:9',
    ig_clean_cover_9x16:'IG 纯净封面 · 9:16', ig_clean_post_4x5:'IG 纯净主图 · 4:5',
    post_4x5:'帖子配图 · 4:5', bonus_4x5:'补充配图 · 4:5',
    pin_2x3:'Pinterest 配图 · 2:3', carousel_overview:'轮播图总览',
  };
  if (names[key]) return names[key];
  const match = key.match(/^(catalog|carousel|pin)_(\d+)(?:_([a-z]))?$/i);
  if (!match) return `配图 ${index + 1}`;
  const type = {catalog:'产品介绍图', carousel:'轮播图', pin:'Pinterest 配图'};
  return `${type[match[1].toLowerCase()]} ${Number(match[2])}${match[3]?.toUpperCase() || ''}`;
}

function renderQCWall() {
  const out = CURRENT_PROJECT?.outputs || {};
  const vr = out.video_report || {};
  const vmap = out.visuals_map || {};
  const badges = [];
  const video = vr.main_9x16;
  if (video?.file) {
    const specs = [
      video.width && video.height && `${video.width} × ${video.height}`,
      video.duration != null && `${video.duration} 秒`,
    ].filter(Boolean).join(' · ');
    badges.push(`<div class="qc-badge">主视频 ${escapeHtml(specs)}</div>`);
    if (video.black_frames != null) {
      const count = Number(video.black_frames);
      if (Number.isFinite(count)) badges.push(`<div class="qc-badge ${count ? 'warn' : ''}">${count ? `发现 ${count} 帧黑屏，请检查视频` : '未发现黑屏画面'}</div>`);
    }
    if (video.lufs != null) badges.push(`<details class="audio-details"><summary>声音参数</summary>平均响度 ${escapeHtml(String(video.lufs))} LUFS</details>`);
  } else {
    badges.push(`<div class="qc-badge warn">尚未生成主视频</div>`);
  }
  badges.push(`<div class="qc-badge ${Object.keys(vmap).length ? '' : 'warn'}">已生成配图 ${Object.keys(vmap).length} 张</div>`);
  document.getElementById('qcBadges').innerHTML = badges.join('');

  document.getElementById('qcVideoPlayer').innerHTML = video?.file
    ? `<video controls style="width:100%;max-height:440px;background:#000;border-radius:9px" src="${fileUrl(vr.main_9x16.file)}"></video>`
    : '<div class="muted">请先在「视频与配音」生成视频。</div>';
  document.getElementById('qcCheckSheet').innerHTML = vr.check_sheet
    ? `<img src="${fileUrl(vr.check_sheet)}" style="width:100%;border-radius:9px;border:1px solid var(--border)" />`
    : '<div class="muted">生成视频后，可在这里检查关键画面。</div>';

  document.getElementById('qcVisualsGrid').innerHTML = Object.entries(vmap).map(([k, p], i) => `
    <div style="border:1px solid var(--border);border-radius:9px;overflow:hidden;background:#fff">
      <div style="background:#11141c;height:220px;display:flex;align-items:center;justify-content:center">
        <img src="${fileUrl(p)}" style="max-width:100%;max-height:100%;object-fit:contain" />
      </div>
      <div style="padding:7px 10px;font-size:12px;font-weight:700">${escapeHtml(visualName(k, i))}</div>
    </div>
  `).join('') || '<div class="muted" style="grid-column:1/-1">还没有生成配图</div>';
}

function publishingInstructions(id, title, prompt) {
  if (!prompt) return '';
  return `<details class="terminal">
    <summary class="terminal-bar">
      <span aria-hidden="true"><i></i><i></i><i></i></span>
      <span>${title}</span>
      <button class="btn btn-xs" onclick="event.preventDefault();copyTextById('${id}')">复制指令</button>
    </summary>
    <pre id="${id}">${escapeHtml(prompt)}</pre>
  </details>`;
}

function platformName(id) {
  return META.all_platforms.find(p => p.id === id)?.name || id;
}

function renderExportSummary() {
  const out = CURRENT_PROJECT?.outputs || {};
  const box = document.getElementById('exportResultBox');
  const c = CURRENT_PROJECT?.copy || {};
  const pubLinks = Object.entries(CURRENT_PROJECT?.published_links || {}).filter(([,url]) => /^https?:\/\//i.test(url));
  const linksHtml = pubLinks.length ? `
    <div style="margin-bottom:14px;padding:12px 14px;background:#ecfdf3;border:1px solid #bbf7d0;border-radius:9px">
      <strong style="font-size:12.5px;color:#15803d;display:block;margin-bottom:6px">已发布的帖子</strong>
      <div style="display:flex;flex-wrap:wrap;gap:10px">
        ${pubLinks.map(([k, u]) => `<a href="${escapeHtml(u)}" target="_blank" rel="noopener noreferrer" style="color:#15803d;font-weight:700;font-size:12px">${escapeHtml(platformName(k))} ↗</a>`).join('')}
      </div>
    </div>` : '';

  const active = ACTIVE_BRAND.active_platforms || [];
  if (CURRENT_PROJECT) byId('pubCampName').textContent = `第 ${CURRENT_PROJECT.issue_no} 期 · ${CURRENT_PROJECT.title_cn}`;
  const launchChannels = PLATFORM_DEFS.filter(p => p.id !== 'whatsapp')
    .concat(extraPublishChannels.filter(p => active.includes(p.id)));
  byId('btnExportPackage').textContent = out.zip_path ? '重新打包' : '打包本期内容';
  byId('btnExportPackage').disabled = byId('btnMakePackage').disabled = !CURRENT_PROJECT;
  byId('launchMatrix').innerHTML = launchChannels.map(pl => {
    const fields = [['body','正文'], ['title','标题'], ['extra','评论']].filter(([part]) => pl[part + 'Key']);
    const hasCopy = fields.every(([part]) => part === 'extra' || c[pl[part + 'Key']]?.trim());
    const state = !active.includes(pl.id) ? '未启用' : !hasCopy ? '待补文案' : '已有文案';
    return `<div class="launch-channel">
      <strong class="network" style="--network:${pl.color}">${pl.icon}${escapeHtml(pl.name)}</strong>
      <span class="status-tag ${state === '已有文案' ? 'st-approved' : 'st-draft'}">${state}</span>
      <div class="channel-copy">${fields.map(([part,label]) =>
        `<button class="btn btn-ghost btn-xs" onclick="copyPlatformText('${pl.id}', '${part}')" ${c[pl[part + 'Key']]?.trim() ? '' : 'disabled'}>复制${label}</button>`
      ).join('')}</div>
    </div>`;
  }).join('');
  const packageInfo = out.zip_path ? `
    <div class="qc-badges">
      <div class="qc-badge">已打包${out.zip_size_mb != null ? ` · ${out.zip_size_mb} MB` : ''}</div>
      <div class="qc-badge">常用平台　${escapeHtml(active.map(platformName).join(' / ') || '未设置')}</div>
      ${out.draft_dir ? '<div class="qc-badge">含剪映草稿</div>' : ''}
    </div>
    <div style="display:flex;flex-wrap:wrap;gap:8px;margin-bottom:14px">
      <button class="btn btn-primary" data-path="${escapeHtml(out.zip_path)}" onclick="openInExplorer(this.dataset.path)">查看压缩包</button>
      <button class="btn btn-dark" data-path="${escapeHtml(out.export_dir)}" onclick="openInExplorer(this.dataset.path)">打开成品文件夹</button>
      ${out.dashboard_path ? `<button class="btn btn-ghost" data-path="${escapeHtml(out.dashboard_path)}" onclick="openInExplorer(this.dataset.path)">查看离线总览</button>` : ''}
      ${out.draft_dir ? `<button class="btn btn-ghost" data-path="${escapeHtml(out.draft_dir)}" onclick="openInExplorer(this.dataset.path)">查看剪映草稿</button>` : ''}
    </div>
  ` : '';
  const message = !CURRENT_PROJECT ? '请先在总览中选择或新建内容计划。' :
    out.zip_path ? '修改文案或素材后，请重新打包再分享。' :
    out.video_report?.main_9x16?.file ? '视频已生成，点击「打包本期内容」即可整理发布文件。' :
    '要打包发给同事，请先在工坊生成视频，再点击「打包本期内容」。';
  box.innerHTML = `
    ${linksHtml}
    ${message ? `<p class="muted package-message">${message}</p>` : ''}
    ${publishingInstructions('pubPromptBox', '自动发布工具指令 · 配合压缩包使用', out.grok_prompt)}
    <div class="grid-2 forward-cards">
      ${[['yt_pinned','YouTube 置顶评论'],['wa_caption','WhatsApp 客户动态']].map(([key,label]) => `
        <div class="forward-card">
          <div><strong>${label}</strong>
            <button class="btn btn-ghost btn-xs" onclick="copyTextById('forward-${key}')" ${c[key] ? '' : 'disabled'}>复制</button>
          </div>
          <p id="forward-${key}">${escapeHtml(c[key] || '待补全文案')}</p>
        </div>`).join('')}
    </div>
    ${packageInfo ? `<div class="package-info">${packageInfo}</div>` : ''}
  `;
}

// ==================== BRAND KIT, SETTINGS, TASKS, HELPERS ====================
function bindBrandKitForm() {
  const b = ACTIVE_BRAND; const th = b.theme || {};
  setVal('bk_name', b.name); setVal('bk_model', b.business_model || 'B2B_OEM');
  setVal('bk_web', b.website); setVal('bk_email', b.email);
  const defAe = b.aesthetic_preset || (['genesis', 'velaturo'].includes(b.id) ? 'editorial_minimal' : 'studio_proof');
  setVal('bk_aesthetic', defAe);
  setVal('bk_tagline', b.tagline); setVal('bk_pos', b.positioning);
  setVal('bk_mission', b.mission || '');
  const oemChk = document.getElementById('bk_oem_only');
  if (oemChk) oemChk.checked = (b.oem_only !== undefined) ? !!b.oem_only : ((b.business_model || 'B2B_OEM') === 'B2B_OEM');
  setVal('bk_excl', b.exclusions); setVal('bk_comp', b.compliance_text);
  setVal('bk_dark', th.primary_dark || '#17191D'); setVal('bk_accent', th.accent_color || '#C8102E');
  setVal('bk_ribbon', (th.ribbon_colors || []).join(', '));
  setVal('bk_logo_white', th.logo_white_svg || ''); setVal('bk_logo_dark', th.logo_dark_svg || '');
  setVal('bk_out_root', b.paths?.output_root || ''); setVal('bk_vault_root', b.paths?.vault_root || '');
  refreshKitPreview();
  const act = new Set(b.active_platforms || []);
  document.getElementById('bkPlatformsBox').innerHTML = META.all_platforms.map(p => `
    <label class="platform-choice">
      <input type="checkbox" class="bk-plat-chk" value="${p.id}" ${act.has(p.id) ? 'checked' : ''} /> ${p.name}
    </label>
  `).join('');
  renderHighlightsKitUI();
  kitSnapshot = kitState();
}

async function saveBrandKit() {
  const snapshot = kitState();
  const current = ACTIVE_BRAND;
  if (!getVal('bk_name').trim()) return toast('请填写品牌名称');
  const b = JSON.parse(JSON.stringify(ACTIVE_BRAND));
  b.name = getVal('bk_name').trim(); b.business_model = getVal('bk_model');
  b.website = getVal('bk_web').trim(); b.email = getVal('bk_email').trim();
  if (byId('bk_aesthetic')) b.aesthetic_preset = getVal('bk_aesthetic') || 'editorial_minimal';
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
  const saved = await api(`/api/brands/${encodeURIComponent(b.id)}`, { method: 'PUT', body: JSON.stringify(b) });
  if (current !== ACTIVE_BRAND) return;
  const meta = await api(`/api/meta?brand_id=${encodeURIComponent(b.id)}`);
  if (current !== ACTIVE_BRAND) return;
  ACTIVE_BRAND = META.brand = saved;
  META.brands = meta.brands;
  META.vault_stats = meta.vault_stats;
  applyBrandTheme(saved);
  renderBrandMenu(META.brands, saved);
  kitSnapshot = snapshot;
  if (kitState() === snapshot) bindBrandKitForm();
  byId('crBlacklistPreview').innerHTML = exclusionChips(saved.exclusions) || '暂无排除词，可在品牌中心添加';
  updateOverviewStats();
  renderProjectViews();
  renderFocus();
  renderProjectHeading();
  renderExportSummary();
  if (CURRENT_PROJECT) {
    renderComposerUI();
    updateStepperProgress();
  }
  await loadVault(1);
  if (saved === ACTIVE_BRAND) toast(kitState() === kitSnapshot ? '品牌设置已保存' : '已保存上一版，刚才的修改还需保存');
}

function openNewBrandModal() { document.getElementById('newBrandModal').classList.add('show'); }
async function submitNewBrand() {
  const name = getVal('nb_name').trim();
  if (!name) return alert('请填写品牌英文名称');
  if (!confirmDiscardEdits(true)) return;
  const created = await api('/api/brands', {
    method: 'POST',
    body: JSON.stringify({ name, business_model: getVal('nb_model'), website: getVal('nb_web').trim(), accent_color: getVal('nb_accent'), positioning: getVal('nb_pos').trim() }),
  });
  closeModal('newBrandModal');
  CURRENT_PROJECT = null;
  clearVaultSelection();
  resetBrandWorkspace();
  await init(created.id);
  switchView('brandkit');
  toast(`已创建新品牌空间：${created.name}`);
}

function openNewCampaignModal() {
  const nextNo = PROJECTS.reduce((m, p) => Math.max(m, p.issue_no || 0), 0) + 1;
  setVal('nc_issue', nextNo); setVal('nc_title', ''); setVal('nc_brief', ''); setVal('nc_date', '');
  document.getElementById('newCampModal').classList.add('show');
}

async function submitNewCampaign() {
  if (!confirmDiscardEdits()) return;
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
  await openProject(proj.id, true, true);
  toast(`已创建计划：第 ${proj.issue_no} 期`);
}

const jobNames = {
  retouch:'修整图片', crawl:'采集素材', auto_purify:'批量处理图片', i2i:'AI 重绘图片',
  render_visuals:'生成配图', build_videos:'制作无配音视频', build_videos_v3:'制作配音视频',
  export:'打包本期内容', auto_pipeline:'自动制作', cdn_publish:'生成公开链接',
};

function jobStatus(job) {
  if (job.status === 'failed') return ['st-failed','未完成'];
  if (job.status !== 'done') return ['st-producing','进行中'];
  if (job.result?.errors?.length) return ['st-pending_review','部分完成'];
  return ['st-approved','已完成'];
}

function taskTitle(job) {
  let subject = (job.label || '').split(' · ').slice(1).join(' · ');
  if (job.kind === 'crawl') subject = productLabel(subject);
  return [jobNames[job.kind] || '后台任务', subject].filter(Boolean).join(' · ');
}

function taskProgress(job) {
  const msg = job.message || '';
  const count = msg.match(/\d+\/\d+/)?.[0];
  const progress = count ? ' ' + count : '';
  if (/任务启动/.test(msg)) return '正在准备';
  if (/去标净化|改图|摄影调色/.test(msg)) return '正在处理图片' + progress;
  if (/已入库/.test(msg)) return '已保存素材' + progress;
  if (/下载高清视频/.test(msg)) return '正在下载视频' + progress;
  if (/已处理链接/.test(msg)) return '已处理链接' + progress;
  if (/候选图/.test(msg)) return '正在筛选图片';
  if (/文案/.test(msg)) return '正在准备文案';
  if (/打包|ZIP/.test(msg)) return '正在打包';
  if (/渲染|图钉/.test(msg)) return '正在生成配图';
  if (/配音|旁白/.test(msg)) return '正在制作配音';
  if (/字幕/.test(msg)) return '正在添加字幕';
  if (/混剪|视频/.test(msg) && job.kind !== 'crawl') return '正在制作视频';
  return job.kind === 'crawl' ? '正在采集素材' : '处理中';
}

function friendlyError(error) {
  const msg = String(error?.message || error || '');
  if (error?.status === 412) return '计划又有更新，请再保存一次。';
  const reasons = [
    [/镜头或旁白已有修改/, '镜头或旁白已有修改，请确认后重新生成。'],
    [/旁白行数超过/, '请合并多出的旁白行后再制作。'],
    [/时间轴为空|请先在时间轴|动态视频镜头/, '请先从素材库添加视频镜头，再回到工坊制作视频。'],
    [/尚未生成视频成品/, '请先在工坊生成视频，再打包本期内容。'],
    [/成品视频或图片/, '请先在工坊生成配图或视频，再公开分享。'],
    [/底图/, '请先在素材库选择一张图片加入本期，再生成配图。'],
    [/95MB/, '有文件超过 95 MB，请压缩后再分享。'],
    [/不支持该文件格式/, '暂不支持此格式。请选择 MP4、MOV、WebM、JPG、PNG 或 WebP 文件。'],
    [/内容计划不存在|镜头不存在/, '找不到该计划或镜头，请刷新后重新选择。'],
    [/文件不存在|视频不存在|路径不存在|路径无效|no such file/i, '找不到原文件，请检查文件是否被移动或删除。'],
    [/上传内容为空/, '文件为空，请重新选择。'],
    [/no space|disk full/i, '磁盘空间不足，请清理后重试。'],
    [/401|unauthorized|api[ _-]?key|密钥/i, '服务验证失败，请在设置中核对密钥。'],
    [/429|rate limit/i, '请求过于频繁，请稍后重试。'],
    [/timeout|timed out|超时|connection|failed to fetch|联网/i, '连接失败，请检查网络和服务是否正常后重试。'],
    [/TTS|audio buffer/i, '配音未完成，请检查旁白内容和网络后重试。'],
    [/图像接口|改图|重绘|复刻|净化/, '图片未处理成功，请检查原图和图片服务设置后重试。'],
    [/CRC/, '压缩包校验失败，请重新打包。'],
    [/JSON|AI 未返回/i, '生成内容不完整，请稍后重新生成。'],
    [/FFmpeg/i, '视频处理失败，请检查原视频能否播放后重试。'],
    [/CDN|git push|GitHub/i, '未能更新公开链接，请检查分享服务和网络后重试。'],
  ];
  return reasons.find(([pattern]) => pattern.test(msg))?.[1] || '请检查所填内容，稍后重试。';
}

function watchJob(jid, onDone, onProgress = null, onFailure = null) {
  openTaskDrawer();
  let missed = 0;
  async function poll() {
    let job;
    try {
      job = await api(`/api/jobs/${jid}`);
      missed = 0;
    } catch (error) {
      if (++missed < 3) return setTimeout(poll, 1800);
      onFailure?.(error.message);
      toast('暂时无法获取进度，请稍后到任务中心查看');
      return;
    }
    refreshTaskList().catch(() => {});
    if (job.status === 'failed') {
      onFailure?.(job.error);
      alert(`${taskTitle(job)}未完成。${friendlyError(job.error)}`);
      return;
    }
    if (job.status === 'done') {
      try { await onDone?.(job.result); }
      catch { toast('任务已完成，页面未能更新，请重新打开计划查看结果'); }
      return;
    }
    if (job.status === 'running') onProgress?.(job);
    setTimeout(poll, 1100);
  }
  setTimeout(poll, 1100);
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
        document.getElementById('liveJobText').textContent = `${jobNames[activeJob.kind] || '任务进行中'} · ${activeJob.progress || 0}%`;
      }
    }
  } catch (_) {}
  setTimeout(pollTaskCounter, 3000);
}

async function openTaskDrawer() {
  byId('taskDrawer').classList.add('show');
  try { await refreshTaskList(); }
  catch { byId('taskListContainer').textContent = '暂时无法读取任务，请稍后重新打开。'; }
}
function closeTaskDrawer() { document.getElementById('taskDrawer').classList.remove('show'); }

async function refreshTaskList() {
  const res = await api('/api/jobs');
  const b = document.getElementById('runningBadge');
  b.textContent = res.running; b.classList.toggle('show', res.running > 0);
  document.getElementById('taskListContainer').innerHTML = (res.jobs || []).map(j => `
    <div class="job-item">
      <div style="display:flex;justify-content:space-between;font-weight:700;font-size:13px">
        <span>${escapeHtml(taskTitle(j))}</span>
        <span class="status-tag ${jobStatus(j)[0]}">${jobStatus(j)[1]}</span>
      </div>
      <div class="prog-bar"><div style="width:${j.progress || 0}%"></div></div>
      ${retouchResultLinks(j)}
      <div class="muted">${j.status === 'failed' ? escapeHtml(friendlyError(j.error)) :
        j.status === 'done' ? (j.result?.errors?.length ? `有 ${j.result.errors.length} 张图片未处理成功，请检查原图后重试。` : '') : `${j.progress || 0}% · ${taskProgress(j)}`}</div>
    </div>
  `).join('') || '<div class="muted">暂无任务记录</div>';
}

let LAST_RELAY_DATA = null;

let relayRequest = 0;
async function refreshRelayStatusUI() {
  const request = ++relayRequest;
  const pill = document.getElementById('relayStatusPill');
  const txt = document.getElementById('relayStatusText');
  const btnStop = document.getElementById('btnStopRelay');
  const btnStart = document.getElementById('btnStartRelay');
  const outBox = document.getElementById('relayLinksOutput');
  if (!pill || !txt) return;
  const projectId = CURRENT_PROJECT?.id || '';
  if (pill.dataset.project !== projectId) btnStart.disabled = !projectId;
  if (pill.dataset.project !== projectId) {
    LAST_RELAY_DATA = null;
    pill.dataset.project = projectId;
    outBox.style.display = 'none';
    btnStop.style.display = 'none';
    btnStart.textContent = '生成公开链接';
  }
  pill.classList.remove('online');
  txt.textContent = '正在检查分享状态…';
  const unavailable = '暂时无法确认分享状态 · <button onclick="refreshRelayStatusUI()">重试</button>';
  try {
    const q = CURRENT_PROJECT ? `?project_id=${encodeURIComponent(CURRENT_PROJECT.id)}` : '';
    const st = await api(`/api/relay/status${q}`);
    if (request !== relayRequest || projectId !== (CURRENT_PROJECT?.id || '')) return;
    const rec = projectId && st.project_record;
    pill.classList.toggle('online', !!(st.online && rec?.files?.length));
    if (rec && rec.files?.length) {
      LAST_RELAY_DATA = rec;
      txt.textContent = `本期已分享 ${rec.files.length} 个文件`;
      if (btnStop) btnStop.style.display = 'inline-flex';
      if (btnStart) btnStart.textContent = '更新公开链接';
      renderRelayOutputBox(rec);
    } else {
      LAST_RELAY_DATA = null;
      txt.textContent = CURRENT_PROJECT ? '本期尚未分享' : '请先选择内容计划';
      if (btnStop) btnStop.style.display = 'none';
      if (btnStart) btnStart.textContent = '生成公开链接';
      if (outBox) outBox.style.display = 'none';
    }
    if (projectId && !st.online) txt.innerHTML = unavailable;
  } catch {
    if (request !== relayRequest || projectId !== (CURRENT_PROJECT?.id || '')) return;
    txt.innerHTML = unavailable;
  }
}

async function activateProjectDirectLinks() {
  if (!CURRENT_PROJECT) return alert('请先选择要分享的内容计划');
  if (IS_DIRTY) return toast('请先保存本期修改，再生成公开链接');
  if (!confirm(`将上传第 ${CURRENT_PROJECT.issue_no} 期「${CURRENT_PROJECT.title_cn}」的成品文件。任何拿到链接的人都能查看或下载。确定公开分享吗？`)) return;
  const projectId = CURRENT_PROJECT.id;
  const btn = document.getElementById('btnStartRelay');
  const btnTop = document.getElementById('btnGenDirectLinksTop');
  const resetButtons = () => {
    btnTop.disabled = false;
    if (CURRENT_PROJECT?.id !== projectId) return;
    btn.disabled = false;
    btn.textContent = LAST_RELAY_DATA ? '更新公开链接' : '生成公开链接';
  };
  const txt = document.getElementById('relayStatusText');
  if (btn) { btn.disabled = true; btn.textContent = '正在生成链接…'; }
  if (btnTop) btnTop.disabled = true;
  if (txt) txt.textContent = '正在上传本期文件…';
  try {
    const { job_id } = await api(`/api/projects/${encodeURIComponent(CURRENT_PROJECT.id)}/public_links`, { method: 'POST' });
    watchJob(job_id, async res => {
      resetButtons();
      if (CURRENT_PROJECT?.id !== projectId) return;
      LAST_RELAY_DATA = res;
      renderRelayOutputBox(res);
      await refreshRelayStatusUI();
      toast(res?.all_verified_ok
        ? `${res.files.length} 个文件已分享，链接可访问`
        : '文件已上传，请确认链接可用后再转发');
    }, null, () => {
      resetButtons();
      refreshRelayStatusUI();
    });
  } catch (e) {
    alert(`无法生成公开链接。${friendlyError(e)}`);
    resetButtons();
    refreshRelayStatusUI();
  }
}

function renderRelayOutputBox(data) {
  const box = document.getElementById('relayLinksOutput');
  if (!box || !data) return;
  box.style.display = 'block';
  const files = data.files || [];
  const verifiedBadge = data.all_verified_ok
    ? '<span class="status-tag st-approved">生成时已验证链接</span>'
    : '<span class="status-tag st-pending_review">部分链接尚未确认可用</span>';

  box.innerHTML = `
    <div style="display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;margin-bottom:10px">
      <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap">
        <strong style="font-size:13px;color:var(--text)">公开链接（${files.length} 个文件）</strong>
        ${verifiedBadge}
      </div>
      <div style="display:flex;gap:7px;flex-wrap:wrap">
        <button class="btn btn-xs" data-link="${escapeHtml(data.manifest_url)}" onclick="copyRaw(this.dataset.link)">复制文件清单链接</button>
      </div>
    </div>
    <div class="relay-file-grid">
      ${files.map(f => `
        <div class="relay-file-chip">
          <div class="relay-file-meta">
            <strong title="${escapeHtml(f.name)}">${escapeHtml(f.name)}</strong>
            <span>${f.kind === 'video' ? `MP4 · ${f.size_mb} MB` : (f.kind === 'manifest' ? '文件清单' : `JPG · ${f.size_kb} KB`)}</span>
          </div>
          <button class="btn btn-xs" data-link="${escapeHtml(f.url)}" onclick="copyRaw(this.dataset.link)">复制链接</button>
        </div>
      `).join('')}
    </div>
    ${publishingInstructions('directGrokPromptBox', '自动发布工具指令 · 使用公开链接', data.direct_grok_prompt)}
  `;
}

async function stopPublicRelay() {
  if (!CURRENT_PROJECT) return;
  if (!confirm('停止分享后，原链接将失效。请先确认定时发布的帖子已不再使用这些链接。确定停止分享吗？')) return;
  const project = CURRENT_PROJECT;
  try {
    await api(`/api/projects/${encodeURIComponent(project.id)}/public_links`, { method: 'DELETE' });
  } catch {
    return toast('未能确认撤下成功，原链接可能仍可访问。请检查分享服务后重试。');
  }
  if (project !== CURRENT_PROJECT) return;
  LAST_RELAY_DATA = null;
  await refreshRelayStatusUI();
  toast('已提交停止分享请求');
}

function bindIntegrationsForm() {
  const itg = META.integrations || {};
  setVal('int_mc_token', itg.metricool_api_token || '');
  setVal('int_mc_blog', itg.metricool_blog_id || '');
  setVal('int_webhook', itg.webhook_url || '');
  setVal('int_public_base', itg.public_base_url || '');
  integrationsSnapshot = integrationState();
}

async function saveIntegrations() {
  const current = ACTIVE_BRAND;
  const cfg = await api('/api/config');
  if (current !== ACTIVE_BRAND) return;
  const snapshot = integrationState();
  cfg.integrations = {
    ...cfg.integrations,
    metricool_enabled: !!getVal('int_mc_token').trim(),
    metricool_api_token: getVal('int_mc_token').trim(),
    metricool_blog_id: getVal('int_mc_blog').trim(),
    webhook_url: getVal('int_webhook').trim(),
    public_base_url: getVal('int_public_base').trim(),
  };
  await api('/api/config', { method: 'PUT', body: JSON.stringify(cfg) });
  if (current !== ACTIVE_BRAND) return;
  META.integrations = cfg.integrations;
  integrationsSnapshot = snapshot;
  toast(integrationState() === snapshot ? '已保存连接信息' : '已保存上一版，刚才的修改还需保存');
  await refreshRelayStatusUI();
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
  FULL_CONFIG = await api('/api/config');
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
  if (!txt?.trim()) return toast('暂无可复制的内容');
  try {
    await navigator.clipboard.writeText(txt);
  } catch {
    const ta = document.createElement('textarea');
    const focused = document.activeElement;
    ta.value = txt;
    ta.style.cssText = 'position:fixed;opacity:0;inset:0;pointer-events:none';
    document.body.appendChild(ta);
    let copied = false;
    try { ta.select(); copied = document.execCommand('copy'); }
    catch { /* Clipboard access is unavailable. */ }
    finally { ta.remove(); focused?.focus({preventScroll:true}); }
    if (!copied) return toast('复制失败，请选中文字后手动复制');
  }
  toast('已复制到剪贴板');
}
function closeModal(id) {
  if (id === 'i2iModal') retouch.dispose();
  document.getElementById(id)?.classList.remove('show');
  if (id === 'videoModal') {
    ++videoStripRequest;
    byId('vmPlayer').pause();
    ACTIVE_VIDEO_STRIP = null;
  }
}

// Global Shortcuts (Ctrl+S to save, Esc to close modals)
window.addEventListener('keydown', e => {
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') {
    e.preventDefault();
    const modal = document.querySelector('.modal-mask.show');
    if (modal) {
      if (modal.id === 'settingsModal') saveSettings();
      return;
    }
    if (byId('view-brandkit').classList.contains('active')) saveBrandKit();
    else if (byId('view-publish').classList.contains('active') && e.target.closest('.advanced')) saveIntegrations();
    else if (CURRENT_PROJECT) saveCurrentProject(false);
  }
  if (e.key === 'Escape') {
    if (byId('photoResult').open) return;
    document.querySelectorAll('.modal-mask.show').forEach(m => closeModal(m.id));
    closeTaskDrawer();
  }
});

window.addEventListener('resize', () => {
  requestAnimationFrame(fitDeviceToViewport);
});

// ==================== V3.2 MOODBOARD COLLAGE & HIGHLIGHTS KIT ====================
let MB_CANDIDATES = [];
let MB_SELECTED = [];

function _mbNeedCount() {
  const layout = getVal('mbLayout') || '3x3';
  return { '3x3': 9, '2x2': 4, '1+2': 3, '2x3': 6 }[layout] || 9;
}

function updateMoodboardQuotaHint() {
  const need = _mbNeedCount();
  const el = byId('mbSelectedCount');
  if (el) el.textContent = `已选 ${MB_SELECTED.length} 张（当前版式推荐 ${need} 张，不足会自动循环补齐）`;
}

function renderMoodboardPicker() {
  const grid = byId('mbPickerGrid');
  if (!grid) return;
  updateMoodboardQuotaHint();
  if (!MB_CANDIDATES.length) {
    grid.innerHTML = '<div class="muted" style="grid-column:1/-1;padding:24px;text-align:center">暂无可用图片，请先上传或采集品牌实拍图。</div>';
    return;
  }
  grid.innerHTML = MB_CANDIDATES.map(it => {
    const order = MB_SELECTED.indexOf(it.abs_path);
    const enc = encodeURIComponent(it.abs_path).replaceAll("'", '%27');
    return `
      <button type="button" class="mb-pick-card ${order >= 0 ? 'picked' : ''}" onclick="toggleMoodboardPick('${enc}')">
        <img src="${thumbUrl(it.abs_path)}" loading="lazy" alt="" />
        <span class="mb-pick-badge">${order >= 0 ? order + 1 : '+'}</span>
        <span class="mb-pick-name">${escapeHtml(it.label || it.file_name || '')}</span>
      </button>`;
  }).join('');
}

function toggleMoodboardPick(encPath) {
  const p = decodeURIComponent(encPath);
  const idx = MB_SELECTED.indexOf(p);
  if (idx >= 0) MB_SELECTED.splice(idx, 1);
  else MB_SELECTED.push(p);
  renderMoodboardPicker();
}

function autoPickMoodboardImages() {
  const need = _mbNeedCount();
  MB_SELECTED = MB_CANDIDATES.slice(0, need).map(x => x.abs_path);
  renderMoodboardPicker();
}

function clearMoodboardPicks() {
  MB_SELECTED = [];
  renderMoodboardPicker();
}

async function openMoodboardModal() {
  if (!CURRENT_PROJECT) return toast('请先选择或新建一期内容计划');
  const seen = new Set();
  const cleanPhotos = [];
  const slideCards = [];
  const push = (abs_path, label, isCard = false) => {
    if (!abs_path) return;
    const key = abs_path.toLowerCase();
    if (seen.has(key)) return;
    seen.add(key);
    (isCard ? slideCards : cleanPhotos).push({ abs_path, label });
  };
  // Prefer pure text-free product/factory photography first so 3x3 moodboards stay ultra-clean
  const vp = CURRENT_PROJECT.visual_picks || {};
  ['cover_bg', 'post45_bg', 'pin_bg', 'bonus45_bg', 'yt169_right'].forEach(k => push(vp[k], '本期底图', false));
  (CURRENT_PROJECT.i2i_images || []).forEach(x => {
    const isCard = x.mode === 'gallery_carousel_slide' || /轮播\s*\d+\/\d+/i.test(x.label || '');
    push(x.abs_path, x.label || '本期配图', isCard);
  });
  MB_CANDIDATES = [...cleanPhotos, ...slideCards];
  MB_SELECTED = cleanPhotos.slice(0, _mbNeedCount()).map(x => x.abs_path);
  setVal('mbGrade', getVal('stGradePreset') || CURRENT_PROJECT.grade_preset || 'original');
  setVal('mbLabel', '');
  renderMoodboardPicker();
  byId('moodboardModal').classList.add('show');

  // Supplement with pure brand vault photography (placed ahead of text slide cards)
  try {
    const res = await api(`/api/vault?brand_id=${encodeURIComponent(ACTIVE_BRAND.id)}&media_type=image&page=1&page_size=48`);
    (res.items || []).forEach(it => {
      if (!/logo|标识|avatar|highlight|carousel|overview|check_sheet/i.test(it.file_name || '')) {
        push(it.abs_path, it.file_name, false);
      }
    });
    MB_CANDIDATES = [...cleanPhotos, ...slideCards];
    MB_SELECTED = MB_CANDIDATES.slice(0, _mbNeedCount()).map(x => x.abs_path);
    renderMoodboardPicker();
  } catch (_) {}
}

async function submitMoodboardBuild() {
  if (!CURRENT_PROJECT) return;
  if (!MB_SELECTED.length) return toast('请至少点选 1 张图片');
  const btn = byId('btnBuildMoodboard');
  btn.disabled = true;
  btn.textContent = '正在拼图渲染…';
  try {
    const res = await api(`/api/projects/${encodeURIComponent(CURRENT_PROJECT.id)}/moodboard`, {
      method: 'POST',
      body: JSON.stringify({
        image_paths: MB_SELECTED,
        layout: getVal('mbLayout') || '3x3',
        ratio: getVal('mbRatio') || '4:5',
        gap_px: parseInt(getVal('mbGap') || '10', 10),
        grade_preset: getVal('mbGrade') || 'original',
        center_mark: !!byId('mbCenterMark')?.checked,
        set_as_cover: !!byId('mbSetCover')?.checked,
        label: getVal('mbLabel').trim(),
      }),
    });
    closeModal('moodboardModal');
    await refreshJobProject(CURRENT_PROJECT.id);
    if (byId('sub-canvas').classList.contains('active')) refreshLiveCanvas();
    if (res?.item?.abs_path && typeof showRetouchResult === 'function') {
      showRetouchResult(res.item.abs_path);
    }
    toast('情绪板已生成并加入本期配图');
  } catch (err) {
    toast('拼图生成失败：' + friendlyError(err));
  } finally {
    btn.disabled = false;
    btn.textContent = '生成情绪板并加入本期';
  }
}

function renderHighlightsKitUI() {
  const b = ACTIVE_BRAND;
  const grid = byId('hlPreviewGrid');
  if (!b || !grid) return;
  const kit = b.highlights_kit;
  const defTitles = Array.isArray(META?.default_highlights)
    ? META.default_highlights
    : (META?.default_highlights?.[b.id] || ['Factory', 'Process', 'Catalog', 'OEM', 'Quality', 'FAQ']);
  if (kit?.style && byId('hlStyleSelect')) setVal('hlStyleSelect', kit.style);
  if (byId('hlTitlesInput') && !getVal('hlTitlesInput').trim()) {
    setVal('hlTitlesInput', (kit?.titles?.length ? kit.titles : defTitles).join(', '));
  }
  if (!kit || !(kit.items || []).length) {
    grid.innerHTML = `<div class="muted" style="font-size:12px">尚未为 ${escapeHtml(b.name)} 生成主页视觉套件。推荐标签：${escapeHtml(defTitles.join(' / '))}</div>`;
    return;
  }
  const avatar = kit.items.find(x => x.kind === 'avatar');
  const hls = kit.items.filter(x => x.kind === 'highlight');
  grid.innerHTML = `
    <div class="hl-result-strip">
      ${avatar ? `
        <div class="hl-circle-item is-avatar">
          <div class="hl-circle-thumb"><img src="${fileUrl(avatar.abs_path)}" alt="头像" /></div>
          <span>主页头像</span>
        </div>` : ''}
      ${hls.map(it => `
        <div class="hl-circle-item">
          <div class="hl-circle-thumb"><img src="${fileUrl(it.abs_path)}" alt="${escapeHtml(it.title)}" /></div>
          <span>${escapeHtml(it.title)}</span>
        </div>`).join('')}
    </div>
    <div class="hl-result-foot">
      <span class="muted" style="font-size:11.5px">共 ${kit.items.length} 张 1080×1080 高清图 · ZIP ${kit.zip_size_mb || 0} MB</span>
      <div style="display:flex;gap:6px;flex-wrap:wrap">
        ${kit.kit_dir ? `<button class="btn btn-ghost btn-xs" data-path="${escapeHtml(kit.kit_dir)}" onclick="openInExplorer(this.dataset.path)">打开文件夹</button>` : ''}
        ${kit.zip_path ? `<button class="btn btn-soft btn-xs" data-path="${escapeHtml(kit.zip_path)}" onclick="openInExplorer(this.dataset.path)">查看 ZIP 包</button>` : ''}
      </div>
    </div>`;
}

async function generateBrandHighlightsKit() {
  if (!ACTIVE_BRAND) return;
  const btn = byId('btnGenHighlightsKit');
  const style = getVal('hlStyleSelect') || 'minimal_light';
  const rawTitles = getVal('hlTitlesInput').trim();
  const titles = rawTitles ? rawTitles.split(/[,，/；;]+/).map(s => s.trim()).filter(Boolean) : [];
  if (btn) { btn.disabled = true; btn.textContent = '正在渲染圆标套件…'; }
  try {
    const res = await api(`/api/brands/${encodeURIComponent(ACTIVE_BRAND.id)}/highlights_kit`, {
      method: 'POST',
      body: JSON.stringify({ style, titles }),
    });
    ACTIVE_BRAND.highlights_kit = {
      style: res.style,
      titles: (res.items || []).filter(x => x.kind === 'highlight').map(x => x.title),
      kit_dir: res.kit_dir,
      zip_path: res.zip_path,
      zip_size_mb: res.zip_size_mb,
      items: res.items || [],
      generated_at: res.generated_at,
    };
    renderHighlightsKitUI();
    if (OVERVIEW_MODE === 'iggrid' && typeof renderIgFeedGridPlanner === 'function') renderIgFeedGridPlanner();
    toast(`已生成 ${res.count || 0} 枚 1080×1080 主页视觉封面与 ZIP`);
  } catch (err) {
    toast('生成套件失败：' + friendlyError(err));
  } finally {
    if (btn) { btn.disabled = false; btn.textContent = '一键生成套件'; }
  }
}

window.addEventListener('DOMContentLoaded', () => {
  setupDropzone();
  init().finally(() => { byId('brandSelect').disabled = !ACTIVE_BRAND; });
});
