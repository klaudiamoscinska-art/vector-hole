// GG-CITY-RASTER-01: builds city-raster.js (the Core City Centrum's painted bitmaps, WebP as data: URLs) from the
// GLITCH_GULP_Core_City_Asset_Pack_v1 package. Dev-only (needs the Playwright install the qa/ suites use); not shipped.
//   node tools/build-city-raster.mjs --pack=<unpacked package dir> [--out=<dir for the work files>] [--check]
// What it does with the package (nothing is repainted; every step is a resample, an alpha clean-up or a crop):
//  - background (layers/background.png, 1536x1024 RGB): kept at its native width, cropped under its flat band
//    (BG_HORIZON = the row the game puts on the street line, + BG_KEEP rows); lossy WebP, no alpha.
//  - waterfront (layers/waterfront_trim.png): the package's alpha around the trees and bushes holds rectangular
//    pink / green haze and noise under the pavement. The pavement band (the first row at least 95% opaque down to
//    the last row whose mean alpha is > 100) is made opaque over the game's street color; every row under it is
//    cleared; above it (cleanArt): the dark, translucent haze that surrounds every crown and bush is cut -- alpha below
//    HAZE_LOW goes, alpha up to HAZE_HIGH is stretched to opaque, a translucent pixel takes the color of the solid art
//    next to it (no dark fringe), pixels with no solid art within FRINGE px go, and the specks (< SPECK px) go.
//    The lamp heads (warm, bright blobs just above the pavement) are located for the stage-2 glow.
//  - Core tower (layers/core_tower.png): the same fade on its dark halo (TOWER_FALLOFF), cropped to what is left.
//  - building modules (modules/<type>/{roof,floor,base}.png): each scaled to MODULE_W px wide (the widest a slot is
//    drawn: a 2560 px desktop frame x DPR 2), heights in proportion; a set keeps one scale.
// --check re-decodes every data: URL of the written module and compares its size with the log.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { chromium } from '../qa/lib.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const arg = (n, d) => { const a = process.argv.find((x) => x.startsWith('--' + n + '=')); return a ? a.slice(n.length + 3) : d; };
const PACK = path.resolve(arg('pack', ''));
const OUT = path.resolve(arg('out', path.join(ROOT, 'qa', 'out', 'city-raster')));
const CHECK = process.argv.includes('--check');
if (!arg('pack', '')) { console.error('usage: node tools/build-city-raster.mjs --pack=DIR [--out=DIR] [--check]'); process.exit(2); }

const TYPES = ['01_cyan_flat', '02_cyan_dome', '03_violet_step', '04_violet_slope', '05_pink_round', '06_pink_spire', '07_green_terrace', '08_green_dome', '09_gold_slope', '10_gold_dome'];
const MODULE_W = 160;
const BG_HORIZON = 870, BG_KEEP = 40;
const HAZE_LOW = 180, HAZE_HIGH = 245, FRINGE = 3, SPECK = 60, CLOUD_DARK = 145, CLOUD_DEPTH = 40, CLOUD_THIN = 6, TOWER_FALLOFF = 16;
const STREET = [7, 21, 36]; // #071524, the pavement's backing (between --nc-bg and the old street strip)
const Q = { bg: 0.8, wf: 0.85, tower: 0.88, module: 0.88 };

for (const t of TYPES) for (const m of ['roof', 'floor', 'base']) if (!fs.existsSync(path.join(PACK, 'modules', t, m + '.png'))) throw new Error('missing modules/' + t + '/' + m + '.png');
const png = (rel) => fs.readFileSync(path.join(PACK, rel)).toString('base64');

