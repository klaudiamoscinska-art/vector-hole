// GG-HOLE-RASTER-01: builds hole-raster.js (the painted vortices' bitmaps, WebP as data: URLs) from three RGBA sheets
// generated in ChatGPT (2026-12-02) from the owner's prompt:
//   arkusz-3.png   Horyzont (horizon): disk, heart, ring             1254 x 1254
//   arkusz-4.png   Krysztal (crystal): disk, heart, ring, crown      1254 x 1254
//   arkusz-roz.png Goracy Roz (plasma): disk, heart, ring, crown     1536 x 1536
// (top left = disk, top right = heart, bottom left = ring, bottom right = crown; the parts differ in size and are not centred).
// Dev-only (needs the Playwright install the qa/ suites use); not shipped.
//   node tools/build-hole-raster.mjs --sheets=<dir with the three PNGs> [--out=<dir for the work files>] [--check]
// What it does (nothing is repainted: every step is a measure, a resample, an alpha clean-up, a crop or a tone curve):
//  - alpha: the sheets' alpha 1-15 noise goes (A_OFF), alpha 16-63 is ramped back in so the glows keep a soft end, 253 becomes 255;
//    the stored alpha has steps of A_STEP (WebP keeps alpha lossless: this halves the glows' weight). The module has to stay small:
//    the release check keeps 26 releases in 400 MB (qa/release.mjs L1), which leaves about 260 KB for it;
//  - disk: its own centre and the centre of its black core are measured; the picture is resampled so that BOTH sit on the middle
//    (the centre is the core's inside it and slides to the disk's outside it), cut inside the painted ring (Horyzont) / inside the ragged
//    edge (Roz) and stretched to R + a margin: an opaque square without alpha -- the game clips it to the circle R; `lip`: the shadow the ring casts into
//    the pit (Roz, Krysztal: without it the ring melts into a disk of the same color); `tone`: their contrast (darker pit, brighter ring);
//  - heart: centred on its black core, scaled so that the core has `core` radii, faded out between 0.58 and 0.715 R;
//  - ring: a centre line is fitted (circle + ellipse, robust) and the picture unwrapped to it, so the line is a circle at 1 R;
//    `thick` stretches or squeezes the band's width around that line;
//  - crown: Roz -- as the ring, its line at `at` R; Krysztal -- each of the 8 shards cut out, scaled and set on one circle every 45 deg;
//    both faded out before the look's `ext` (HOLE_LOOKS in game.js);
//  - mirror: the game paints every layer mirrored (GG-UX-03); a part whose arms would then lead the turn is stored mirrored
//    (flip), so that in the game every arm trails its own spin (qa/holeraster1.mjs HR-3 measures it the way qa/ux3.mjs V3 does).
// Every stored part is square, centre = the vortex's centre, R = STORE_R px (the game's largest cached radius, HOLE_SPRITE_MAX_R).
// --check re-decodes every data: URL of the module and compares its size with the meta.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { chromium } from '../qa/lib.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const arg = (n, d) => { const a = process.argv.find((x) => x.startsWith('--' + n + '=')); return a ? a.slice(n.length + 3) : d; };
if (!arg('sheets', '')) { console.error('usage: node tools/build-hole-raster.mjs --sheets=DIR [--out=DIR] [--check]'); process.exit(2); }
const SHEETS = path.resolve(arg('sheets', '')), OUT = path.resolve(arg('out', path.join(ROOT, 'qa', 'out', 'hole-raster')));
const CHECK = process.argv.includes('--check');
const STORE_R = 192;
const SHA = {
  'arkusz-3.png': 'b723ca2d8179dd6dc3625141913bdab0fad7708f6f6f7def19446340970ec7c7',
  'arkusz-4.png': '22812774a33c2a1e17273a2c9c8e8a7658aa68a0b6f058c2f17d1f91c4c69e25',
  'arkusz-roz.png': '723c9ad3a068cbdaa74e12bfde6c7ee1119d6e2cbdaf3fc1215f3cfcaa0e04e9'
};
// Per look: the sheet and the parts. c = the part's rough centre in the sheet (px); q = WebP quality; then
//  disk  edge: the radius (px) that becomes R; ring: the painted ring is looked for between these radii; coreLum: the core ends
//        where the picture gets brighter
//        lip: how much of R, G, B the ring's shadow takes at the edge (tinted, so the white glints don't turn gray); lipFrom: the radius
//        (R) where that shadow starts (0.7)
//  any part  tone: [gamma, gain]: every pixel's color x gain x lightness^(gamma - 1) -- dark parts get darker, glints stay, the overflow
//        turns white
//  heart core: the black core's radius in R
//  rim   band: the radii (px) the line is looked for in; thick: band width factor; ext: how far (R) the stored picture reaches
//  crown at: the line's radius (R); shards + scale + win: Krysztal's shards
const LOOKS = {
  horizon: { sheet: 'arkusz-3.png', parts: {
    disk: { c: [325, 320], edge: 203, ring: [200, 226], coreLum: 24, flip: true, q: 0.86 },
    heart: { c: [934, 316], core: 0.36, coreLum: 30, flip: true, q: 0.82 },
    rim: { c: [320, 940], band: [196, 236], light: true, thick: 1.5, ext: 1.24, flip: false, q: 0.8 } } },
  plasma: { sheet: 'arkusz-roz.png', parts: {
    disk: { c: [383, 383], edge: 291, coreLum: 24, lip: [0.78, 0.9, 0.62], lipFrom: 0.54, tone: [1.1, 1.05], flip: true, q: 0.86 },
    heart: { c: [1154, 383], core: 0.34, coreLum: 30, flip: true, q: 0.82 },
    rim: { c: [386, 1154], band: [205, 320], thick: 0.56, tone: [1, 1.12], ext: 1.24, flip: false, q: 0.8 },
    crown: { c: [1153, 1151], band: [225, 310], at: 1.22, thick: 0.72, ext: 1.38, flip: false, q: 0.8 } } },
  crystal: { sheet: 'arkusz-4.png', parts: {
    disk: { c: [340, 301], edge: 211, coreLum: 40, lip: [0.7, 0.55, 0.42], lipFrom: 0.62, tone: [1.6, 1.05], flip: true, q: 0.86 },
    heart: { c: [910, 299], core: 0.32, coreLum: 60, tone: [1.4, 1.15], flip: false, q: 0.82 },
    rim: { c: [338, 894], band: [140, 212], thick: 0.62, tone: [0.95, 1.18], ext: 1.2, flip: false, q: 0.8 },
    crown: { c: [915, 895], shards: 8, at: 1.255, scale: 0.62, win: 72, ext: 1.48, flip: false, q: 0.8 } } }
};

