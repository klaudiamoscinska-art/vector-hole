// GG-OBJ-CONTRAST-01 (round 5): builds objects-contrast-2.js / objects-contrast-3.js -- the outlined copies of the 21 Arena object
// bitmaps, made once here instead of in the player's browser (the owner, 2026-12-07: decision A). Dev-only (needs the Playwright install
// the qa/ suites use); not shipped. Its input is the shipped objects-raster-2.js / -3.js (no ChatGPT package), so it is its own tool and
// not a mode of tools/build-object-raster.mjs (that one always reads the package: --pack is required there).
//   node tools/build-object-contrast.mjs [--check] [--quality=lossless|0.92|...] [--lossy=0.85] [--out=DIR [--only=fragment,kapsula]]
// For every kind and set (2 px, 3 px) two copies: `eat` (dark contour + the light rim in the class color: the object can be eaten now) and
// `big` (the dark contour only: too big yet). The algorithm is the one the game ran in round 4 (objectContrastWork(), game.js @ 9447da9),
// whole: the silhouette (alpha >= 110), its exact distance field, the bands drawn from it, the bitmap over them pixel for pixel, the copy
// cropped to the art's box + the bands; the contour counts in the size -- an `eat` copy is drawn k smaller so that it keeps the art's
// perceived size P, a `big` one so that it keeps the art's longer side L (the owner, 2026-12-05). k, the corner (x, y, bitmap px) and the
// bitmap's half size (world units) are written next to each picture. The widths (`mocno`, the owner 2026-12-04) live here (EDGE);
// the night ink and the class colors are read from game.js (OBJECT_CONTRAST_INK, TIERS), so the copies follow them.
// Encoding, as the bitmaps themselves (tools/build-object-raster.mjs): the two T1 kinds (LOSSLESS) WebP lossless (Chromium quality 1.0,
// VP8L) -- at 27-50 px a lossy WebP moved 11-13 % of their band pixels by > 8 / 255 --, every other kind lossy WebP quality 0.85 (round 6;
// 0.92 in round 5): measured against the lossless copy, 6.2-9.4 % of its band pixels move by > 8 / 255 and 0.55-0.93 % by > 16 (0.92:
// 3.9-5.9 % / < 0.5 %), no visible smear of the contour, for 2.1 MB of copies instead of 2.5 MB (0.92) / 6.8 MB (docs/CHANGELOG.md). --quality=X encodes every copy at X (lossless = 1), to compare;
// --out=DIR also writes each copy as a .webp and build-log.json (sizes, k, how far each encoded copy is from its canvas).
// --check rebuilds in memory and compares with the files on disk byte for byte (exit 1 on any difference); a second build writes
// the same bytes (same Chromium).
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { chromium } from '../qa/lib.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const arg = (n, d) => { const a = process.argv.find((x) => x.startsWith('--' + n + '=')); return a ? a.slice(n.length + 3) : d; };
const CHECK = process.argv.includes('--check');
const QUALITY = arg('quality', '');
const Q = QUALITY === 'lossless' ? 1 : QUALITY ? Number(QUALITY) : null;   // null = the default per kind (LOSSLESS / LOSSY)
const LOSSLESS = new Set(['fragment', 'kapsula']), LOSSY = Number(arg('lossy', '0.85'));   // --lossy=X: T2-T6 at X, T1 still lossless (to compare)
const qualityOf = (kind) => Q || (LOSSLESS.has(kind) ? 1 : LOSSY);
if ((Q !== null && !(Q > 0 && Q <= 1)) || !(LOSSY > 0 && LOSSY <= 1)) { console.error('usage: node tools/build-object-contrast.mjs [--check] [--quality=lossless|0..1] [--out=DIR] [--only=KINDS]'); process.exit(2); }
const OUT = arg('out', '') ? path.resolve(arg('out', '')) : null;   // work files (one .webp per copy + build-log.json), optional
const ONLY = arg('only', '') ? new Set(arg('only', '').split(',')) : null;
if (ONLY && !OUT) { console.error('--only writes no module (they are rebuilt whole): use it with --out=DIR to look at single kinds'); process.exit(2); }