const browser = await chromium.launch();
const page = await browser.newPage();
await page.setContent('<canvas id="c"></canvas>');
// Shared page helpers: load a PNG, resample in halving steps (one big step aliases), encode WebP.
await page.evaluate(() => {
  window.load = async (b64) => { const img = new Image(); img.src = 'data:image/png;base64,' + b64; await img.decode(); const c = document.createElement('canvas'); c.width = img.naturalWidth; c.height = img.naturalHeight; c.getContext('2d').drawImage(img, 0, 0); return c; };
  window.resample = (src, w, h) => {
    let s = src, sw = src.width, sh = src.height;
    while (sw > w * 2 && sh > h * 2) { const c = document.createElement('canvas'); c.width = Math.ceil(sw / 2); c.height = Math.ceil(sh / 2); const g = c.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(s, 0, 0, c.width, c.height); s = c; sw = c.width; sh = c.height; }
    const out = document.createElement('canvas'); out.width = w; out.height = h; const g = out.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(s, 0, 0, sw, sh, 0, 0, w, h); return out;
  };
  window.encode = async (c, q) => {
    const blob = await new Promise((res) => c.toBlob(res, 'image/webp', q));
    const buf = new Uint8Array(await blob.arrayBuffer()); let s = '';
    for (let i = 0; i < buf.length; i += 0x8000) s += String.fromCharCode.apply(null, buf.subarray(i, i + 0x8000));
    return btoa(s);
  };
  window.pngOf = (c) => c.toDataURL('image/png').split(',')[1];
  // Alpha kept only near the solid art: distance (chamfer 3-4, in px) to a pixel with alpha >= 240,
  // full alpha up to 2 px, then (1 - (d - 2) / R)^2 down to 0 at R + 2. Rows >= fromRow are left alone.
  window.fadeHaze = (c, R, toRow) => {
    const W = c.width, H = toRow == null ? c.height : toRow, g = c.getContext('2d'), id = g.getImageData(0, 0, W, c.height), d = id.data;
    const INF = 1e9, dist = new Float64Array(W * H);
    for (let i = 0; i < W * H; i++) dist[i] = d[i * 4 + 3] >= 240 ? 0 : INF;
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const i = y * W + x; let v = dist[i]; if (!v) continue;
      if (x > 0) v = Math.min(v, dist[i - 1] + 3); if (y > 0) { v = Math.min(v, dist[i - W] + 3); if (x > 0) v = Math.min(v, dist[i - W - 1] + 4); if (x < W - 1) v = Math.min(v, dist[i - W + 1] + 4); } dist[i] = v; }
    for (let y = H - 1; y >= 0; y--) for (let x = W - 1; x >= 0; x--) { const i = y * W + x; let v = dist[i]; if (!v) continue;
      if (x < W - 1) v = Math.min(v, dist[i + 1] + 3); if (y < H - 1) { v = Math.min(v, dist[i + W] + 3); if (x < W - 1) v = Math.min(v, dist[i + W + 1] + 4); if (x > 0) v = Math.min(v, dist[i + W - 1] + 4); } dist[i] = v; }
    for (let i = 0; i < W * H; i++) { const px = dist[i] / 3; if (px <= 2) continue; const f = Math.max(0, 1 - (px - 2) / R); d[i * 4 + 3] = Math.round(d[i * 4 + 3] * f * f); }
    g.putImageData(id, 0, 0);
  };
  // The waterfront's art without the package's haze (rows < toRow): see the header.
  window.cleanArt = (c, lo, hi, fringe, speck, dark, depth, thin, toRow) => {
    const TRUNK = 75;
    const W = c.width, H = toRow, g = c.getContext('2d'), id = g.getImageData(0, 0, W, c.height), d = id.data;
    const solid = new Uint8Array(W * H), a2 = new Uint8Array(W * H);
    for (let i = 0; i < W * H; i++) { const a = d[i * 4 + 3]; solid[i] = a >= 240 ? 1 : 0; const t = Math.min(1, Math.max(0, (a - lo) / (hi - lo))); a2[i] = Math.round(255 * t * t * (3 - 2 * t)); }
    // The dark mass: the package paints an opaque dusky cloud (v = the brightest channel < dark) around every crown and lamp.
    // Dark pixels reachable from the transparent side within `depth` px are the cloud, except what is thin (an
    // opening of radius `thin` drops it: the trunks stay).
    const V = (i) => Math.max(d[i * 4], d[i * 4 + 1], d[i * 4 + 2]);
    const cloud = new Uint8Array(W * H), depthAt = new Int16Array(W * H).fill(-1), q = [];
    const isDark = (i) => a2[i] > 0 && V(i) < dark;
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const i = y * W + x; if (a2[i]) continue;
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const xx = x + dx, yy = y + dy; if (xx < 0 || yy < 0 || xx >= W || yy >= H) continue; const j = yy * W + xx; if (depthAt[j] < 0 && isDark(j)) { depthAt[j] = 1; q.push(j); } } }
    for (let h = 0; h < q.length; h++) { const k = q[h]; cloud[k] = 1; if (depthAt[k] >= depth) continue; const kx = k % W, ky = (k - kx) / W;
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const xx = kx + dx, yy = ky + dy; if (xx < 0 || yy < 0 || xx >= W || yy >= H) continue; const j = yy * W + xx; if (depthAt[j] < 0 && isDark(j)) { depthAt[j] = depthAt[k] + 1; q.push(j); } } }
    const box = (m, r, grow) => { // separable box min (erode) / max (dilate) of a mask
      const t = new Uint8Array(W * H), o = new Uint8Array(W * H), hit = grow ? 1 : 0;
      for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { let v = grow ? 0 : 1; for (let k = -r; k <= r; k++) { const xx = x + k; const b = xx < 0 || xx >= W ? (grow ? 0 : 1) : m[y * W + xx]; if (b === hit) { v = hit; break; } } t[y * W + x] = v; }
      for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { let v = grow ? 0 : 1; for (let k = -r; k <= r; k++) { const yy = y + k; const b = yy < 0 || yy >= H ? (grow ? 0 : 1) : t[yy * W + x]; if (b === hit) { v = hit; break; } } o[y * W + x] = v; }
      return o; };
    const opened = box(box(cloud, thin, false), thin, true);
    // (only the last TRUNK rows over the pavement may keep thin dark parts -- the trunks; a thin tip higher up is cloud)
    for (let i = 0; i < W * H; i++) if (cloud[i] && (opened[i] || i < (H - TRUNK) * W)) { a2[i] = 0; solid[i] = 0; }
    // a translucent pixel is the nearest solid art's color (fringe px reach), none near: gone
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const i = y * W + x; if (solid[i]) { a2[i] = d[i * 4 + 3]; continue; } if (!a2[i]) continue;
      let r = 0, gg = 0, b = 0, n = 0;
      for (let yy = Math.max(0, y - fringe); yy <= Math.min(H - 1, y + fringe); yy++) for (let xx = Math.max(0, x - fringe); xx <= Math.min(W - 1, x + fringe); xx++) { const j = yy * W + xx; if (solid[j]) { r += d[j * 4]; gg += d[j * 4 + 1]; b += d[j * 4 + 2]; n++; } }
      if (!n) { a2[i] = 0; continue; }
      d[i * 4] = Math.round(r / n); d[i * 4 + 1] = Math.round(gg / n); d[i * 4 + 2] = Math.round(b / n); }
    // specks: connected pieces (8-neighbours) of the art smaller than `speck` px
    const seen = new Uint8Array(W * H), stack = [];
    for (let s0 = 0; s0 < W * H; s0++) { if (!a2[s0] || seen[s0]) continue; const comp = [s0]; seen[s0] = 1; stack.push(s0);
      while (stack.length) { const k = stack.pop(), kx = k % W, ky = (k - kx) / W;
        for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const x = kx + dx, y = ky + dy; if (x < 0 || y < 0 || x >= W || y >= H) continue; const j = y * W + x; if (a2[j] && !seen[j]) { seen[j] = 1; stack.push(j); comp.push(j); } } }
      if (comp.length < speck) for (const k of comp) a2[k] = 0; }
    for (let i = 0; i < W * H; i++) d[i * 4 + 3] = a2[i];
    g.putImageData(id, 0, 0);
  };
  window.alphaBox = (c, min = 6) => { const W = c.width, H = c.height, d = c.getContext('2d').getImageData(0, 0, W, H).data; let x0 = W, y0 = H, x1 = -1, y1 = -1;
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (d[(y * W + x) * 4 + 3] > min) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
    return [x0, y0, x1 - x0 + 1, y1 - y0 + 1]; };
  window.crop = (c, [x, y, w, h]) => { const o = document.createElement('canvas'); o.width = w; o.height = h; o.getContext('2d').drawImage(c, -x, -y); return o; };
});