const sheets = {};
for (const f of Object.keys(SHA)) {
  const buf = fs.readFileSync(path.join(SHEETS, f)), sha = crypto.createHash('sha256').update(buf).digest('hex');
  if (sha !== SHA[f]) throw new Error(`${f}: SHA-256 ${sha}, expected ${SHA[f]}`);
  sheets[f] = buf.toString('base64');
}
fs.mkdirSync(OUT, { recursive: true });
const browser = await chromium.launch();
const page = await browser.newPage();
await page.setContent('<canvas id="c"></canvas>');
await page.evaluate((STORE_R) => {
  const A_OFF = 15, A_FULL = 64, A_STEP = 8, TAU = Math.PI * 2;
  window.S = {};
  window.loadSheet = async (name, b64) => {
    const im = new Image(); im.src = 'data:image/png;base64,' + b64; await im.decode();
    const c = document.createElement('canvas'); c.width = im.naturalWidth; c.height = im.naturalHeight;
    const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(im, 0, 0);
    const d = g.getImageData(0, 0, c.width, c.height).data, W = c.width, H = c.height, n = W * H, p = new Float32Array(n * 4);
    for (let i = 0; i < n; i++) {   // clean alpha, premultiplied 0..1
      const raw = d[i * 4 + 3];
      let a = raw <= A_OFF ? 0 : raw < A_FULL ? (raw - A_OFF) * A_FULL / (A_FULL - A_OFF) : raw;
      a = Math.min(255, a * 255 / 253) / 255;
      p[i * 4] = d[i * 4] / 255 * a; p[i * 4 + 1] = d[i * 4 + 1] / 255 * a; p[i * 4 + 2] = d[i * 4 + 2] / 255 * a; p[i * 4 + 3] = a;
    }
    S[name] = { p, W, H };
  };
  const tmp = [0, 0, 0, 0];
  window.sample = (s, x, y) => {   // bilinear, premultiplied
    const x0 = Math.floor(x), y0 = Math.floor(y), fx = x - x0, fy = y - y0;
    tmp[0] = tmp[1] = tmp[2] = tmp[3] = 0;
    for (let j = 0; j < 2; j++) for (let i = 0; i < 2; i++) {
      const xx = x0 + i, yy = y0 + j; if (xx < 0 || yy < 0 || xx >= s.W || yy >= s.H) continue;
      const w = (i ? fx : 1 - fx) * (j ? fy : 1 - fy), k = (yy * s.W + xx) * 4;
      tmp[0] += s.p[k] * w; tmp[1] += s.p[k + 1] * w; tmp[2] += s.p[k + 2] * w; tmp[3] += s.p[k + 3] * w;
    }
    return tmp;
  };
  const lum = (t) => (0.3 * t[0] + 0.59 * t[1] + 0.11 * t[2]) * 255;
  /** Least squares r(th) = r0 + a cos + b sin [+ c cos2 + d sin2], dropping what is off by more than `cut`. */
  window.fitRing = (pts, harm2, cut) => {
    const n = harm2 ? 5 : 3, row = (th) => harm2 ? [1, Math.cos(th), Math.sin(th), Math.cos(2 * th), Math.sin(2 * th)] : [1, Math.cos(th), Math.sin(th)];
    let use = pts, sol = null;
    for (let it = 0; it < 6; it++) {
      const M = Array.from({ length: n }, () => new Float64Array(n + 1));
      for (const [th, r] of use) { const v = row(th); for (let i = 0; i < n; i++) { for (let j = 0; j < n; j++) M[i][j] += v[i] * v[j]; M[i][n] += v[i] * r; } }
      for (let i = 0; i < n; i++) {
        let p = i; for (let j = i + 1; j < n; j++) if (Math.abs(M[j][i]) > Math.abs(M[p][i])) p = j;
        [M[i], M[p]] = [M[p], M[i]];
        for (let j = 0; j < n; j++) if (j !== i) { const f = M[j][i] / M[i][i]; for (let k = i; k <= n; k++) M[j][k] -= f * M[i][k]; }
      }
      sol = M.map((m, i) => m[n] / m[i]);
      const at = (th) => row(th).reduce((s, v, i) => s + v * sol[i], 0);
      const next = pts.filter(([th, r]) => Math.abs(r - at(th)) <= cut);
      if (next.length < pts.length * 0.35 || next.length === use.length) break;
      use = next;
    }
    return { r0: sol[0], dx: sol[1], dy: sol[2], c2: sol[3] || 0, s2: sol[4] || 0, used: use.length, of: pts.length };
  };
  /** The black core's circle: per angle the first radius brighter than `thr`. */
  window.coreOf = (s, c, thr, max) => {
    let [cx, cy] = c, f = null;
    for (let it = 0; it < 4; it++) {
      const pts = [];
      for (let k = 0; k < 360; k++) { const th = k / 360 * TAU; for (let r = 4; r < max; r += 0.5) { if (lum(sample(s, cx + Math.cos(th) * r, cy + Math.sin(th) * r)) > thr) { pts.push([th, r]); break; } } }
      f = fitRing(pts, false, Math.max(4, max * 0.08));
      cx += f.dx; cy += f.dy;
    }
    return { x: cx, y: cy, r: f.r0, used: f.used, of: f.of };
  };
  /** The ring's centre line between two radii: per angle the alpha- (or light-) weighted mean radius. */
  window.lineOf = (s, c, band, light, cut) => {
    let [cx, cy] = c, f = null;
    for (let it = 0; it < 5; it++) {
      const pts = [];
      for (let k = 0; k < 720; k++) {
        const th = k / 720 * TAU; let w = 0, m = 0;
        for (let r = band[0]; r <= band[1]; r += 0.5) { const t = sample(s, cx + Math.cos(th) * r, cy + Math.sin(th) * r); const v = light ? Math.pow(lum(t) / 255, 4) : t[3] > 0.6 ? t[3] : 0; w += v; m += v * r; }
        if (w > (light ? 0.4 : 2)) pts.push([th, m / w]);
      }
      f = fitRing(pts, true, cut);
      cx += f.dx; cy += f.dy;
    }
    return { ...f, x: cx, y: cy };
  };
  /** A round silhouette's centre: per angle the last opaque radius. */
  window.edgeOf = (s, c, r0) => {
    let [cx, cy] = c, f = null;
    for (let it = 0; it < 4; it++) {
      const pts = [];
      for (let k = 0; k < 720; k++) { const th = k / 720 * TAU; for (let r = r0 * 1.2; r > r0 * 0.8; r -= 0.5) if (sample(s, cx + Math.cos(th) * r, cy + Math.sin(th) * r)[3] > 0.5) { pts.push([th, r]); break; } }
      f = fitRing(pts, false, 3);
      cx += f.dx; cy += f.dy;
    }
    return { x: cx, y: cy, r0: f.r0 };
  };
  const smooth = (a, b, v) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
  /** A square picture reaching `ext` R: map(x, y in R) -> [source x, source y, alpha factor]; 4 x 4 samples per pixel. */
  const paint = (s, ext, map, flip, opaque, tone) => {
    const half = Math.ceil(STORE_R * ext), size = half * 2, c = document.createElement('canvas'); c.width = c.height = size;
    const g = c.getContext('2d', { alpha: !opaque }), id = g.createImageData(size, size), N = 4;
    for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
      let R = 0, G = 0, B = 0, A = 0;
      for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
        let u = (x + (i + 0.5) / N - half) / STORE_R; const v = (y + (j + 0.5) / N - half) / STORE_R; if (flip) u = -u;
        const q = map(u, v); if (!q || q[2] <= 0) continue;
        const t = sample(s, q[0], q[1]); const f = q[3]; R += t[0] * (f ? f[0] : q[2]); G += t[1] * (f ? f[1] : q[2]); B += t[2] * (f ? f[2] : q[2]); A += t[3] * q[2];
      }
      const k = (y * size + x) * 4, m = N * N;
      if (tone && A > 0) {
        const q = [R / A, G / A, B / A], l = Math.max(1e-3, (0.3 * q[0] + 0.59 * q[1] + 0.11 * q[2])), w = tone[1] * Math.pow(l, tone[0] - 1), v = q.map(x => x * w), over = v.reduce((t, x) => t + Math.max(0, x - 1), 0) / 2;
        [R, G, B] = v.map(x => Math.min(1, x + over) * A);
      }
      if (opaque) { id.data[k] = R / m * 255; id.data[k + 1] = G / m * 255; id.data[k + 2] = B / m * 255; id.data[k + 3] = 255; }
      else if (A > 0) { id.data[k] = R / A * 255; id.data[k + 1] = G / A * 255; id.data[k + 2] = B / A * 255; const a = Math.round(A / m * 255); id.data[k + 3] = a >= 255 - A_STEP / 2 ? 255 : Math.round(a / A_STEP) * A_STEP; }
    }
    g.putImageData(id, 0, 0);
    return { c, half, size };
  };
  const encode = async (c, q) => {
    const blob = await new Promise((res) => c.toBlob(res, 'image/webp', q));
    const buf = new Uint8Array(await blob.arrayBuffer()); let s = '';
    for (let i = 0; i < buf.length; i += 0x8000) s += String.fromCharCode.apply(null, buf.subarray(i, i + 0x8000));
    return btoa(s);
  };
  const n1 = (v) => +v.toFixed(1);
  window.buildPart = async (sheet, name, o) => {
    const s = S[sheet]; let map, log, ext = o.ext;
    const opaque = name === 'disk';
    if (name === 'disk') {
      const core = coreOf(s, o.c, o.coreLum, o.edge * 0.6), e = o.ring ? lineOf(s, o.c, o.ring, true, 3) : edgeOf(s, o.c, o.edge);
      ext = 1.02;
      map = (u, v) => { let r = Math.hypot(u, v); if (r > 1) { u /= r; v /= r; r = 1; } const k = smooth(core.r / o.edge, 1, r); return [core.x + (e.x - core.x) * k + u * o.edge, core.y + (e.y - core.y) * k + v * o.edge, 1, o.lip && o.lip.map(l => 1 - l * smooth(o.lipFrom || 0.7, 1, r))]; };
      log = { core: [core.x, core.y, core.r].map(n1), coreInR: +(core.r / o.edge).toFixed(3), centre: [e.x, e.y, e.r0].map(n1) };
    } else if (name === 'heart') {
      const core = coreOf(s, o.c, o.coreLum, 120), px = core.r / o.core;
      ext = 0.72;
      map = (u, v) => [core.x + u * px, core.y + v * px, 1 - smooth(0.58, 0.715, Math.hypot(u, v))];
      log = { core: [core.x, core.y, core.r].map(n1), pxPerR: n1(px) };
    } else if (o.shards) {
      // the shards: the opaque pixels of each sector, their centre of mass
      const n = o.shards, acc = Array.from({ length: n }, () => [0, 0, 0]);
      const sector = (a) => ((Math.round(a / TAU * n) % n) + n) % n;
      for (let y = Math.floor(o.c[1] - 260); y < o.c[1] + 260; y++) for (let x = Math.floor(o.c[0] - 260); x < o.c[0] + 260; x++) {
        if (x < 0 || y < 0 || x >= s.W || y >= s.H || s.p[(y * s.W + x) * 4 + 3] < 0.9) continue;
        const q = acc[sector(Math.atan2(y - o.c[1], x - o.c[0]))]; q[0] += x; q[1] += y; q[2]++;
      }
      const cen = acc.map(([x, y, k]) => [x / k, y / k]);
      map = (u, v) => {
        const i = sector(Math.atan2(v, u)), th = i / n * TAU;
        const lx = (u - Math.cos(th) * o.at) * STORE_R / o.scale, ly = (v - Math.sin(th) * o.at) * STORE_R / o.scale;
        return [cen[i][0] + lx, cen[i][1] + ly, (1 - smooth(o.win * 0.75, o.win, Math.hypot(lx, ly))) * (1 - smooth(o.ext - 0.06, o.ext - 0.01, Math.hypot(u, v)))];
      };
      log = { shards: cen.map(q => q.map(Math.round)) };
    } else {
      const f = lineOf(s, o.c, o.band, !!o.light, 12), at = o.at || 1;
      map = (u, v) => {
        const r = Math.hypot(u, v), th = Math.atan2(v, u), k = 1 + (r / at - 1) / o.thick; if (k <= 0.2) return null;
        const sr = (f.r0 + f.c2 * Math.cos(2 * th) + f.s2 * Math.sin(2 * th)) * k;
        return [f.x + Math.cos(th) * sr, f.y + Math.sin(th) * sr, 1 - smooth(o.ext - 0.06, o.ext - 0.01, r)];
      };
      log = { line: [f.x, f.y, f.r0].map(n1), ellipse: [f.c2, f.s2].map(n1), points: f.used + '/' + f.of };
    }
    const { c, half, size } = paint(s, ext, map, o.flip, opaque, o.tone);
    return { b64: await encode(c, o.q), size, half, log, png: c.toDataURL('image/png').split(',')[1] };
  };
}, STORE_R);
for (const [f, b] of Object.entries(sheets)) await page.evaluate(([n, b64]) => loadSheet(n, b64), [f, b]);

