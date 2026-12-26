// Presentation helpers. App state and all persistence live in app.js.
const byId = id => document.getElementById(id);

// Brand picker. The top layer keeps the glass clear of the header's backdrop.
const brandTrigger = byId('brandSelect');
const brandMenu = byId('brandMenu');

function brandMarkHtml(brand) {
  const svg = (brand?.logo_mark_svg || '').trim();
  if (svg && svg.includes('<svg')) {
    const src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
    return `<span class="brand-initial has-logo" aria-hidden="true"><img src="${src}" alt="" /></span>`;
  }
  const initial = Array.from((brand?.name || '').trim())[0] || '';
  return `<span class="brand-initial" aria-hidden="true">${escapeHtml(initial.toUpperCase())}</span>`;
}

function renderBrandMenu(brands, active) {
  brandTrigger.value = active.id;
  brandTrigger.setAttribute('aria-label', '切换品牌，当前为 ' + active.name);
  byId('activeBrandName').textContent = active.name;

  // Render active brand's official logo mark inside the topbar brand trigger
  const activeSummary = brands.find(b => b.id === active.id) || active;
  const dot = byId('brandDot');
  if (dot) {
    const svg = (activeSummary?.logo_mark_svg || '').trim();
    if (svg && svg.includes('<svg')) {
      dot.className = 'brand-trigger-logo';
      dot.innerHTML = `<img src="${'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg)}" alt="" />`;
    } else {
      dot.className = '';
      dot.textContent = '';
    }
  }

  byId('brandOptions').replaceChildren(...brands.map(brand => {
    const item = document.createElement('button');
    item.type = 'button';
    item.className = 'brand-option';
    item.tabIndex = -1;
    item.setAttribute('role', 'menuitemradio');
    item.setAttribute('aria-checked', String(brand.id === active.id));
    item.style.setProperty('--swatch', CSS.supports('color', brand.accent_color) ? brand.accent_color : 'var(--dark)');
    const domain = (brand.website || '').trim().replace(/^https?:\/\/(?:www\.)?/i, '').split(/[/?#]/)[0];
    item.innerHTML = `
      ${brandMarkHtml(brand)}
      <span class="brand-info">${escapeHtml(brand.name)}${domain ? `<small>${escapeHtml(domain)}</small>` : ''}</span>
      <svg viewBox="0 0 16 16" aria-hidden="true"><path d="m3 8 3.2 3.2L13 4.5"/></svg>`;
    item.onclick = () => switchBrand(brand.id);
    return item;
  }));
}

function positionBrandMenu() {
  const rect = brandTrigger.getBoundingClientRect();
  brandMenu.style.setProperty('--picker-left', rect.left + 'px');
  brandMenu.style.setProperty('--picker-top', rect.bottom + 10 + 'px');
}

brandMenu.addEventListener('beforetoggle', event => {
  const opening = event.newState === 'open';
  brandTrigger.setAttribute('aria-expanded', String(opening));
  if (opening) positionBrandMenu();
});
brandMenu.addEventListener('toggle', event => {
  if (event.newState === 'open') brandMenu.querySelector('[aria-checked="true"]')?.focus();
});
window.addEventListener('resize', () => {
  if (brandMenu.matches(':popover-open')) positionBrandMenu();
});
brandTrigger.addEventListener('keydown', event => {
  if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
    event.preventDefault();
    brandMenu.showPopover();
  }
});
brandMenu.addEventListener('keydown', event => {
  const items = [...brandMenu.querySelectorAll('button')];
  const current = items.indexOf(document.activeElement);
  const next = {
    ArrowDown: (current + 1) % items.length,
    ArrowUp: (current + items.length - 1) % items.length,
    Home: 0, End: items.length - 1,
  }[event.key];
  if (Number.isInteger(next)) {
    event.preventDefault();
    items[next].focus();
  } else if (event.key === 'Tab' || event.key === 'Escape') {
    brandMenu.hidePopover();
    brandTrigger.focus();
  } else if (event.key.length === 1 && event.key !== ' ' && !event.ctrlKey && !event.metaKey && !event.altKey) {
    const ordered = [...items.slice(current + 1), ...items.slice(0, current + 1)];
    ordered.find(item => item.querySelector('.brand-info')?.textContent.toLowerCase().startsWith(event.key.toLowerCase()))?.focus();
  }
});
brandMenu.addEventListener('click', event => {
  if (event.target.closest('button')) brandMenu.hidePopover();
}, true);

function openSearch() {
  if (brandMenu.matches(':popover-open')) brandMenu.hidePopover();
  byId('globalSearch').showModal();
  setVal('searchQuery', '');
  renderSearch();
  byId('searchQuery').focus();
}

function renderSearch() {
  const query = getVal('searchQuery').trim().toLowerCase();
  const matches = text => text.toLowerCase().includes(query);
  const results = byId('searchResults');
  results.replaceChildren();
  function add(name, group, action) {
    const row = document.createElement('button');
    row.innerHTML = `<span>${escapeHtml(name)}</span><small>${escapeHtml(group)}</small>`;
    row.onclick = () => {
      byId('globalSearch').close();
      action();
    };
    results.append(row);
  }
  for (const b of document.querySelectorAll('.nav-item')) {
    if (matches(b.title + b.textContent)) add(b.title, '工作区', () => b.click());
  }
  for (const p of PROJECTS) {
    const title = `第 ${p.issue_no} 期 · ${p.title_cn}`;
    if (matches([title, p.sku_code, p.sku_cn, p.scheduled_date].join(' '))) {
      add(title, p.sku_code, () => openProject(p.id, true));
    }
  }
  if (query) add(`在素材库搜索「${getVal('searchQuery').trim()}」`, '素材库', () => {
    switchView('assets');
    switchAssetTab('raw');
    setVal('v_sku', 'ALL');
    setVal('v_scope', 'all');
    setVal('v_type', 'all');
    setVal('v_q', getVal('searchQuery').trim());
    loadVault(1);
  });
}

document.addEventListener('click', e => {
  if (!e.target.closest('.sync-menu')) document.querySelector('.sync-menu').open = false;
  if (e.target === byId('globalSearch')) byId('globalSearch').close();
});
document.addEventListener('keydown', e => {
  if (e.key === 'Escape') document.querySelector('.sync-menu').open = false;
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
    e.preventDefault();
    if (!document.querySelector('.modal-mask.show, .drawer-mask.show')) openSearch();
  }
  if (e.target === byId('searchQuery') && e.key === 'Enter' && !e.isComposing) {
    byId('searchResults').firstElementChild?.click();
  }
});
document.querySelectorAll('.field label:not([for])').forEach(label => {
  const input = label.closest('.field').querySelector('input[id], textarea[id], select[id]');
  if (input && !label.querySelector('input')) label.htmlFor = input.id;
});