const log = [];
const data = { mod: {} };
const meta = {};
const previews = {};
fs.mkdirSync(OUT, { recursive: true });

// ---- background
{
  const r = await page.evaluate(async ({ b64, H, q }) => {
    const c = await load(b64); const o = crop(c, [0, 0, c.width, H]);
    // edge columns: the package says the first and last match (horizontal tiling)
    const d = o.getContext('2d').getImageData(0, 0, o.width, o.height).data; let diff = 0;
    for (let y = 0; y < o.height; y++) { const a = y * o.width * 4, b = a + (o.width - 1) * 4; diff = Math.max(diff, Math.abs(d[a] - d[b]) + Math.abs(d[a + 1] - d[b + 1]) + Math.abs(d[a + 2] - d[b + 2])); }
    return { b64: await encode(o, q), w: o.width, h: o.height, edgeDiff: diff };
  }, { b64: png('layers/background.png'), H: BG_HORIZON + BG_KEEP, q: Q.bg });
  data.bg = r.b64; meta.bg = { w: r.w, h: r.h, horizon: BG_HORIZON };
  log.push({ part: 'background', size: [r.w, r.h], edgeColumnMaxDiff: r.edgeDiff, quality: Q.bg });
}

// ---- waterfront
{
  const r = await page.evaluate(async ({ b64, lo, hi, fringe, speck, dark, depth, thin, street, q }) => {
    const c = await load(b64), W = c.width, H = c.height, g = c.getContext('2d');
    let id = g.getImageData(0, 0, W, H), d = id.data;
    const rowOpaque = (y) => { let n = 0; for (let x = 0; x < W; x++) if (d[(y * W + x) * 4 + 3] > 200) n++; return n / W; };
    const rowMean = (y) => { let s = 0; for (let x = 0; x < W; x++) s += d[(y * W + x) * 4 + 3]; return s / W; };
    let top = 0; while (top < H && rowOpaque(top) < 0.95) top++;
    let bot = H - 1; while (bot > top && rowMean(bot) <= 100) bot--;
    // the pavement band: opaque over the street color; everything under it cleared
    for (let y = top; y < H; y++) for (let x = 0; x < W; x++) { const i = (y * W + x) * 4, a = d[i + 3] / 255;
      if (y > bot) { d[i + 3] = 0; continue; }
      d[i] = Math.round(d[i] * a + street[0] * (1 - a)); d[i + 1] = Math.round(d[i + 1] * a + street[1] * (1 - a)); d[i + 2] = Math.round(d[i + 2] * a + street[2] * (1 - a)); d[i + 3] = 255; }
    g.putImageData(id, 0, 0);
    cleanArt(c, lo, hi, fringe, speck, dark, depth, thin, top);
    const box = alphaBox(c, 6); const y0 = box[1];
    const o = crop(c, [0, y0, W, bot + 1 - y0]);
    // the lamp heads: warm, bright pixels in the 40 rows over the pavement, grouped by x
    const od = o.getContext('2d').getImageData(0, 0, o.width, o.height).data, cols = new Float64Array(W), rows = new Float64Array(W);
    const pTop = top - y0;
    for (let y = Math.max(0, pTop - 40); y < pTop; y++) for (let x = 0; x < W; x++) { const i = (y * W + x) * 4;
      if (od[i + 3] > 200 && od[i] > 240 && od[i + 1] > 210 && od[i + 2] < 200 && od[i] - od[i + 2] > 70) { cols[x]++; rows[x] += y; } }
    const lamps = []; let run = null;
    // (a gap of up to 12 columns stays in one lamp: a small head can split in two runs)
    for (let x = 0; x <= W; x++) { if (x < W && cols[x] > 0) { if (!run) run = { x0: x, n: 0, ys: 0 }; run.n += cols[x]; run.ys += rows[x]; run.x1 = x; }
      else if (run && (x >= W || x - run.x1 > 12)) { if (run.n >= 5) lamps.push([Math.round((run.x0 + run.x1) / 2), Math.round(run.ys / run.n)]); run = null; } }
    // a preview over the game's background color
    const pv = document.createElement('canvas'); pv.width = o.width; pv.height = o.height; const pg = pv.getContext('2d'); pg.fillStyle = '#0a1d33'; pg.fillRect(0, 0, pv.width, pv.height); pg.drawImage(o, 0, 0);
    return { b64: await encode(o, q), w: o.width, h: o.height, pavementTop: pTop, pavementBottom: bot - y0, lamps, preview: pngOf(pv), rawTop: top, rawBot: bot, cropY: y0 };
  }, { b64: png('layers/waterfront_trim.png'), lo: HAZE_LOW, hi: HAZE_HIGH, fringe: FRINGE, speck: SPECK, dark: CLOUD_DARK, depth: CLOUD_DEPTH, thin: CLOUD_THIN, street: STREET, q: Q.wf });
  data.waterfront = r.b64;
  meta.waterfront = { w: r.w, h: r.h, pavementTop: r.pavementTop, pavementBottom: r.pavementBottom, lamps: r.lamps };
  previews['waterfront-on-sky.png'] = r.preview;
  log.push({ part: 'waterfront', size: [r.w, r.h], packageRows: [r.cropY, r.rawBot], pavementRows: [r.rawTop, r.rawBot], lamps: r.lamps.length, quality: Q.wf });
}

