// One editing session per source image, shared across editor tabs.
const retouch = (() => {
  const base = byId('retouchBaseCanvas');
  const canvas = byId('retouchMaskCanvas');
  const brush = canvas.getContext('2d', {willReadFrequently:true});
  const display = base.getContext('2d');
  const cursor = byId('rtCursor');
  const controls = {brightness:'rtBri', contrast:'rtCon', saturation:'rtSat', warmth:'rtWarmth', sharpness:'rtShp'};
  const DEFAULT_GRADE_PRESETS = [
    { id: 'original',         name: '原图自然',   brightness: 1.00, contrast: 1.04, saturation: 1.02, warmth: 0.00,  sharpness: 1.08 },
    { id: 'warm_ivory',       name: '暖象牙静奢', brightness: 1.03, contrast: 1.06, saturation: 0.76, warmth: 0.38,  sharpness: 1.10 },
    { id: 'editorial_bw',     name: '杂志黑白',   brightness: 1.02, contrast: 1.18, saturation: 0.00, warmth: 0.00,  sharpness: 1.16 },
    { id: 'gallery_daylight', name: '画廊自然光', brightness: 1.04, contrast: 1.05, saturation: 0.92, warmth: 0.14,  sharpness: 1.12 },
    { id: 'soft_film',        name: '柔和胶片',   brightness: 1.01, contrast: 1.08, saturation: 0.84, warmth: 0.22,  sharpness: 1.06 },
    { id: 'matte_steel',      name: '暗钢工业',   brightness: 0.97, contrast: 1.16, saturation: 0.78, warmth: -0.22, sharpness: 1.18 },
  ];
  const strokes = [];
  let worker, source, preview, pointer, originalView, revision, frame, busy, pending, maskChanged;
  let activePreset = '';
  const settings = () => Object.fromEntries(Object.entries(controls).map(([key,id]) => [key, byId(id).valueAsNumber]));

  function getGradePresetsList() {
    const raw = (typeof META !== 'undefined' && META?.grade_presets) || DEFAULT_GRADE_PRESETS;
    if (Array.isArray(raw)) return raw;
    return Object.entries(raw).map(([id, p]) => ({ id, ...p }));
  }

  function renderPresetChips() {
    const bar = byId('rtPresetBar');
    if (!bar) return;
    const presets = getGradePresetsList();
    bar.innerHTML = presets.map(p =>
      `<button type="button" class="rt-preset-chip ${activePreset === p.id ? 'active' : ''}" data-gpreset="${escapeHtml(p.id)}" title="${escapeHtml(p.desc || '')}">${escapeHtml(p.name || p.id)}</button>`
    ).join('');
    bar.querySelectorAll('[data-gpreset]').forEach(btn => {
      btn.onclick = () => applyPreset(btn.dataset.gpreset);
    });
  }

  function applyPreset(presetId) {
    const p = getGradePresetsList().find(x => x.id === presetId);
    if (!p) return;
    activePreset = presetId;
    for (const [key, id] of Object.entries(controls)) {
      if (p[key] !== undefined && byId(id)) byId(id).value = p[key];
    }
    renderPresetChips();
    updateLabels();
    show(false);
    schedule();
  }

  function dispose() {
    worker?.terminate();
    cancelAnimationFrame(frame);
    worker = source = preview = pointer = null;
    busy = pending = maskChanged = originalView = false;
    revision = frame = strokes.length = 0;
    byId('rtPaneLocal').inert = false;
    cursor.hidden = byId('rtPicture').hidden = true;
    byId('rtSave').disabled = true;
    brush.clearRect(0, 0, canvas.width, canvas.height);
  }

  function updateLabels() {
    for (const id of Object.values(controls)) {
      byId('lbl' + id[0].toUpperCase() + id.slice(1)).value = byId(id).valueAsNumber.toFixed(2);
    }
    byId('rtBrushValue').value = getVal('rtBrushSize');
    byId('rtUndo').disabled = byId('rtClear').disabled = !strokes.length;
    const mode = getVal('rtMode');
    const ai = mode === 'documentary_hd' || (mode === 'local_ai_patch' && strokes.length > 0);
    byId('rtHint').textContent = ai
      ? '当前预览调色和本地修补。保存后才开始 AI 处理，可在任务中心查看成图。'
      : mode === 'local_ai_patch' ? '涂抹后可用 AI 修补。未涂抹时只保存画面调整。'
      : '在图片上涂抹要修补的地方，松开即可预览。保存时会用原图精细修补。';
    byId('rtSave').textContent = ai ? '用 AI 处理并保存' : '保存修补后的图片';
  }

  function show(original) {
    originalView = original;
    for (const id of ['rtOriginal', 'rtPreview']) {
      const active = (id === 'rtOriginal') === original;
      byId(id).classList.toggle('active', active);
      byId(id).setAttribute('aria-pressed', String(active));
    }
    const picture = byId('rtPicture');
    picture.classList.toggle('mirrored', !original && byId('rtFlipH').checked);
    picture.classList.toggle('original', original);
    if (original) cursor.hidden = true;
    if (!source) return;
    display.putImageData(original || !preview ? source : preview, 0, 0);
    byId('rtStatus').textContent = original ? '未修改' :
      pointer != null ? '正在涂抹' : !preview || maskChanged ? '正在更新…' :
      strokes.length ? '修补预览' : '实时预览';
    canvas.classList.toggle('painting', pointer != null);
  }

  // Limit work to one frame in flight. Coalesce slider input, and recompute
  // the more expensive repair only when a brush stroke actually changes.
  function schedule(changed = false) {
    if (!source) return;
    maskChanged ||= changed;
    if (changed) revision++;
    pending = true;
    if (originalView || changed) show(false);
    if (busy || frame) return;
    frame = requestAnimationFrame(() => {
      frame = 0;
      const message = {revision, settings:settings()};
      if (!preview) message.source = source;
      if (maskChanged) message.mask = strokes.length ? brush.getImageData(0,0,canvas.width,canvas.height).data : null;
      pending = maskChanged = false;
      busy = true;
      worker.postMessage(message);
    });
  }

  function resetGrade() {
    activePreset = '';
    for (const id of Object.values(controls)) byId(id).value = byId(id).defaultValue;
    byId('rtFlipH').checked = false;
    renderPresetChips();
    updateLabels();
    show(false);
    schedule();
  }

  function fail() {
    dispose();
    byId('rtStatus').textContent = '预览加载失败，请重新打开图片';
  }

  async function start() {
    if (worker) return;
    byId('rtStatus').textContent = '正在载入图片…';
    setVal('rtMode', 'local_erase');
    setVal('rtBrushSize', byId('rtBrushSize').defaultValue);
    resetGrade();
    const img = byId('autoSrcPreview');
    const session = worker = new Worker('/static/retouch-worker.js?v=studio9');
    session.onerror = () => { if (session === worker) fail(); };
    session.onmessage = ({data}) => {
      if (session !== worker) return;
      busy = false;
      if (data.revision === revision) {
        preview = new ImageData(data.pixels, base.width, base.height);
        if (!byId('rtPaneLocal').inert) byId('rtSave').disabled = false;
        show(originalView);
      }
      if (pending) schedule();
    };
    try {
      await img.decode();
      if (session !== worker) return;
      const scale = Math.min(1, 960 / Math.max(img.naturalWidth, img.naturalHeight));
      base.width = canvas.width = Math.max(1, Math.round(img.naturalWidth * scale));
      base.height = canvas.height = Math.max(1, Math.round(img.naturalHeight * scale));
      display.imageSmoothingQuality = 'high';
      display.drawImage(img, 0, 0, base.width, base.height);
      source = display.getImageData(0, 0, base.width, base.height);
      byId('rtPicture').hidden = false;
      schedule();
    } catch {
      if (session === worker) fail();
    }
  }

  function locate(e) {
    const rect = canvas.getBoundingClientRect();
    const x = e.clientX - rect.left, y = e.clientY - rect.top;
    const size = byId('rtBrushSize').valueAsNumber;
    cursor.hidden = false;
    cursor.style.cssText = 'width:' + size + 'px;height:' + size + 'px;left:' + x + 'px;top:' + y + 'px';
    // The backend repairs in original coordinates, then mirrors both layers.
    return {
      x: (byId('rtFlipH').checked ? rect.width - x : x) * canvas.width / rect.width,
      y: y * canvas.height / rect.height,
      size: size * canvas.width / rect.width,
    };
  }

  function segment(from, to, size) {
    brush.strokeStyle = '#e34855';
    brush.lineWidth = size;
    brush.lineCap = 'round';
    brush.beginPath();
    brush.moveTo(from.x, from.y);
    brush.lineTo(to.x, to.y);
    brush.stroke();
  }

  function redraw() {
    brush.clearRect(0, 0, canvas.width, canvas.height);
    for (const stroke of strokes) {
      stroke.forEach((pt, i) => segment(stroke[i-1] || pt, pt, stroke[0].size));
    }
    updateLabels();
    schedule(true);
  }

  canvas.onpointerdown = e => {
    if (!source || pointer != null || e.button !== 0 || originalView) return;
    pointer = e.pointerId;
    canvas.setPointerCapture(pointer);
    const pt = locate(e);
    strokes.push([pt]);
    segment(pt, pt, pt.size);
    show(false);
  };
  canvas.onpointermove = e => {
    if (!source || originalView) return;
    const pt = locate(e);
    if (pointer !== e.pointerId) return;
    const stroke = strokes.at(-1);
    segment(stroke.at(-1), pt, stroke[0].size);
    stroke.push(pt);
  };
  canvas.onpointerleave = () => { cursor.hidden = true; };
  canvas.onlostpointercapture = canvas.onpointerup = canvas.onpointercancel = e => {
    if (pointer !== e.pointerId) return;
    pointer = null;
    cursor.hidden = true;
    updateLabels();
    schedule(true);
  };

  byId('rtUndo').onclick = () => { if (pointer == null) { strokes.pop(); redraw(); } };
  byId('rtClear').onclick = () => { if (pointer == null) { strokes.length = 0; redraw(); } };
  byId('rtReset').onclick = resetGrade;
  byId('rtOriginal').onclick = () => show(true);
  byId('rtPreview').onclick = () => show(false);
  byId('rtFlipH').onchange = () => show(false);
  byId('rtMode').onchange = () => { updateLabels(); show(false); };
  byId('rtBrushSize').oninput = () => { updateLabels(); show(false); };
  for (const id of Object.values(controls)) {
    byId(id).oninput = () => { activePreset = ''; renderPresetChips(); updateLabels(); schedule(); };
  }

  function values() {
    return {
      ...settings(),
      flip_h: byId('rtFlipH').checked,
      mode: getVal('rtMode'),
      mask_data_url: strokes.length ? canvas.toDataURL('image/png') : '',
    };
  }
  return { start, dispose, values, applyPreset };
})();

function retouchResultLinks(job) {
  if (job.status !== 'done' || !['auto_purify','i2i','retouch'].includes(job.kind)) return '';
  const results = (job.result?.items || [job.result]).filter(item => item?.abs_path);
  if (!results.length) return '';
  return `<div class="job-photos">${results.map((item, index) => `
    <button type="button" data-path="${escapeHtml(item.abs_path)}" onclick="showRetouchResult(this.dataset.path)" aria-label="查看成图 ${index + 1}">
      <img loading="lazy" src="${thumbUrl(item.abs_path)}" alt="" />${results.length === 1 ? '查看成图' : ''}
    </button>`).join('')}</div>`;
}

function showRetouchResult(path) {
  const dialog = byId('photoResult');
  const img = dialog.querySelector('img');
  img.onerror = () => {
    dialog.close();
    toast('无法显示成图，请检查文件是否仍在原位置');
  };
  img.src = fileUrl(path);
  dialog.onclose = () => img.removeAttribute('src');
  dialog.showModal();
}