// Campaign gallery, schedule and media shelves
let stageFilter = '';
let weekOffset = 0;
const uploadHint = byId('uploadStatusTxt').textContent;
const crawlDrafts = new Map();
const crawlInputs = ['cr_keywords', 'cr_custom_domains', 'cr_direct_urls'];

function resetBrandWorkspace() {
  if (ACTIVE_BRAND) {
    crawlDrafts.set(ACTIVE_BRAND.id, Object.fromEntries(
      [...crawlInputs, 'cr_sku'].map(id => [id, getVal(id)])));
  }
  for (const id of crawlInputs) setVal(id, '');
  byId('uploadStatusTxt').textContent = uploadHint;
  stageFilter = '';
  weekOffset = 0;
  setVal('v_q', '');
  setVal('v_scope', 'all');
  setVal('v_type', 'all');
  currentQueue = null;
  CRAWL_META = null;
  ++vaultRequest;
  ++projectRequest;
  ++previewRequest;
  clearTimeout(PREVIEW_TIMER);
  ++relayRequest;
  byId('assetStack').replaceChildren();
  LAST_CRAWL_ITEMS = [];
  byId('scanDetails').open = false;
  byId('crawlerHistoryList').replaceChildren();
  byId('phoneScreen').replaceChildren();
  byId('liveCanvasFrame').removeAttribute('srcdoc');
  byId('crawlPreviewTitle').textContent = '本次采集';
  byId('crawlerResultGrid').replaceChildren();
  byId('crawlerResultSummary').textContent = initialCrawlSummary;
  byId('btnPurifyAllCrawled').style.display = 'none';
  byId('relayLinksOutput').replaceChildren();
  byId('relayLinksOutput').style.display = 'none';
  markDirty(false);
}

function visibleProjects() {
  const list = PROJECTS.filter(p => !stageFilter || (p.status || 'draft') === stageFilter);
  switch (getVal('gallerySort')) {
    case 'date': return list.sort((a,b) => (a.scheduled_date || '9999').localeCompare(b.scheduled_date || '9999'));
    case 'updated': return list.sort((a,b) => b.updated_at - a.updated_at);
    default: return list;
  }
}

function platformIcons(names = false) {
  return (ACTIVE_BRAND.active_platforms || []).map(id => {
    const pl = PLATFORM_DEFS.find(p => p.id === id);
    return `<span class="network" title="${escapeHtml(pl?.name || id)}" style="--network:${pl?.color || 'currentColor'}">
      ${pl?.icon || ''}${names || !pl ? escapeHtml(pl?.name || id) : ''}
    </span>`;
  }).join('');
}

function updateOverviewStats() {
  const {total, images, videos} = META.vault_stats;
  byId('assetCount').textContent = total;
  byId('kpiAssets').textContent = total;
  byId('kpiAssetsSub').textContent = `图片 ${images} · 视频 ${videos}`;
  byId('topVaultChip').textContent = `品牌素材 ${total} · 收藏镜头 ${VERIFIED_CLIPS.length}`;
  const review = PROJECTS.filter(p => ['pending_review', 'approved'].includes(p.status)).length;
  const packaged = PROJECTS.filter(p => p.has_export).length;
  byId('projectTotals').textContent = `共 ${PROJECTS.length} 期 · 待审核或待发布 ${review} 期 · 已打包 ${packaged} 期`;
  const b = ACTIVE_BRAND;
  const model = [...byId('bk_model').options].find(opt => opt.value === b.business_model)?.text;
  byId('missionChannelStrip').innerHTML = `<span>${escapeHtml(b.oem_only ? '贴牌代工' : model || b.name)}</span>
    ${escapeHtml(b.social_handle ? '@' + b.social_handle : b.website)} ${platformIcons(true)}`;
}