const data = {}, meta = { r: STORE_R, half: {} }, log = [];
for (const [look, L] of Object.entries(LOOKS)) {
  data[look] = {}; meta.half[look] = {};
  for (const [part, o] of Object.entries(L.parts)) {
    const r = await page.evaluate(([s, n, p]) => buildPart(s, n, p), [L.sheet, part, o]);
    data[look][part] = r.b64; meta.half[look][part] = r.half;
    fs.writeFileSync(path.join(OUT, `${look}-${part}.png`), Buffer.from(r.png, 'base64'));
    const bytes = Buffer.from(r.b64, 'base64');
    log.push({ look, part, size: r.size, bytes: bytes.length, sha256: crypto.createHash('sha256').update(bytes).digest('hex'), flip: o.flip, ...r.log });
    console.log(`${look}/${part}`.padEnd(16), r.size + ' px', bytes.length + ' B', JSON.stringify(r.log));
  }
}
const lines = [
  '// GG-HOLE-RASTER-01: the painted vortices\' bitmaps (Horyzont, Goracy Roz, Krysztal: disk, heart, ring, crown), WebP as data: URLs',
  '// (release graph = JS/CSS only). Built by tools/build-hole-raster.mjs from three sheets generated in ChatGPT (2026-12-02) from the',
  '// owner\'s prompt; drawn by HOLE_RASTER in game.js. META.r = the vortex radius in px, half = half of each square picture.',
  'export const HOLE_RASTER_META = ' + JSON.stringify(meta) + ';',
  'export const HOLE_RASTER_DATA = {',
  ...Object.entries(data).map(([look, ps], i, all) => `  ${look}: {\n${Object.entries(ps).map(([p, b]) => `    ${p}: 'data:image/webp;base64,${b}'`).join(',\n')}\n  }${i < all.length - 1 ? ',' : ''}`),
  '};',
  ''
];
const file = path.join(ROOT, 'hole-raster.js');
fs.writeFileSync(file, lines.join('\n'));
if (CHECK) {
  const parts = Object.entries(data).flatMap(([l, ps]) => Object.entries(ps).map(([p, b]) => [l + '/' + p, b]));
  const got = await page.evaluate(async (list) => { const out = []; for (const [n, b] of list) { const im = new Image(); im.src = 'data:image/webp;base64,' + b; await im.decode(); out.push([n, im.naturalWidth, im.naturalHeight]); } return out; }, parts);
  const bad = got.filter(([n, w, h]) => { const [l, p] = n.split('/'); return w !== meta.half[l][p] * 2 || h !== w; });
  console.log(bad.length ? 'CHECK FAIL ' + JSON.stringify(bad) : `CHECK PASS: ${got.length} bitmaps decode at their meta sizes`);
  if (bad.length) process.exitCode = 1;
}
await browser.close();
fs.writeFileSync(path.join(OUT, 'export-log.json'), JSON.stringify({ meta, log, moduleBytes: fs.statSync(file).size }, null, 2));
console.log('hole-raster.js', fs.statSync(file).size, 'bytes');
