// GG-FX-RASTER-01: builds fx-raster.js (the bitmaps of the Smuga trails, the Efekt particles and the Finisz decorations, WebP as
// data: URLs) from five RGBA sheets (1536 x 1024) generated in ChatGPT (2026-12-03) from the owner's prompt:
//   arkusz-1-smugi.png        four trail bands, the right end at the vortex; used: 2 Zawirowanie, 3 Pryzmat, 4 Zorza
//   arkusz-1c-zar.png         the top band only: Żar
//   arkusz-2-czastki.png      3 x 2 cells of 512: Klasyczny, Piksel, Płatek / Szczelina, Pryzmat, Impuls
//   arkusz-3-iskry-ozdoby.png 3 x 2 cells: three sparks / Szczyt (left side; the right one is its mirror), Burza, the cyan crystal
//   arkusz-4-finisz.png       Fala, the prism bar (four segments), the gold crystal
//   platek.png                optional: a better petal. One picture with a transparent background, pointing right or left, any
//                             size; when it is among the sheets it replaces the petal of arkusz-2 -- put the file in, run this again.
// Dev-only (needs the Playwright install the qa/ suites use); not shipped.
//   node tools/build-fx-raster.mjs --sheets=<dirs with the PNGs, comma separated> [--out=<dir for the work files>] [--check]
// What it does (nothing is repainted: every step is a measure, a resample, an alpha clean-up, a crop or a color move):
//  - alpha: below A_OFF nothing is kept (the sheets hide colors and a faint haze there), A_OFF..A_FULL is ramped back in, so the
//    glows keep a soft end; the stored alpha has steps of A_STEP; every picture fades out to nothing at its own border;
//  - color: in OKLab, the lightness (so also the white cores) stays, the hue moves to the palette's (`to`: one color, or the nearest of
//    several) and the chroma is scaled to it;
//  - a trail band (kind 'band'; `solid`: the power its alpha is raised to): cut from x0 to its right end, its axis on the middle of the picture, `half` = half its height in the sheet;
//  - a shape (kind 'shape'): centred on the box of its solid pixels; META.core = how much of the picture that box takes (x, y), so the
//    game sizes the shape, not its glow;
//  - the wave: the whole strip; the prism bar: its four straight segments, the slanted joints left out (bar0..3 = PRISM_COLORS).
// --check re-decodes every data: URL of the module and compares its size with the meta.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { chromium } from '../qa/lib.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const arg = (n, d) => { const a = process.argv.find((x) => x.startsWith('--' + n + '=')); return a ? a.slice(n.length + 3) : d; };
if (!arg('sheets', '')) { console.error('usage: node tools/build-fx-raster.mjs --sheets=DIR [--out=DIR] [--check]'); process.exit(2); }
const SHEETS = arg('sheets', '').split(',').map(d => path.resolve(d)), OUT = path.resolve(arg('out', path.join(ROOT, 'qa', 'out', 'fx-raster')));
const CHECK = process.argv.includes('--check');
const SHA = {
  'arkusz-1-smugi.png': '0ed77f4ed1bdeaad6900dc8094eac6e6ca2036660af0b41da34edd833ec16942',
  'arkusz-1c-zar.png': 'a5b4568a68ffac9a829b2470c87cd49aafaac2caf6b0202f41ff1b94d4f51f46',
  'arkusz-2-czastki.png': 'bc7b20fcc7ce0e32ad93035e9560e1ddf1f2722dad8ae236dfd33f3384f4463c',
  'arkusz-3-iskry-ozdoby.png': 'af4c4ac193e2d1e272dc4a9cf5c3076b4c2403db8e940e6502a8b78ec7332e0c',
  'arkusz-4-finisz.png': '04f3357216d2b5060945524a6227b1e2dec9e0369cc53781122972c5173e846e'
};
const C = { cyan: '#50F0FA', pink: '#FF54AD', gold: '#EFCB63', violet: '#9875FF', green: '#46D99A', mint: '#7CFFCB' };
const cell = (i, j) => [i * 512, j * 512, 512, 512];
// kind, sheet, box [x, y, w, h] in the sheet (solid: the shape's box given by hand, its tail is thin), the stored size [w, h] (px), WebP quality, the palette colors.
const PICS = {
  trailEmber: { kind: 'band', sheet: 'arkusz-1c-zar.png', axis: 178, half: 116, x0: 300, x1: 1500, size: [576, 112], solid: 0.5, q: 0.86, to: [C.pink] },
  trailVortex: { kind: 'band', sheet: 'arkusz-1-smugi.png', axis: 405, half: 84, x0: 300, x1: 1500, size: [576, 112], solid: 0.5, q: 0.86, to: [C.violet] },
  trailPrism: { kind: 'band', sheet: 'arkusz-1-smugi.png', axis: 632, half: 90, x0: 300, x1: 1500, size: [576, 112], solid: 0.5, q: 0.86, to: [C.cyan, C.pink, C.gold] },
  trailGlow: { kind: 'band', sheet: 'arkusz-1-smugi.png', axis: 872, half: 124, x0: 300, x1: 1500, size: [576, 112], solid: 0.5, q: 0.82, to: [C.mint] },
  classic: { kind: 'shape', sheet: 'arkusz-2-czastki.png', box: cell(0, 0), solid: [96, 196, 452, 316], size: [128, 56], q: 0.9, gray: true },
  pixel: { kind: 'shape', sheet: 'arkusz-2-czastki.png', box: cell(1, 0), size: [128, 128], q: 0.88, to: [C.gold] },
  petal: { kind: 'shape', sheet: 'arkusz-2-czastki.png', box: cell(2, 0), size: [128, 96], q: 0.88, to: [C.pink], own: 'platek.png' },
  rift: { kind: 'shape', sheet: 'arkusz-2-czastki.png', box: cell(0, 1), size: [128, 64], q: 0.88, to: [C.violet] },
  prism: { kind: 'shape', sheet: 'arkusz-2-czastki.png', box: cell(1, 1), size: [128, 128], q: 0.88, to: [C.cyan, C.pink, C.gold, C.violet] },
  pulse: { kind: 'shape', sheet: 'arkusz-2-czastki.png', box: cell(2, 1), size: [112, 112], q: 0.88, to: [C.green] },
  spark0: { kind: 'shape', sheet: 'arkusz-3-iskry-ozdoby.png', box: cell(0, 0), size: [96, 112], q: 0.88, to: [C.cyan] },
  spark1: { kind: 'shape', sheet: 'arkusz-3-iskry-ozdoby.png', box: cell(1, 0), size: [112, 112], q: 0.88, to: [C.cyan] },
  spark2: { kind: 'shape', sheet: 'arkusz-3-iskry-ozdoby.png', box: cell(2, 0), size: [112, 56], q: 0.88, to: [C.cyan] },
  peak: { kind: 'shape', sheet: 'arkusz-3-iskry-ozdoby.png', box: cell(0, 1), size: [160, 116], q: 0.9, to: [C.gold] },
  storm: { kind: 'shape', sheet: 'arkusz-3-iskry-ozdoby.png', box: cell(1, 1), size: [144, 160], q: 0.9, to: [C.green] },
  crystalCyan: { kind: 'shape', sheet: 'arkusz-3-iskry-ozdoby.png', box: cell(2, 1), size: [128, 116], q: 0.9, to: [C.cyan] },
  crystalGold: { kind: 'shape', sheet: 'arkusz-4-finisz.png', box: [512, 520, 512, 440], size: [128, 116], q: 0.9, to: [C.gold] },
  wave: { kind: 'band', sheet: 'arkusz-4-finisz.png', axis: 234, half: 72, x0: 30, x1: 1512, size: [576, 56], q: 0.88, to: [C.cyan] },
  ...Object.fromEntries([[1134, 1444, C.cyan], [92, 402, C.pink], [456, 734, C.gold], [786, 1080, C.violet]].map(([x0, x1, c], i) => ['bar' + i, { kind: 'bar', sheet: 'arkusz-4-finisz.png', x0, x1, axis: 454, half: 34, size: [128, 28], q: 0.9, to: [c] }]))
};