function thumb(path, alt = '') {
  return path ? `<img src="${thumbUrl(path)}" loading="lazy" alt="${escapeHtml(alt)}">` : '';
}
function renderAssetStack(items) {
  const photos = items.filter(x => x.media_type === 'image' && !/logo|标识/i.test(x.file_name));
  byId('assetStack').innerHTML = (photos.length ? photos : items).slice(0,3).map(x => thumb(x.abs_path)).join('') || '暂无素材';
}
function renderClipFilm() {
  byId('clipFilm').innerHTML = VERIFIED_CLIPS.slice(0,4).map(x => thumb(x.abs_path, x.name)).join('') || '暂无收藏镜头';
}

function stageTag(p) {
  const st = META.statuses.find(s => s.id === (p.status || 'draft'));
  return `<span class="status-tag st-${st?.id || 'draft'}">${escapeHtml(st?.label || p.status)} · 第 ${p.issue_no} 期</span>`;
}

function renderProjectViews() {
  const filters = [{id:'',label:'全部'}, ...META.statuses];
  byId('stageFilters').innerHTML = filters.map(s => {
    const count = PROJECTS.filter(p => !s.id || (p.status || 'draft') === s.id).length;
    return `<button aria-pressed="${s.id === stageFilter}" data-status="${s.id}">${escapeHtml(s.label)} <span>${count}</span></button>`;
  }).join('');
  byId('ovModeGallery').innerHTML = visibleProjects().map(p => `
    <button class="gallery-item" data-project="${escapeHtml(p.id)}">
      <span class="artwork">
        ${p.cover_thumb ? `<img src="${thumbUrl(p.cover_thumb)}" loading="lazy" alt="">` : escapeHtml(p.sku_code)}
        ${stageTag(p)}
      </span>
      <strong>${escapeHtml(p.title_cn || p.sku_code)}</strong>
      <span class="item-caption">
        <span>${escapeHtml(p.scheduled_date || '待排期')} · ${escapeHtml(p.sku_cn || p.sku_code)}</span>
        <span class="networks">${platformIcons()}</span>
      </span>
    </button>`).join('') || (stageFilter
      ? `<div class="empty-state glass">这个阶段还没有计划
          <button class="btn btn-ghost" onclick="byId('stageFilters').firstElementChild.click()">查看全部计划</button></div>`
      : `<div class="empty-state glass">暂无内容计划
          <button class="btn btn-ghost" onclick="openNewCampaignModal()">+ 新建计划</button></div>`);
  renderKanban();
  renderCalendar();
  renderTable();
  if (typeof OVERVIEW_MODE !== 'undefined' && OVERVIEW_MODE === 'iggrid') {
    renderIgFeedGridPlanner();
  }
}
byId('stageFilters').onclick = e => {
  const filter = e.target.closest('[data-status]');
  if (filter) {
    stageFilter = filter.dataset.status;
    renderProjectViews();
    byId('stageFilters').querySelector('[aria-pressed=true]').focus({preventScroll:true});
  }
};
byId('view-overview').addEventListener('click', e => {
  const item = e.target.closest('[data-project]');
  if (item) openProject(item.dataset.project, true);
});

function shiftWeek(delta) {
  weekOffset += delta;
  renderWeek();
}
function renderWeek() {
  const date = CURRENT_PROJECT?.scheduled_date?.slice(0,10);
  const anchor = date && Date.parse(date) ? new Date(date + 'T12:00:00') : new Date();
  anchor.setDate(anchor.getDate() - (anchor.getDay()+6)%7 + weekOffset*7);
  const days = Array.from({length:7}, (_,i) => {
    const d = new Date(anchor);
    d.setDate(d.getDate() + i);
    return d;
  });
  const md = d => `${d.getMonth()+1}/${d.getDate()}`;
  byId('weekRange').textContent = `发布排期 · ${days[0].getFullYear()} 年 ${md(days[0])} – ${md(days[6])}`;
  byId('weekRail').innerHTML = days.map((d,i) => {
    const iso = [d.getFullYear(),d.getMonth()+1,d.getDate()].map(n => String(n).padStart(2,'0')).join('-');
    const plans = PROJECTS.filter(p => p.scheduled_date?.startsWith(iso));
    return `<div class="day-slot">
      <div class="day-images">${plans.map(p => `<button data-project="${escapeHtml(p.id)}" title="${escapeHtml(p.title_cn)}">
        ${thumb(p.cover_thumb)}<small>第 ${p.issue_no} 期</small></button>`).join('') || '<i></i>'}</div>
      <span>${md(d)} 周${'一二三四五六日'[i]}</span>
    </div>`;
  }).join('');
}