// ---- Core tower
{
  const r = await page.evaluate(async ({ b64, R, q }) => {
    const c = await load(b64); fadeHaze(c, R);
    const box = alphaBox(c, 6); const o = crop(c, box);
    // the vortex ring's centre: the brightest cyan/white blob in the upper 40%
    const d = o.getContext('2d').getImageData(0, 0, o.width, o.height).data; let sx = 0, sy = 0, n = 0;
    for (let y = 0; y < o.height * 0.4; y++) for (let x = 0; x < o.width; x++) { const i = (y * o.width + x) * 4; if (d[i + 3] > 200 && d[i] > 200 && d[i + 1] > 235 && d[i + 2] > 235) { sx += x; sy += y; n++; } }
    const pv = document.createElement('canvas'); pv.width = o.width; pv.height = o.height; const pg = pv.getContext('2d'); pg.fillStyle = '#0d2a40'; pg.fillRect(0, 0, pv.width, pv.height); pg.drawImage(o, 0, 0);
    return { b64: await encode(o, q), w: o.width, h: o.height, box, core: n ? [Math.round(sx / n), Math.round(sy / n)] : [o.width / 2, o.height * 0.2], preview: pngOf(pv) };
  }, { b64: png('layers/core_tower.png'), R: TOWER_FALLOFF, q: Q.tower });
  data.tower = r.b64; meta.tower = { w: r.w, h: r.h, core: r.core };
  previews['tower-on-sky.png'] = r.preview;
  log.push({ part: 'core_tower', size: [r.w, r.h], packageBox: r.box, core: r.core, quality: Q.tower });
}

