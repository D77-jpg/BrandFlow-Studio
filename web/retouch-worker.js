// The worker keeps the ungraded pixels. Slider events never compound earlier edits.
let original, repaired, width, height, toned;
const clip = value => Math.min(255, Math.max(0, Math.floor(value + 1e-6)));
const luma = (r,g,b) => (19595 * r + 38470 * g + 7471 * b + 32768) >> 16;

// Follow the save pipeline in photo_retouch._apply_photo_grade. Pillow uses the
// mean luminance of the brightened image as the contrast pivot, unlike CSS.
function grade(src, {brightness, contrast, saturation, sharpness, warmth = 0}) {
  const lut = new Uint8Array(256);
  for (let i = 0; i < 256; i++) lut[i] = clip(i * brightness);
  let sum = 0;
  for (let i = 0; i < src.length; i += 4) {
    sum += luma(lut[src[i]], lut[src[i+1]], lut[src[i+2]]);
  }
  const mean = Math.round(sum / (width * height));
  for (let i = 0; i < 256; i++) lut[i] = clip(mean + (lut[i] - mean) * contrast);
  const hasWarmth = Math.abs(warmth) > 0.005;
  const rShift = warmth * 22.0;
  const bShift = -warmth * 18.0;
  for (let i = 0; i < src.length; i += 4) {
    const r = lut[src[i]], g = lut[src[i+1]], b = lut[src[i+2]];
    const gray = luma(r,g,b);
    let tr = clip(gray + (r - gray) * saturation);
    const tg = clip(gray + (g - gray) * saturation);
    let tb = clip(gray + (b - gray) * saturation);
    if (hasWarmth) {
      tr = clip(tr + rShift);
      tb = clip(tb + bShift);
    }
    toned[i] = tr;
    toned[i+1] = tg;
    toned[i+2] = tb;
    toned[i+3] = 255;
  }
  const result = new Uint8ClampedArray(toned);
  if (sharpness === 1) return result;

  // ImageEnhance.Sharpness blends against a 3x3 SMOOTH kernel, preserving edges.
  const row = width * 4;
  for (let y = 1; y < height - 1; y++) {
    for (let x = 1; x < width - 1; x++) {
      const start = y * row + x * 4;
      for (let i = start; i < start + 3; i++) {
        const smooth = Math.round((toned[i] * 5 + toned[i-4] + toned[i+4]
          + toned[i-row-4] + toned[i-row] + toned[i-row+4]
          + toned[i+row-4] + toned[i+row] + toned[i+row+4]) / 13);
        result[i] = clip(smooth + (toned[i] - smooth) * sharpness);
      }
    }
  }
  return result;
}

// Fast local approximation while editing. Fill from the unpainted perimeter
// inward and diffuse only within the selection. Saving retains the full-size
// SciPy repair (including texture synthesis) or the selected AI method.
function repair(mask) {
  const count = width * height;
  const hole = new Uint8Array(count);
  const painted = new Int32Array(count);
  let end = 0;
  for (let i = 0; i < count; i++) {
    if (mask[i * 4 + 3] > 40) {
      hole[i] = 1;
      painted[end++] = i;
    }
  }
  if (!end || end === count) return original;
  const data = new Uint8ClampedArray(original);
  const offsets = [-1, 1, -width, width];
  const adjacent = (i, j) => j >= 0 && j < count &&
    (Math.abs(i-j) === width || Math.floor(i/width) === Math.floor(j/width));
  const queue = new Int32Array(end);
  let tail = 0;
  for (let p = 0; p < end; p++) {
    const i = painted[p];
    if (offsets.some(d => adjacent(i, i+d) && !hole[i+d])) {
      queue[tail++] = i;
      hole[i] = 2; // queued
    }
  }
  function fillPixel(i) {
    let r = 0, g = 0, b = 0, n = 0;
    for (const offset of offsets) {
      const j = i + offset;
      if (!adjacent(i, j)) continue;
      if (hole[j] === 1) {
        queue[tail++] = j;
        hole[j] = 2;
      }
      if (hole[j]) continue;
      r += data[4*j];
      g += data[4*j+1];
      b += data[4*j+2];
      n++;
    }
    if (!n) return;
    data[4*i] = r/n;
    data[4*i+1] = g/n;
    data[4*i+2] = b/n;
    hole[i] = 0;
  }
  let depth = 0;
  for (let p = 0; p < tail; depth++) {
    const boundary = tail;
    while (p < boundary) fillPixel(queue[p++]);
  }
  // A summed-area table makes wide, progressively smaller smoothing passes
  // inexpensive even for a large brush. Only write back to painted pixels.
  const stride = width + 1;
  const area = new Uint32Array(stride * (height + 1));
  const radius = Math.min(30, Math.max(4, Math.round(depth * .75)));
  for (const r of [radius, Math.ceil(radius * .55), Math.ceil(radius * .28)]) {
    for (let c = 0; c < 3; c++) {
      for (let y = 0; y < height; y++) {
        let sum = 0;
        for (let x = 0; x < width; x++) {
          sum += data[(y * width + x) * 4 + c];
          const k = (y + 1) * stride + x + 1;
          area[k] = sum + area[k - stride];
        }
      }
      for (let p = 0; p < end; p++) {
        const i = painted[p], x = i % width, y = Math.floor(i / width);
        const left = Math.max(0, x-r), right = Math.min(width, x+r+1);
        const top = Math.max(0, y-r), bottom = Math.min(height, y+r+1);
        const sum = area[bottom*stride+right] - area[bottom*stride+left]
          - area[top*stride+right] + area[top*stride+left];
        data[i*4+c] = sum / ((bottom-top) * (right-left));
      }
    }
  }
  return data;
}

self.onmessage = ({data}) => {
  if (data.source) {
    ({width, height} = data.source);
    original = repaired = data.source.data;
    toned = new Uint8ClampedArray(original.length);
  }
  if ('mask' in data) repaired = data.mask ? repair(data.mask) : original;
  const pixels = grade(repaired, data.settings);
  self.postMessage({pixels, revision: data.revision}, [pixels.buffer]);
};