function renderFocus() {
  const p = CURRENT_PROJECT;
  weekOffset = 0;
  renderWeek();
  const card = byId('focusCard');
  const previous = byId('focusVideo');
  if (previous) {
    previous.onplay = previous.onpause = previous.ontimeupdate = previous.onloadedmetadata = null;
    previous.pause();
  }
  card.classList.remove('playing');
  byId('view-studio').classList.toggle('no-project', !p);
  if (!p) {
    byId('railCampTitle').textContent = byId('pubCampName').textContent = '未选择计划';
    markDirty(false);
    byId('railProgDots').querySelectorAll('span').forEach(dot => dot.classList.remove('on'));
    card.innerHTML = `<div class="hero-empty"><h1>${escapeHtml(ACTIVE_BRAND.name)}</h1>
      <p>暂无内容计划</p><button class="btn btn-ghost" onclick="openNewCampaignModal()">+ 新建计划</button></div>`;
    return;
  }
  const summary = PROJECTS.find(item => item.id === p.id);
  const poster = p.visual_picks?.cover_bg || p.visual_picks?.post45_bg || summary?.cover_thumb;
  const video = p.outputs?.video_report?.main_9x16?.file || p.timeline_clips?.find(c => c.type === 'video')?.abs_path;
  card.innerHTML = `
    ${poster ? `<img class="hero-photo" src="${fileUrl(poster)}" alt="">` : ''}
    ${video ? `<video id="focusVideo" preload="metadata" playsinline muted src="${fileUrl(video)}"></video>` : ''}
    <div class="hero-badges">${stageTag(p)}${platformIcons(true)}</div>
    <div class="hero-plate">
      <div class="hero-header">
        <div class="hero-copy">
          <h1>${escapeHtml(p.title_cn || p.sku_code)}</h1>
          <p>${escapeHtml([ACTIVE_BRAND.name, p.sku_cn || p.sku_code, p.scheduled_date || '待排期'].join(' · '))}</p>
        </div>
        <button class="btn hero-enter-btn" onclick="switchView('studio')">进入工坊<span aria-hidden="true">→</span></button>
      </div>
      ${video ? `
        <div class="hero-actions hero-scrubber">
          <button id="focusPlay" aria-label="播放" class="hero-play-btn">▶</button>
          <input type="range" id="focusSeek" aria-label="视频进度" min="0" max="100" step=".1" value="0">
          <span id="focusTime">0:00</span>
          <button class="btn hero-mini-enter" onclick="switchView('studio')">进入工坊 →</button>
        </div>` : ''}
    </div>`;
  if (!video) return;
  const player = byId('focusVideo');
  const play = byId('focusPlay');
  const seek = byId('focusSeek');
  const time = byId('focusTime');
  play.onclick = () => player.paused ? player.play().catch(() => toast('无法播放该视频')) : player.pause();
  player.onplay = player.onpause = () => {
    card.classList.toggle('playing', !player.paused || (player.currentTime > 0 && !player.ended));
    play.textContent = player.paused ? '▶' : 'Ⅱ';
    play.setAttribute('aria-label', player.paused ? '播放' : '暂停');
  };
  player.ontimeupdate = player.onloadedmetadata = () => {
    if (Number.isFinite(player.duration)) {
      seek.max = player.duration;
      seek.value = player.currentTime;
      seek.style.setProperty('--watched', (player.currentTime / player.duration * 100) + '%');
      time.textContent = _fmtSec(player.currentTime) + ' / ' + _fmtSec(player.duration);
    }
  };
  seek.oninput = () => {
    player.currentTime = Number(seek.value);
    card.classList.toggle('playing', !player.paused || player.currentTime > 0);
  };
}

new ResizeObserver(() => requestAnimationFrame(fitDeviceToViewport)).observe(byId('phoneFitBox'));
const initialCrawlSummary = byId('crawlerResultSummary').textContent;

function exclusionChips(value) {
  return (value || '').split(/[,，;；]/).map(s => s.trim()).filter(Boolean)
    .map(s => `<span>${escapeHtml(s)}</span>`).join('');
}

// Older workspaces may have moved. Match the actual, brand-scoped upload index.
async function resolveHistoryItems(recent, brandId) {
  const keys = new Set(recent.flatMap(h => (h.items || []).map(it => it.abs_path || it.file_name)));
  const files = new Map();
  for (let page = 1; files.size < keys.size; page++) {
    const res = await api(`/api/vault?brand_id=${encodeURIComponent(brandId)}&source_scope=upload&page_size=80&page=${page}`);
    for (const item of res.items) {
      if (keys.has(item.abs_path)) files.set(item.abs_path, item.abs_path);
      if (keys.has(item.file_name)) files.set(item.file_name, item.abs_path);
    }
    if (page * res.page_size >= res.total || ACTIVE_BRAND.id !== brandId) break;
  }
  return files;
}

// Brand kit. SVGs are displayed in image context, independent of page styles.
function toggleLogo(button) {
  const input = byId(button.getAttribute('aria-controls'));
  input.hidden = !input.hidden;
  button.setAttribute('aria-expanded', String(!input.hidden));
  button.textContent = input.hidden ? '编辑标志' : '收起';
  if (!input.hidden) input.focus();
}