// ---- building modules
meta.mod = {};
for (const t of TYPES) {
  const r = await page.evaluate(async ({ parts, TW, q }) => {
    const out = {}; let k = null;
    for (const [name, b64] of parts) {
      const c = await load(b64); if (k == null) k = TW / c.width;
      const h = Math.max(1, Math.round(c.height * k));
      const o = resample(c, TW, h);
      out[name] = { b64: await encode(o, q), w: TW, h, src: [c.width, c.height], box: alphaBox(o, 128) };
    }
    return out;
  }, { parts: ['roof', 'floor', 'base'].map((m) => [m, png(`modules/${t}/${m}.png`)]), TW: MODULE_W, q: Q.module });
  const id = t.slice(0, 2);
  data.mod[id] = { roof: r.roof.b64, floor: r.floor.b64, base: r.base.b64 };
  // art: the floor's solid columns (alpha > 128) -- where a sign can sit on the facade
  meta.mod[id] = { name: t.slice(3), w: MODULE_W, roof: r.roof.h, floor: r.floor.h, base: r.base.h, art: [r.floor.box[0], r.floor.box[0] + r.floor.box[2]] };
  log.push({ part: 'module ' + t, size: [MODULE_W, r.roof.h + r.floor.h + r.base.h], heights: [r.roof.h, r.floor.h, r.base.h], package: [r.roof.src, r.floor.src, r.base.src], quality: Q.module });
}