// The `mocno` set (round 1-4: OBJECT_CONTRAST in game.js), the outline part. Widths in "units" of 0.55 + 0.012 r world units;
// the 2 px set keeps at least minDark2 / minLight2 bitmap px. KMIN: the smallest scale of a copy (its bands made up to 1 / KMIN wider).
const EDGE = { edgeDark: 2.1, edgeDarkAlpha: 0.95, edgeLight: 1.35, edgeLightAlpha: 1, lightMix: 0.62, bigLight: 0, minDark2: 4, minLight2: 3, kmin: 0.7 };

const GAME = fs.readFileSync(path.join(ROOT, 'game.js'), 'utf8');
const inkM = GAME.match(/^const OBJECT_CONTRAST_INK = \[(\d+), (\d+), (\d+)\]/m);
if (!inkM) throw new Error('game.js: OBJECT_CONTRAST_INK not found');
const INK = inkM.slice(1, 4).map(Number);
const tiersM = GAME.match(/^const TIERS = \{([\s\S]*?)^\};/m);
if (!tiersM) throw new Error('game.js: TIERS not found');
const KIND = {};   // kind -> { color, r }: the class color (the light rim's hue) and the real radius the bitmap was cut for
for (const m of tiersM[1].matchAll(/color: '(#[0-9A-Fa-f]{6})', minR: (\d+), maxR: (\d+),[^\n]*subtypes: \[([^\]]*)\]/g)) {
  if (m[2] !== m[3]) continue;
  for (const k of m[4].split(',').map((s) => s.trim().replace(/'/g, '')).filter(Boolean)) KIND[k] = { color: m[1], r: Number(m[2]) };
}

const SRC = {};
for (const q of [2, 3]) SRC[q] = (await import(pathToFileURL(path.join(ROOT, `objects-raster-${q}.js`)).href))[`OBJECT_RASTER_${q}PX`];
const KINDS = Object.keys(SRC[2]);
if (KINDS.length !== 21 || KINDS.some((k) => !KIND[k] || !SRC[3][k])) throw new Error('expected the 21 kinds in both sets and in TIERS');
const halfOf = (r) => Math.ceil(r * 1.5 + 6);   // the bitmap's half size in world units (OBJECT_RASTER_META in game.js)

/** In the page: the two copies of one bitmap, exactly as objectContrastWork() made them in the game (round 4), run to the end in one go. */
const PAGE_LIB = String.raw`
function edges(al, st, of, cw, ch, T = 140) {
  const cut = (i, j) => { const u = al[i * st + of], w = j < 0 ? 0 : al[j * st + of]; return (u - T) / (u - w); };
  let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
  for (let y = 0; y < ch; y++) {
    const r = y * cw; let a = -1, b = -1;
    for (let x = 0; x < cw; x++) if (al[(r + x) * st + of] > T) { if (a < 0) a = x; b = x; }
    if (a < 0) continue;
    x0 = Math.min(x0, a + 0.5 - cut(r + a, a > 0 ? r + a - 1 : -1)); x1 = Math.max(x1, b + 0.5 + cut(r + b, b < cw - 1 ? r + b + 1 : -1));
    if (y0 === Infinity) y0 = y;
    y1 = y;
  }
  if (x1 < x0) return null;
  let t = Infinity, u = -Infinity;
  for (let x = 0; x < cw; x++) {
    const i = y0 * cw + x, j = y1 * cw + x;
    if (al[i * st + of] > T) t = Math.min(t, y0 + 0.5 - cut(i, y0 > 0 ? i - cw : -1));
    if (al[j * st + of] > T) u = Math.max(u, y1 + 0.5 + cut(j, y1 < ch - 1 ? j + cw : -1));
  }
  return [x0, x1, t, u];
}
function edt1(f, n, d, v, z) {
  let k = 0;
  v[0] = 0; z[0] = -1e20; z[1] = 1e20;
  for (let q = 1; q < n; q++) {
    let r = v[k], s = ((f[q] + q * q) - (f[r] + r * r)) / (2 * q - 2 * r);
    while (s <= z[k]) { k--; r = v[k]; s = ((f[q] + q * q) - (f[r] + r * r)) / (2 * q - 2 * r); }
    k++; v[k] = q; z[k] = s; z[k + 1] = 1e20;
  }
  k = 0;
  for (let q = 0; q < n; q++) { while (z[k + 1] < q) k++; const r = v[k]; d[q] = (q - r) * (q - r) + f[r]; }
}
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const hexToRgb = (hex) => { const n = parseInt(hex.replace('#', ''), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; };
function contrastCopies(pic, r, half, color, C, INK) {
  const W = pic.naturalWidth, H = pic.naturalHeight, q = W / (2 * half);
  const unit = (0.55 + 0.012 * r) * q, small = q < 2.5;
  const D = Math.max(C.edgeDark * unit, small ? C.minDark2 : 0), L = Math.max(C.edgeLight * unit, small ? C.minLight2 : 0), R = Math.ceil((D + L) / C.kmin + 1.5);
  const src = document.createElement('canvas'); src.width = W; src.height = H;
  const sc = src.getContext('2d', { willReadFrequently: true });
  sc.drawImage(pic, 0, 0);
  const a = new Uint8Array(W * H);
  const TH = 110;
  let x0 = W, y0 = H, x1 = -1, y1 = -1;
  const px = sc.getImageData(0, 0, W, H).data;
  for (let y = 0; y < H; y++) for (let x = 0, i = y * W * 4 + 3, j = y * W; x < W; x++, i += 4, j++) {
    const al = a[j] = px[i];
    if (al > 0) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
  }
  src.width = src.height = 0;
  if (x1 < 0) throw new Error('empty bitmap');
  x0 = Math.max(0, x0 - R); y0 = Math.max(0, y0 - R); x1 = Math.min(W - 1, x1 + R); y1 = Math.min(H - 1, y1 + R);
  const cw = x1 - x0 + 1, ch = y1 - y0 + 1, n = cw * ch, F = 1e12;
  const g = new Float32Array(n), m = Math.max(cw, ch), f = new Float64Array(m), d = new Float64Array(m), v = new Int32Array(m), z = new Float64Array(m + 1);
  const ca = new Uint8Array(n);
  for (let y = 0; y < ch; y++) for (let x = 0; x < cw; x++) { const al = ca[y * cw + x] = a[(y + y0) * W + x + x0]; g[y * cw + x] = al >= TH ? 0 : F; }
  const art = edges(ca, 1, 0, cw, ch);
  const soft = edges(ca, 1, 0, cw, ch, 60);
  let artA = 0; for (let i = 0; i < n; i++) if (ca[i] > 170) artA++;
  for (let x = 0; x < cw; x++) { for (let y = 0; y < ch; y++) f[y] = g[y * cw + x]; edt1(f, ch, d, v, z); for (let y = 0; y < ch; y++) g[y * cw + x] = d[y]; }
  for (let y = 0; y < ch; y++) { const o = y * cw; for (let x = 0; x < cw; x++) f[x] = g[o + x]; edt1(f, cw, d, v, z); for (let x = 0; x < cw; x++) g[o + x] = d[x]; }
  const lc = hexToRgb(color).map(c => c + (255 - c) * C.lightMix), [ir, ig, ib] = INK;
  const out = {};
  const Pof = (side, area) => Math.sqrt(side / 2 * Math.sqrt(area / Math.PI));
  const artL = art ? Math.max(art[1] - art[0], art[3] - art[2]) : 0, artP = art && artA ? Pof(artL, artA) : 0;
  const softL = soft ? Math.min(artL * 1.03, Math.max(soft[1] - soft[0], soft[3] - soft[2], artL)) : artL;
  for (const mode of ['eat', 'big']) {
    const aD = C.edgeDarkAlpha, aL = C.edgeLightAlpha * (mode === 'eat' ? 1 : C.bigLight);
    const byL = mode === 'big';
    const w0 = D + (aL > 0 ? L : 0), kAt = (f) => {
      const ra = (w0 * f + 0.33) * (w0 * f + 0.33), rb = (w0 * f + 0.45) * (w0 * f + 0.45);
      let cnt = 0, bx0 = cw, bx1 = -1, by0 = ch, by1 = -1;
      for (let y = 0, i = 0; y < ch; y++) for (let x = 0; x < cw; x++, i++) {
        const sq = g[i];
        if (sq <= ra) cnt++;
        if (sq <= rb) { if (x < bx0) bx0 = x; if (x > bx1) bx1 = x; if (y < by0) by0 = y; if (y > by1) by1 = y; }
      }
      const side = Math.max(bx1 - bx0 + 1, by1 - by0 + 1);
      return Math.min(1, byL ? softL / side : artP / Pof(side, cnt));
    };
    let f = 1;
    if (artP) {
      let k = kAt(1), short = false;
      if (k >= C.kmin) {
        for (let it = 0; it < 3; it++) { const k2 = kAt(1 / k); if (k2 < C.kmin) { short = true; break; } f = 1 / k; k = k2; }
        if (short) {
          let lo = f, hi = 1 / C.kmin;
          for (let it = 0; it < 2; it++) { const mid = (lo + hi) / 2; if (kAt(mid) >= C.kmin) lo = mid; else hi = mid; }
          f = lo;
        }
      }
    }
    const Dm = D * f, Lm = L * f, reach = Dm + (aL > 0 ? Lm : 0) + 0.5, reach2 = (reach + 0.5) * (reach + 0.5);
    const cv = document.createElement('canvas'); cv.width = cw; cv.height = ch;
    const c = cv.getContext('2d', { willReadFrequently: true }), id = c.createImageData(cw, ch), o = id.data;
    for (let i = 0; i < n; i++) {
      const sq = g[i];
      if (sq === 0 || sq > reach2) continue;
      const e = Math.sqrt(sq) - 0.5;
      if (e > reach) continue;
      const cd = clamp(Dm + 0.5 - e, 0, 1), cl = aL > 0 ? clamp(Dm + Lm + 0.5 - e, 0, 1) - cd : 0;
      const wd = cd * aD, wl = cl * aL, al = wd + wl;
      if (al <= 0) continue;
      const p = i * 4;
      o[p] = (ir * wd + lc[0] * wl) / al; o[p + 1] = (ig * wd + lc[1] * wl) / al; o[p + 2] = (ib * wd + lc[2] * wl) / al; o[p + 3] = Math.min(1, al) * 255;
    }
    const ob = edges(o, 4, 3, cw, ch);
    let outA = 0; for (let i = 0; i < n; i++) if (o[i * 4 + 3] > 170 || ca[i] > 170) outA++;
    c.putImageData(id, 0, 0);
    c.drawImage(pic, -x0, -y0);
    let k = 1, dx = x0, dy = y0;
    if (artP) {
      const ox0 = Math.min(art[0], ob ? ob[0] : 1e9), ox1 = Math.max(art[1], ob ? ob[1] : -1e9), oy0 = Math.min(art[2], ob ? ob[2] : 1e9), oy1 = Math.max(art[3], ob ? ob[3] : -1e9);
      const side = Math.max(ox1 - ox0, oy1 - oy0);
      k = Math.min(1, byL ? softL / side : artP / Pof(side, outA));
      dx = x0 + (art[0] + art[1]) / 2 - k * (ox0 + ox1) / 2; dy = y0 + (art[2] + art[3]) / 2 - k * (oy0 + oy1) / 2;
    }
    out[mode] = { cv, x: dx, y: dy, k, w: W, x0, y0 };
  }
  return out;
}
async function encode(cv, quality) {
  const blob = await new Promise((res) => cv.toBlob(res, 'image/webp', quality));
  const buf = new Uint8Array(await blob.arrayBuffer());
  let s = ''; for (let i = 0; i < buf.length; i += 0x8000) s += String.fromCharCode.apply(null, buf.subarray(i, i + 0x8000));
  return btoa(s);
}
/** How far the encoded copy is from the canvas it came from, as drawn (premultiplied: RGB x alpha, and alpha; 0-255): max / mean over
 *  the pixels either side covers, and over the contour bands only (covered, outside the art's own pixels). */
async function encodedDiff(cv, b64, pic, ox, oy) {
  const im = new Image(); im.src = 'data:image/webp;base64,' + b64; await im.decode();
  const w = cv.width, h = cv.height, t = document.createElement('canvas'); t.width = w; t.height = h;
  const tc = t.getContext('2d', { willReadFrequently: true }); tc.drawImage(im, 0, 0);
  const A = cv.getContext('2d').getImageData(0, 0, w, h).data, B = tc.getImageData(0, 0, w, h).data;
  const ar = document.createElement('canvas'); ar.width = w; ar.height = h;
  const arc = ar.getContext('2d', { willReadFrequently: true }); arc.drawImage(pic, -ox, -oy);
  const P = arc.getImageData(0, 0, w, h).data;
  let max = 0, sum = 0, cnt = 0, bmax = 0, bsum = 0, bcnt = 0, bpx = 0, b8 = 0, b16 = 0;
  for (let i = 0; i < A.length; i += 4) {
    if (!A[i + 3] && !B[i + 3]) continue;
    const band = P[i + 3] < 8;
    let pm = 0;
    for (let c = 0; c < 4; c++) {
      const dd = c === 3 ? Math.abs(A[i + 3] - B[i + 3]) : Math.abs(A[i + c] * A[i + 3] - B[i + c] * B[i + 3]) / 255;
      max = Math.max(max, dd); sum += dd; cnt++; pm = Math.max(pm, dd);
      if (band) { bmax = Math.max(bmax, dd); bsum += dd; bcnt++; }
    }
    if (band) { bpx++; if (pm > 8) b8++; if (pm > 16) b16++; }
  }
  return { max: +max.toFixed(1), mean: +(sum / Math.max(1, cnt)).toFixed(3), bandMax: +bmax.toFixed(1), bandMean: +(bsum / Math.max(1, bcnt)).toFixed(3), bandPx: bpx, bandOver8: b8, bandOver16: b16 };
}
window.buildKind = async ({ url, r, half, color, C, INK, quality, diff }) => {
  const pic = new Image(); pic.src = url; await pic.decode();
  const t0 = performance.now();
  const res = contrastCopies(pic, r, half, color, C, INK);
  const ms = performance.now() - t0, out = { ms };
  for (const mode of ['eat', 'big']) {
    const c = res[mode];
    const b64 = await encode(c.cv, quality);
    out[mode] = { x: c.x, y: c.y, k: c.k, w: c.w, cw: c.cv.width, ch: c.cv.height, b64, diff: diff ? await encodedDiff(c.cv, b64, pic, c.x0, c.y0) : null };
  }
  return out;
};
`;

const browser = await chromium.launch();
const page = await browser.newPage();
await page.setContent('<!doctype html><title>contrast</title>');
await page.addScriptTag({ content: PAGE_LIB });
const mod = { 2: {}, 3: {} }, log = [];
for (const q of [2, 3]) {
  for (const kind of KINDS) {
    if (ONLY && !ONLY.has(kind)) continue;
    const { r, color } = KIND[kind], half = halfOf(r);
    const res = await page.evaluate((a) => window.buildKind(a), { url: SRC[q][kind], r, half, color, C: EDGE, INK, quality: qualityOf(kind), diff: !!OUT });
    const e = { half, w: res.eat.w };
    for (const mode of ['eat', 'big']) {
      const c = res[mode], bytes = Buffer.from(c.b64, 'base64');
      if (c.w !== e.w) throw new Error('width mismatch');
      e[mode] = { x: c.x, y: c.y, k: c.k, src: 'data:image/webp;base64,' + c.b64 };
      if (OUT) { fs.mkdirSync(path.join(OUT, `webp_${q}px`), { recursive: true }); fs.writeFileSync(path.join(OUT, `webp_${q}px`, `${kind}_${mode}_${q}px.webp`), bytes); }
      log.push({ kind, q, mode, cw: c.cw, ch: c.ch, x: c.x, y: c.y, k: c.k, bytes: bytes.length, sha256: crypto.createHash('sha256').update(bytes).digest('hex'), encodedDiff: c.diff, buildMs: +res.ms.toFixed(1) });
    }
    mod[q][kind] = e;
  }
}
await browser.close();

const srcHash = (q) => crypto.createHash('sha256').update(fs.readFileSync(path.join(ROOT, `objects-raster-${q}.js`))).digest('hex');
const text = (q) => {
  const body = Object.entries(mod[q]).map(([k, e]) => `  ${k}: { half: ${e.half}, w: ${e.w},\n` +
    ['eat', 'big'].map((m) => `    ${m}: { x: ${e[m].x}, y: ${e[m].y}, k: ${e[m].k}, src: '${e[m].src}' }`).join(',\n') + ' }').join(',\n');
  return `// GG-OBJ-CONTRAST-01 (round 5): the outlined copies of the 21 Arena object bitmaps at ${q} px per world unit (objects-raster-${q}.js),\n` +
    `// WebP (${Q ? (Q === 1 ? 'all lossless' : 'all quality ' + Q) : 'T1 lossless, the rest quality ' + LOSSY}) as data: URLs: eat = dark contour + light rim (edible now), big = dark contour only (too big).\n` +
    `// Drawn instead of the bitmap: its corner at (x, y) bitmap px of the bitmap's w x w canvas (half = its half size, world units), scaled\n` +
    `// by k (the contour counts in the size: eat keeps the art's perceived size, big its longer side). Built by tools/build-object-contrast.mjs\n` +
    `// (do not edit by hand) from objects-raster-${q}.js sha256 ${srcHash(q)}; edge ${JSON.stringify(EDGE)}, ink ${JSON.stringify(INK)}.\n` +
    `export const OBJECT_CONTRAST_${q}PX = {\n${body}\n};\n`;
};
let bad = 0;
for (const q of [2, 3]) {
  const file = path.join(ROOT, `objects-contrast-${q}.js`);
  if (ONLY) continue;
  const t = text(q);
  if (CHECK) {
    const same = fs.existsSync(file) && fs.readFileSync(file, 'utf8') === t;
    console.log(`check ${path.basename(file)}: ${same ? 'same bytes' : 'DIFFERS'} (${Buffer.byteLength(t)} B built)`);
    if (!same) bad++;
  } else fs.writeFileSync(file, t);
}
if (OUT) { fs.mkdirSync(OUT, { recursive: true }); fs.writeFileSync(path.join(OUT, 'build-log.json'), JSON.stringify(log, null, 1)); }
for (const q of [2, 3]) {
  const L = log.filter((e) => e.q === q);
  console.log(`${q} px: ${L.length} copies, ${L.reduce((a, e) => a + e.bytes, 0)} B of WebP (${Q ? (Q === 1 ? 'all lossless' : 'all q ' + Q) : 'T1 lossless, rest q ' + LOSSY})`);
}
if (CHECK && bad) process.exit(1);