function refreshKitPreview(event) {
  const changed = event?.target.id;
  if (!changed || changed === 'bk_name') byId('brandName').textContent = getVal('bk_name');
  if (!changed || changed === 'bk_excl') byId('brandTerms').innerHTML = exclusionChips(getVal('bk_excl'));
  for (const key of ['dark', 'accent']) {
    byId('hex_' + key).textContent = getVal('bk_' + key).toUpperCase();
  }
  if (!changed || changed === 'bk_ribbon') {
    const colors = getVal('bk_ribbon').split(',').map(v => v.trim()).filter(v => CSS.supports('color',v));
    byId('ribbonSwatches').replaceChildren(...colors.map(color => {
      const button = document.createElement('button');
      button.style.backgroundColor = color;
      button.title = '复制 ' + color;
      button.onclick = () => copyRaw(color);
      return button;
    }));
  }
  for (const key of ['white', 'dark']) {
    if (changed && changed !== 'bk_logo_' + key) continue;
    const code = getVal('bk_logo_' + key).trim();
    byId('svg_' + key).textContent = code ? (key === 'white' ? '白色标志' : '深色标志') : '未设置';
    const tile = byId(key === 'white' ? 'bkWhitePreview' : 'bkDarkPreview');
    const svg = new DOMParser().parseFromString(code, 'image/svg+xml').documentElement;
    if (!code || svg.localName !== 'svg') {
      tile.textContent = code ? '标志格式有误，请检查 SVG 代码' : '尚未设置标志';
      continue;
    }
    const img = new Image();
    img.alt = '品牌 Logo';
    img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(code);
    tile.replaceChildren(img);
  }
}
byId('view-brandkit').addEventListener('input', refreshKitPreview);

// Inspect registered routes without invoking any production job.
const documentedRoutes = byId('apiDocBox').textContent.trim().split('\n').map(line => {
  const [method, url] = line.trim().split(/\s+/);
  return {method, url, path: decodeURIComponent(new URL(url).pathname)};
});
function showApiRoutes(paths) {
  const normalize = path => path.replace(/\{[^}]+\}/g, '{}');
  let passed = 0;
  byId('apiDocBox').innerHTML = documentedRoutes.map(({method,url,path}) => {
    const found = paths && Object.entries(paths).some(([route,methods]) =>
      normalize(route) === normalize(path) && methods[method.toLowerCase()]);
    if (found) passed++;
    return `<div class="endpoint"><b>${method}</b><code>${escapeHtml(url)}</code>
      <span class="status-tag ${found ? 'st-approved' : 'st-draft'}">${paths ? (found ? '已找到' : '未找到') : '待检查'}</span></div>`;
  }).join('');
  return passed;
}
showApiRoutes();
async function checkOpenApi(button) {
  button.disabled = true;
  const label = byId('apiCheckStatus');
  label.textContent = '检查中…';
  try {
    const schema = await api('/openapi.json');
    const passed = showApiRoutes(schema.paths);
    label.textContent = `已找到 ${passed} / ${documentedRoutes.length} 个接口，未执行制作`;
  } catch (error) {
    showApiRoutes();
    label.textContent = '暂时无法读取接口列表，请稍后重试。';
  } finally {
    button.disabled = false;
  }
}

function showCrawlRecord(record, files) {
  if (currentQueue) return toast('正在采集，请在本次采集完成后查看记录');
  const items = (record.items || []).map(item => ({
    ...item, abs_path: files.get(item.abs_path || item.file_name)
  })).filter(item => item.abs_path);
  if (!items.length) return toast('这次采集没有可查看的文件，原文件可能已移动');
  byId('crawlPreviewTitle').textContent = `采集记录 · ${productLabel(record.sku_code)}`;
  renderCrawlResults({ ...record, items });
  if (items.length < record.items.length) {
    byId('crawlerResultSummary').append(`还有 ${record.items.length - items.length} 个原文件已移动或删除`);
  }
  byId('crawlPreviewTitle').scrollIntoView({block:'nearest'});
}

// The job API reports progress before it returns final, per-item results.
// Show new files indexed in the selected crawl directory during that period.
let currentQueue = null;
function beginCrawlPreview(brandId, sku) {
  const directory = 'crawled_' + sku.trim().replace(/[^A-Za-z0-9_-]+/g, '_');
  const url = `/api/vault?brand_id=${encodeURIComponent(brandId)}&source_scope=upload&sku_code=${encodeURIComponent(directory)}&page_size=80`;
  const baseline = api(url).then(res => new Set(res.items.map(it => it.abs_path))).catch(() => null);
  currentQueue = {url, baseline, loading:false};
  return currentQueue;
}
async function previewNewUploads(queue) {
  if (queue.loading) return;
  queue.loading = true;
  try {
    const before = await queue.baseline;
    if (!before) return;
    const data = await api(queue.url);
    if (queue !== currentQueue) return;
    const items = data.items.filter(it => !before.has(it.abs_path));
    if (items.length) byId('crawlerResultGrid').innerHTML = items.map(it =>
      `<div class="crawl-item-card">${thumb(it.abs_path)}<div class="crawl-item-foot">${escapeHtml(it.file_name)}</div></div>`
    ).join('');
  } catch {
    // The final job response is authoritative if the index is not available.
    queue.baseline = null;
  } finally {
    queue.loading = false;
  }
}
function failCrawlPreview(queue, error) {
  if (currentQueue !== queue) return;
  currentQueue = null;
  renderAssetRadar();
  byId('crawlerResultSummary').textContent = '采集未完成。' + friendlyError(error);
}