// ---- the module
const url = (b64) => 'data:image/webp;base64,' + b64;
const bytesOf = (b64) => Buffer.from(b64, 'base64');
const lines = [
  '// GG-CITY-RASTER-01: the Core City Centrum\'s painted bitmaps (background, waterfront, Core tower, 10 building types x',
  '// roof / floor / base), WebP as data: URLs (release graph = JS/CSS only). Built by tools/build-city-raster.mjs from',
  '// GLITCH_GULP_Core_City_Asset_Pack_v1 (generated in ChatGPT); drawn by drawCityRasterScene() in game.js.',
  'export const CITY_RASTER_META = ' + JSON.stringify(meta) + ';',
  'export const CITY_RASTER_DATA = {',
  `  bg: '${url(data.bg)}',`,
  `  waterfront: '${url(data.waterfront)}',`,
  `  tower: '${url(data.tower)}',`,
  '  mod: {',
  ...TYPES.map((t, i) => { const id = t.slice(0, 2), m = data.mod[id]; return `    '${id}': { roof: '${url(m.roof)}', floor: '${url(m.floor)}', base: '${url(m.base)}' }${i < TYPES.length - 1 ? ',' : ''}`; }),
  '  }',
  '};',
  ''
];
const file = path.join(ROOT, 'city-raster.js');
fs.writeFileSync(file, lines.join('\n'));
const parts = [['bg', data.bg], ['waterfront', data.waterfront], ['tower', data.tower], ...TYPES.flatMap((t) => ['roof', 'floor', 'base'].map((m) => [t + '/' + m, data.mod[t.slice(0, 2)][m]]))];
const sums = parts.map(([n, b]) => ({ n, bytes: bytesOf(b).length, sha256: crypto.createHash('sha256').update(bytesOf(b)).digest('hex') }));
for (const [n, b] of Object.entries(previews)) fs.writeFileSync(path.join(OUT, n), Buffer.from(b, 'base64'));
if (CHECK) {
  const got = await page.evaluate(async (list) => { const out = []; for (const [n, b] of list) { const img = new Image(); img.src = 'data:image/webp;base64,' + b; await img.decode(); out.push([n, img.naturalWidth, img.naturalHeight]); } return out; }, parts);
  const want = { bg: [meta.bg.w, meta.bg.h], waterfront: [meta.waterfront.w, meta.waterfront.h], tower: [meta.tower.w, meta.tower.h] };
  for (const t of TYPES) for (const m of ['roof', 'floor', 'base']) want[t + '/' + m] = [MODULE_W, meta.mod[t.slice(0, 2)][m]];
  const bad = got.filter(([n, w, h]) => want[n][0] !== w || want[n][1] !== h);
  console.log(bad.length ? 'CHECK FAIL ' + JSON.stringify(bad) : `CHECK PASS: ${got.length} bitmaps decode at their logged sizes`);
  if (bad.length) process.exitCode = 1;
}
await browser.close();
fs.writeFileSync(path.join(OUT, 'export-log.json'), JSON.stringify({ log, meta, files: sums, moduleBytes: fs.statSync(file).size }, null, 2));
for (const e of log) console.log(e.part.padEnd(26), JSON.stringify(e.size), e.lamps != null ? 'lamps ' + e.lamps : '', e.core ? 'core ' + e.core : '');
console.log('city-raster.js', fs.statSync(file).size, 'bytes; images', sums.reduce((a, s) => a + s.bytes, 0), 'bytes');