const find = (f) => SHEETS.map(d => path.join(d, f)).find(p => fs.existsSync(p));
fs.mkdirSync(OUT, { recursive: true });
const browser = await chromium.launch();
const page = await browser.newPage();
await page.evaluate(() => {
  const A_OFF = 16, A_FULL = 64, A_STEP = 4, S = {};
  window.loadSheet = async (name, b64) => {
    const im = new Image(); im.src = 'data:image/png;base64,' + b64; await im.decode();
    const c = document.createElement('canvas'); c.width = im.naturalWidth; c.height = im.naturalHeight;
    const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(im, 0, 0);
    const d = g.getImageData(0, 0, c.width, c.height).data, n = c.width * c.height, p = new Float32Array(n * 4);
    for (let i = 0; i < n; i++) {
      let a = d[i * 4 + 3];
      a = a < A_OFF ? 0 : a < A_FULL ? A_FULL * (a - A_OFF) / (A_FULL - A_OFF) : a >= 253 ? 255 : a;
      a /= 255;
      for (let k = 0; k < 3; k++) p[i * 4 + k] = d[i * 4 + k] / 255 * a;   // premultiplied: a hidden color under alpha 0 is gone
      p[i * 4 + 3] = a;
    }
    S[name] = { W: c.width, H: c.height, p };
    return [c.width, c.height];
  };
  const lin = (v) => v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4), gam = (v) => v <= 0.0031308 ? v * 12.92 : 1.055 * Math.pow(v, 1 / 2.4) - 0.055;
  const toLab = (r, g, b) => {
    r = lin(r); g = lin(g); b = lin(b);
    const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b), m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b), s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
    return [0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s, 1.9779984951 * l - 2.4285922050 * m + 0.4505937099 * s, 0.0259040371 * l + 0.7827717662 * m - 0.8086757660 * s];
  };
  const toRgb = (L, a, b) => {
    const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3, m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3, s = (L - 0.0894841775 * a - 1.2914855480 * b) ** 3;
    return [4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s, -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s, -0.0041960863 * l - 0.7034186147 * m + 1.7076147010 * s].map(gam);
  };
  const hex = (h) => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255);
  const TAU = Math.PI * 2, wrap = (d) => ((d + Math.PI) % TAU + TAU) % TAU - Math.PI;
  const smooth = (a, b, v) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
  /** A w x h picture (straight alpha floats) of a sheet's box, resampled premultiplied with N x N samples per pixel. */
  const resample = (s, bx, w, h) => {
    const out = new Float32Array(w * h * 4), [x0, y0, bw, bh] = bx, kx = bw / w, ky = bh / h, nx = Math.max(2, Math.ceil(kx * 1.5)), ny = Math.max(2, Math.ceil(ky * 1.5));
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const t = [0, 0, 0, 0];
      for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
        const px = x0 + (x + (i + 0.5) / nx) * kx - 0.5, py = y0 + (y + (j + 0.5) / ny) * ky - 0.5, ix = Math.floor(px), iy = Math.floor(py), fx = px - ix, fy = py - iy;
        for (let b = 0; b < 2; b++) for (let a = 0; a < 2; a++) {
          const xx = ix + a, yy = iy + b; if (xx < 0 || yy < 0 || xx >= s.W || yy >= s.H || xx < x0 - 1 || xx > x0 + bw || yy < y0 - 1 || yy > y0 + bh) continue;
          const k = (yy * s.W + xx) * 4, f = (a ? fx : 1 - fx) * (b ? fy : 1 - fy);
          for (let c = 0; c < 4; c++) t[c] += s.p[k + c] * f;
        }
      }
      const k = (y * w + x) * 4, m = nx * ny;
      if (t[3] > 1e-4) { for (let c = 0; c < 3; c++) out[k + c] = Math.min(1, t[c] / t[3]); out[k + 3] = t[3] / m; }
    }
    return out;
  };
  /** Moves the colors to the palette: lightness kept, hue to the (nearest) target, chroma scaled so that its strong end is the target's. */
  const recolor = (p, to, gray) => {
    const T = (to || []).map(h => { const [L, a, b] = toLab(...hex(h)); return { h: Math.atan2(b, a), c: Math.hypot(a, b), L, list: [] }; });
    const lab = []; let solid = [];
    for (let i = 0; i < p.length; i += 4) {
      if (p[i + 3] < 0.004) { lab.push(null); continue; }
      const q = toLab(p[i], p[i + 1], p[i + 2]), c = Math.hypot(q[1], q[2]), h = Math.atan2(q[2], q[1]);
      let t = null; if (T.length) t = T.reduce((m, x) => Math.abs(wrap(x.h - h)) < Math.abs(wrap(m.h - h)) ? x : m);
      if (t && p[i + 3] > 0.4 && c > 0.03) t.list.push(c);
      lab.push([q[0], c, h, t]);
      if (p[i + 3] > 0.4) solid.push(q[0]);
    }
    for (const t of T) { t.list.sort((a, b) => a - b); const c90 = t.list[Math.floor(t.list.length * 0.9)] || t.c; t.k = Math.min(1.3, Math.max(0.55, t.c / c90)); }
    for (let n = 0; n < lab.length; n++) {
      const v = lab[n]; if (!v) continue; const i = n * 4;
      let L = v[0], c = v[1], h = v[2];
      if (gray) c = 0;
      else { const t = v[3], d = wrap(h - t.h); h = t.h + d * (T.length > 1 ? 0.2 : 0.15); c *= t.k; }
      let rgb = null;
      for (let it = 0; it < 12; it++) { rgb = toRgb(L, c * Math.cos(h), c * Math.sin(h)); if (rgb.every(x => x >= -0.002 && x <= 1.002)) break; c *= 0.92; }
      for (let k = 0; k < 3; k++) p[i + k] = Math.min(1, Math.max(0, rgb[k]));
    }
    return T.map(t => +t.k.toFixed(2));
  };
  const finish = (p, w, h, edge) => {
    const c = document.createElement('canvas'); c.width = w; c.height = h;
    const g = c.getContext('2d'), id = g.createImageData(w, h);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const k = (y * w + x) * 4; let a = p[k + 3];
      a *= smooth(0, edge[0], Math.min(x + 0.5, w - x - 0.5)) * smooth(0, edge[1], Math.min(y + 0.5, h - y - 0.5));
      a = Math.round(a * 255); a = a >= 254 ? 255 : Math.round(a / A_STEP) * A_STEP;
      if (a <= 0) continue;
      for (let n = 0; n < 3; n++) id.data[k + n] = Math.round(p[k + n] * 255);
      id.data[k + 3] = a;
    }
    g.putImageData(id, 0, 0);
    return c;
  };
  const encode = async (c, q) => {
    const blob = await new Promise((res) => c.toBlob(res, 'image/webp', q));
    const buf = new Uint8Array(await blob.arrayBuffer()); let s = '';
    for (let i = 0; i < buf.length; i += 0x8000) s += String.fromCharCode.apply(null, buf.subarray(i, i + 0x8000));
    return btoa(s);
  };
  /** The box of the solid pixels (alpha > 0.55) inside a box of the sheet. */
  const solidBox = (s, [bx, by, bw, bh]) => {
    let x0 = 1e9, y0 = 1e9, x1 = -1, y1 = -1;
    for (let y = by; y < Math.min(s.H, by + bh); y++) for (let x = bx; x < Math.min(s.W, bx + bw); x++) if (s.p[(y * s.W + x) * 4 + 3] > 0.55) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
    return [x0, y0, x1 + 1, y1 + 1];
  };
  window.buildPic = async (o, ownName) => {
    const s = S[ownName || o.sheet], [w, h] = o.size, log = {}; let p, core = null;
    if (o.kind === 'band') {
      p = resample(s, [o.x0, o.axis - o.half, o.x1 - o.x0, o.half * 2], w, h);
      let top = 1e9, bot = -1; for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (p[(y * w + x) * 4 + 3] > 0.1) { top = Math.min(top, y); bot = Math.max(bot, y); }
      log.rows = [top, bot];
    } else if (o.kind === 'bar') {
      p = resample(s, [o.x0, o.axis - o.half, o.x1 - o.x0, o.half * 2], w, h);
    } else {
      const bx = ownName ? [0, 0, s.W, s.H] : o.box, [x0, y0, x1, y1] = !ownName && o.solid || solidBox(s, bx), cx = (x0 + x1) / 2, cy = (y0 + y1) / 2;
      // the picture holds the solid box plus a margin for the glow, at the stored aspect
      const m = 1.22, half = Math.max((x1 - x0) / 2 * m, (y1 - y0) / 2 * m * w / h), hh = half * h / w;
      p = resample(s, [cx - half, cy - hh, half * 2, hh * 2], w, h);
      core = [+((x1 - x0) / 2 / half).toFixed(3), +((y1 - y0) / 2 / hh).toFixed(3)];
      log.box = [x0, y0, x1, y1];
    }
    if (o.kind === 'band' && o.solid) for (let i = 3; i < p.length; i += 4) p[i] = Math.pow(p[i], o.solid);   // a trail is drawn half opaque: its see-through body gets denser first
    log.chroma = recolor(p, o.to, o.gray);
    const c = finish(p, w, h, o.kind === 'band' ? [4, 3] : o.kind === 'bar' ? [0.5, 3] : [4, 4]);
    // how much of the height (about the middle) is not empty: of the picture, or of each tenth of a strip -- a frame stamps no empty rows
    const a = c.getContext('2d').getImageData(0, 0, w, h).data, parts = o.kind === 'band' ? 10 : 1, tall = [];
    for (let i = 0; i < parts; i++) {
      let reach = 0;
      for (let y = 0; y < h; y++) for (let x = Math.floor(i * w / parts); x < (i + 1) * w / parts; x++) if (a[(y * w + x) * 4 + 3] > 1) reach = Math.max(reach, Math.abs(y + 0.5 - h / 2) + 0.5);
      tall.push(+Math.min(1, (reach + 1.5) * 2 / h).toFixed(2));
    }
    return { b64: await encode(c, o.q), w, h, core, tall: parts > 1 ? tall : tall[0], log, png: c.toDataURL('image/png').split(',')[1] };
  };
});
const src = {};
for (const f of Object.keys(SHA)) {
  const file = find(f); if (!file) throw new Error(`${f} not found in ${SHEETS.join(', ')}`);
  const buf = fs.readFileSync(file), sha = crypto.createHash('sha256').update(buf).digest('hex');
  if (sha !== SHA[f]) throw new Error(`${f}: SHA-256 ${sha}, expected ${SHA[f]}`);
  src[f] = sha;
  await page.evaluate(([n, b64]) => loadSheet(n, b64), [f, buf.toString('base64')]);
}
for (const o of Object.values(PICS)) if (o.own && find(o.own)) {
  const buf = fs.readFileSync(find(o.own)); src[o.own] = crypto.createHash('sha256').update(buf).digest('hex');
  await page.evaluate(([n, b64]) => loadSheet(n, b64), [o.own, buf.toString('base64')]);
}
const data = {}, meta = {}, log = [];
for (const [name, o] of Object.entries(PICS)) {
  const r = await page.evaluate(([o, own]) => buildPic(o, own), [o, o.own && src[o.own] ? o.own : null]);
  data[name] = r.b64; meta[name] = r.core ? { w: r.w, h: r.h, core: r.core, tall: r.tall } : { w: r.w, h: r.h, tall: r.tall };
  fs.writeFileSync(path.join(OUT, name + '.png'), Buffer.from(r.png, 'base64'));
  const bytes = Buffer.from(r.b64, 'base64');
  log.push({ name, bytes: bytes.length, sha256: crypto.createHash('sha256').update(bytes).digest('hex'), ...r.log });
  console.log(name.padEnd(14), `${r.w} x ${r.h}`, bytes.length + ' B', JSON.stringify({ core: r.core, ...r.log }));
}
const file = path.join(ROOT, 'fx-raster.js');
fs.writeFileSync(file, [
  '// GG-FX-RASTER-01: the bitmaps of the Smuga trails, the Efekt particles and the Finisz decorations, WebP as data: URLs (release graph =',
  '// JS/CSS only). Built by tools/build-fx-raster.mjs from five sheets generated in ChatGPT (2026-12-03) from the owner\'s prompt; drawn by',
  '// FX_RASTER in game.js. META: the picture\'s size in px; core = the part of it the solid shape takes (x, y), the rest is its glow;',
  '// tall = how much of its height is not empty (a strip: of each tenth of its length).',
  'export const FX_RASTER_META = ' + JSON.stringify(meta) + ';',
  'export const FX_RASTER_DATA = {',
  Object.entries(data).map(([n, b]) => `  ${n}: 'data:image/webp;base64,${b}'`).join(',\n'),
  '};',
  ''
].join('\n'));
if (CHECK) {
  const got = await page.evaluate(async (list) => { const out = []; for (const [n, b] of list) { const im = new Image(); im.src = 'data:image/webp;base64,' + b; await im.decode(); out.push([n, im.naturalWidth, im.naturalHeight]); } return out; }, Object.entries(data));
  const bad = got.filter(([n, w, h]) => w !== meta[n].w || h !== meta[n].h);
  console.log(bad.length ? 'CHECK FAIL ' + JSON.stringify(bad) : `CHECK PASS: ${got.length} bitmaps decode at their meta sizes`);
  if (bad.length) process.exitCode = 1;
}
await browser.close();
fs.writeFileSync(path.join(OUT, 'export-log.json'), JSON.stringify({ sources: src, meta, log, moduleBytes: fs.statSync(file).size }, null, 2));
console.log('fx-raster.js', fs.statSync(file).size, 'bytes');