// Auto-growing seamless textareas across all views (replaces cramped scrollbars & native resize handles)
let editorCompactMode = false;
function autoSizeTextarea(el) {
  if (!el || el.tagName !== 'TEXTAREA') return;
  if (el.hidden || el.offsetParent === null) return;
  if (el.id === 'compActiveBody' && editorCompactMode) {
    el.style.height = '172px';
    el.style.overflowY = 'auto';
    return;
  }
  const maxH = el.id === 'compActiveBody' ? 460
    : (el.id === 'bk_pos' ? 420 : (el.id === 'compActiveExtra' ? 180 : 280));
  const minH = el.id === 'compActiveBody' ? 148
    : (el.id === 'compActiveExtra' ? 60 : (el.id === 'bk_pos' ? 120 : 60));
  el.style.height = 'auto';
  const next = Math.max(minH, Math.min(maxH, el.scrollHeight + 8));
  el.style.height = next + 'px';
  el.style.overflowY = el.scrollHeight + 8 > maxH ? 'auto' : 'hidden';
}

function autoSizeAllTextareas(root = document) {
  requestAnimationFrame(() => {
    root.querySelectorAll('textarea').forEach(el => autoSizeTextarea(el));
  });
}

function toggleEditorCompact() {
  editorCompactMode = !editorCompactMode;
  const btn = byId('btnToggleBodyCompact');
  if (btn) btn.textContent = editorCompactMode ? '展开全文' : '紧凑视图';
  autoSizeTextarea(byId('compActiveBody'));
}

document.addEventListener('input', e => {
  if (e.target && e.target.tagName === 'TEXTAREA') autoSizeTextarea(e.target);
});
window.addEventListener('resize', () => autoSizeAllTextareas());

// ==================== V3.2 INSTAGRAM 3-COLUMN FEED GRID PLANNER ====================
let IG_GRID_DRAG_ID = null;

function _sortedIgGridProjects() {
  const list = [...PROJECTS];
  const hasExplicit = list.some(p => Number.isFinite(p.grid_order));
  return list.sort((a, b) => {
    if (hasExplicit) {
      const oa = Number.isFinite(a.grid_order) ? a.grid_order : 9999;
      const ob = Number.isFinite(b.grid_order) ? b.grid_order : 9999;
      if (oa !== ob) return oa - ob;
    }
    const da = a.scheduled_date || '';
    const db = b.scheduled_date || '';
    if (da !== db) return db.localeCompare(da);
    return (b.issue_no || 0) - (a.issue_no || 0);
  });
}

function _igGridBrandDefaultAesthetic() {
  const b = ACTIVE_BRAND || {};
  if (b.aesthetic_preset) return b.aesthetic_preset;
  if (b.id === 'genesis' || b.id === 'velaturo') return 'editorial_minimal';
  return 'studio_proof';
}

function renderIgFeedGridPlanner() {
  const host = byId('ovModeIgGrid');
  if (!host || !ACTIVE_BRAND) return;
  const b = ACTIVE_BRAND;
  const items = _sortedIgGridProjects();
  const defaultAe = _igGridBrandDefaultAesthetic();
  const handle = (b.social_handle || b.id || 'brand').replace(/^@/, '');
  const domain = (b.website || '').replace(/^https?:\/\//i, '').replace(/\/$/, '');

  // Highlight circles: use generated Highlights Kit covers if present, else clean brand monogram rings
  const kitItems = (b.highlights_kit?.items || []).filter(x => x.kind === 'highlight');
  const avatarItem = (b.highlights_kit?.items || []).find(x => x.kind === 'avatar');
  const fallbackTitles = Array.isArray(META?.default_highlights)
    ? META.default_highlights
    : (META?.default_highlights?.[b.id] || ['Factory', 'Process', 'Catalog', 'OEM', 'Quality', 'FAQ']);
  const hlCirclesHtml = kitItems.length
    ? kitItems.slice(0, 7).map(it => `
        <div class="igp-hl-item">
          <div class="igp-hl-ring"><img src="${thumbUrl(it.abs_path)}" alt="${escapeHtml(it.title)}" /></div>
          <span>${escapeHtml(it.title)}</span>
        </div>`).join('')
    : fallbackTitles.slice(0, 6).map(t => `
        <div class="igp-hl-item">
          <div class="igp-hl-ring placeholder">${escapeHtml((b.name || 'B').slice(0, 1).toUpperCase())}</div>
          <span>${escapeHtml(t)}</span>
        </div>`).join('');

  const avatarHtml = avatarItem?.abs_path
    ? `<img src="${thumbUrl(avatarItem.abs_path)}" alt="${escapeHtml(b.name)}" />`
    : (typeof _buildBrandAvatar === 'function' ? _buildBrandAvatar(68, true) : escapeHtml((b.name || 'B').slice(0, 2)));

  // Visual health telemetry
  const total = items.length;
  const minimalCount = items.filter(p => (p.aesthetic_preset || defaultAe) !== 'studio_proof').length;
  const bwCount = items.filter(p => p.grade_preset === 'editorial_bw').length;
  const minimalPct = total ? Math.round((minimalCount / total) * 100) : 0;
  let maxHeavyStreak = 0, streak = 0;
  for (const p of items) {
    if ((p.aesthetic_preset || defaultAe) === 'studio_proof') {
      streak++;
      maxHeavyStreak = Math.max(maxHeavyStreak, streak);
    } else {
      streak = 0;
    }
  }
  const hasKit = kitItems.length > 0;

  const aeShort = { editorial_minimal: '极简', studio_proof: '纪实', editorial_card: '公告卡' };
  const swapChkState = byId('igSwapDatesChk')?.checked ?? true;

  const cellsHtml = items.map((p, idx) => {
    const thumbPath = p.ig_grid_thumb || p.cover_thumb;
    const ae = p.aesthetic_preset || defaultAe;
    const isMinimal = ae !== 'studio_proof';
    return `
      <div class="igp-cell" draggable="true" data-pid="${escapeHtml(p.id)}" data-idx="${idx}"
           ondragstart="onIgGridDragStart(event, '${escapeHtml(p.id)}')"
           ondragover="onIgGridDragOver(event)"
           ondragleave="onIgGridDragLeave(event)"
           ondrop="onIgGridDrop(event, '${escapeHtml(p.id)}')"
           ondragend="onIgGridDragEnd(event)">
        ${thumbPath ? `<img src="${thumbUrl(thumbPath)}" loading="lazy" alt="" draggable="false" />`
          : `<div class="igp-cell-empty">第 ${p.issue_no} 期</div>`}
        <div class="igp-cell-top">
          <span class="igp-pill ${isMinimal ? 'minimal' : 'proof'}">${aeShort[ae] || '标准'}</span>
          ${p.has_video ? '<span class="igp-vid-mark" title="短视频">▶</span>' : ''}
        </div>
        <div class="igp-cell-hover">
          <strong>第 ${p.issue_no} 期 · ${escapeHtml(p.title_cn || p.sku_code)}</strong>
          <span>${escapeHtml(p.scheduled_date || '待排期')}</span>
          <div class="igp-cell-actions">
            <button type="button" class="btn btn-xs" onclick="event.stopPropagation();openProject('${escapeHtml(p.id)}', true)">编辑</button>
            <button type="button" class="btn btn-xs" onclick="event.stopPropagation();quickSwitchGridAesthetic('${escapeHtml(p.id)}','${isMinimal ? 'studio_proof' : 'editorial_minimal'}')">${isMinimal ? '改纪实' : '改极简'}</button>
          </div>
        </div>
      </div>`;
  }).join('') || `<div class="empty-state" style="grid-column:1/-1">暂无计划，点击右上角「新建」添加内容。</div>`;

  host.innerHTML = `
    <div class="igp-layout">
      <div class="igp-phone-card glass">
        <div class="igp-phone-head">
          <div class="igp-profile-top">
            <div class="igp-avatar">${avatarHtml}</div>
            <div class="igp-profile-meta">
              <div class="igp-handle-row">
                <strong>${escapeHtml(handle)}</strong>
                <span class="igp-verified" title="官方认证样式">✓</span>
                <span class="igp-drag-hint">拖拽下方网格卡片即可调整主页视觉节奏</span>
              </div>
              <div class="igp-stats-row">
                <span><b>${total}</b> 帖</span>
                <span><b>${b.oem_only ? 'B2B OEM' : 'Official'}</b></span>
                ${domain ? `<span class="igp-domain">${escapeHtml(domain)}</span>` : ''}
              </div>
              <div class="igp-bio">${escapeHtml(b.tagline || b.mission || '')}</div>
            </div>
          </div>
          <div class="igp-hl-strip">${hlCirclesHtml}</div>
        </div>
        <div class="igp-grid-bar">
          <span>3 列 4:5 主页仿真网格（左上角为最新帖）</span>
          <label class="igp-swap-lbl">
            <input type="checkbox" id="igSwapDatesChk" ${swapChkState ? 'checked' : ''} />
            <span>拖拽换位时自动同步交换排期日期</span>
          </label>
        </div>
        <div class="igp-grid-3col" id="igPlannerGrid">${cellsHtml}</div>
      </div>

      <aside class="igp-side">
        <div class="card igp-health-card">
          <div class="card-head">
            <h2>主页视觉健康体检</h2>
            <span class="status-tag ${maxHeavyStreak >= 3 ? 'st-pending_review' : 'st-approved'}">${maxHeavyStreak >= 3 ? '建议调优' : '节奏良好'}</span>
          </div>
          <div class="igp-metric-grid">
            <div class="igp-metric">
              <strong>${minimalPct}%</strong>
              <span>极简画报占比</span>
            </div>
            <div class="igp-metric">
              <strong>${bwCount}</strong>
              <span>黑白质感穿插</span>
            </div>
            <div class="igp-metric">
              <strong>${hasKit ? kitItems.length + ' 枚' : '未生成'}</strong>
              <span>Highlights 圆标</span>
            </div>
          </div>
          <ul class="igp-checklist">
            <li class="${maxHeavyStreak >= 3 ? 'warn' : 'ok'}">
              ${maxHeavyStreak >= 3
                ? `检测到连续 ${maxHeavyStreak} 期为重字纪实封面，建议穿插极简纯图或 3×3 细节墙破除推销感。`
                : '封面信息密度控制得当，未出现连续 3 期重海报堆叠。'}
            </li>
            <li class="${bwCount > 0 ? 'ok' : 'tip'}">
              ${bwCount > 0
                ? `已穿插 ${bwCount} 期杂志黑白质感图，主页高级感与层次明确。`
                : '建议每 6–9 格穿插 1 张「杂志黑白」工艺特写或 3×3 细节拼图，参考 @bluesportswear 静奢节奏。'}
            </li>
            <li class="${hasKit ? 'ok' : 'tip'}">
              ${hasKit
                ? `已生成统一风格 Highlights 套件（${escapeHtml(b.highlights_kit.style)}），可直接上传至 IG 主页。`
                : '尚未生成统一的头像与 Highlights 圆形封面，建议前往「品牌中心」一键出图。'}
            </li>
          </ul>
          <div class="igp-quick-actions">
            <button class="btn btn-primary btn-sm" onclick="if(CURRENT_PROJECT){switchView('studio');switchStudioTab('canvas');openMoodboardModal();}else{toast('请先选择一期计划');}">拼一张 3×3 情绪板</button>
            <button class="btn btn-soft btn-sm" onclick="switchView('brandkit');setTimeout(()=>byId('hlKitCard')?.scrollIntoView({behavior:'smooth',block:'center'}),60)">生成头像与 Highlights 圆标</button>
            <button class="btn btn-ghost btn-sm" onclick="if(CURRENT_PROJECT){switchView('studio');switchStudioTab('canvas');}else{toast('请先选择一期计划');}">调整当期美学预设</button>
          </div>
        </div>
      </aside>
    </div>`;
}

function onIgGridDragStart(e, pid) {
  IG_GRID_DRAG_ID = pid;
  e.dataTransfer.effectAllowed = 'move';
  e.dataTransfer.setData('text/plain', pid);
  e.currentTarget.classList.add('dragging');
}
function onIgGridDragOver(e) {
  e.preventDefault();
  e.dataTransfer.dropEffect = 'move';
  e.currentTarget.classList.add('drag-over');
}
function onIgGridDragLeave(e) {
  e.currentTarget.classList.remove('drag-over');
}
function onIgGridDragEnd(e) {
  IG_GRID_DRAG_ID = null;
  document.querySelectorAll('#igPlannerGrid .igp-cell').forEach(el => el.classList.remove('dragging', 'drag-over'));
}
async function onIgGridDrop(e, targetPid) {
  e.preventDefault();
  e.currentTarget.classList.remove('drag-over');
  const fromPid = IG_GRID_DRAG_ID || e.dataTransfer.getData('text/plain');
  if (!fromPid || fromPid === targetPid || !ACTIVE_BRAND) return;
  const ordered = _sortedIgGridProjects().map(p => p.id);
  const fromIdx = ordered.indexOf(fromPid);
  const toIdx = ordered.indexOf(targetPid);
  if (fromIdx < 0 || toIdx < 0) return;
  ordered.splice(fromIdx, 1);
  ordered.splice(toIdx, 0, fromPid);
  const swapDates = !!byId('igSwapDatesChk')?.checked;
  try {
    const res = await api(`/api/brands/${encodeURIComponent(ACTIVE_BRAND.id)}/grid_reorder`, {
      method: 'POST',
      body: JSON.stringify({ project_ids: ordered, swap_dates: swapDates }),
    });
    if (res?.projects) {
      PROJECTS = res.projects.sort((a, b) => (a.issue_no || 0) - (b.issue_no || 0));
      renderProjectViews();
      renderWeek();
      toast(swapDates ? '已更新 IG 主页顺序并同步排期日期' : '已更新 IG 主页视觉顺序');
    }
  } catch (err) {
    toast('保存顺序失败：' + friendlyError(err));
  }
}

async function quickSwitchGridAesthetic(pid, nextPreset) {
  try {
    await api(`/api/projects/${encodeURIComponent(pid)}/aesthetic`, {
      method: 'PATCH',
      body: JSON.stringify({
        aesthetic_preset: nextPreset,
        dual_track_ig_clean: nextPreset === 'editorial_minimal',
      }),
    });
    const hit = PROJECTS.find(p => p.id === pid);
    if (hit) hit.aesthetic_preset = nextPreset;
    if (CURRENT_PROJECT?.id === pid) {
      CURRENT_PROJECT.aesthetic_preset = nextPreset;
      CURRENT_PROJECT.dual_track_ig_clean = nextPreset === 'editorial_minimal';
      if (savedProject) savedProject.aesthetic_preset = nextPreset;
    }
    renderIgFeedGridPlanner();
    toast(nextPreset === 'editorial_minimal' ? '已切换为极简画报风格' : '已切换为纪实工程风格');
  } catch (err) {
    toast('切换失败：' + friendlyError(err));
  }
}
