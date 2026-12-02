// GG-HOLE-RASTER-01 / -02: builds hole-raster.js (the painted vortices' bitmaps, WebP as data: URLs) from ten RGBA sheets
// generated in ChatGPT (2026-12-02) from the owner's prompt; -01 the first three, -02 the other seven (1536 x 1536: disk, heart, ring, crown):
//   cyjan.png tech, toksyczna-zielen.png toxic, ultrafiolet.png galaxy, neonowe-zloto.png sun, biala-plazma.png storm,
//   aurora-finalu.png aurora, pryzmat.png prism
//   arkusz-3.png   Horyzont (horizon): disk, heart, ring             1254 x 1254
//   arkusz-4.png   Krysztal (crystal): disk, heart, ring, crown      1254 x 1254
//   arkusz-roz.png Goracy Roz (plasma): disk, heart, ring, crown     1536 x 1536
// (top left = disk, top right = heart, bottom left = ring, bottom right = crown; the parts differ in size and are not centred).
// Dev-only (needs the Playwright install the qa/ suites use); not shipped.
//   node tools/build-hole-raster.mjs --sheets=<dirs with the PNGs, comma separated> [--out=<dir for the work files>] [--check]
// What it does (nothing is repainted: every step is a measure, a resample, an alpha clean-up, a crop or a tone curve):
//  - alpha: the sheets' alpha 1-15 noise goes (A_OFF), alpha 16-63 is ramped back in so the glows keep a soft end, 253 becomes 255;
//    the stored alpha has steps of A_STEP (WebP keeps alpha lossless: this halves the glows' weight). The module has to stay small:
//    every release of the last 30 days is kept (600 MB in all: RETENTION in .github/scripts/assemble-release.mjs); <= 850 KB (qa/holeraster1.mjs);
//  - disk: its own centre and the centre of its black core are measured; the picture is resampled so that BOTH sit on the middle
//    (the centre is the core's inside it and slides to the disk's outside it), cut inside the painted ring (Horyzont) / inside the ragged
//    edge (Roz) and stretched to R + a margin: an opaque square without alpha -- the game clips it to the circle R; `lip`: the shadow the ring casts into
//    the pit (Roz, Krysztal: without it the ring melts into a disk of the same color); `tone`: their contrast (darker pit, brighter ring);
//  - heart: centred on its black core, scaled so that the core has `core` radii, faded out between 0.58 and 0.715 R;
//  - ring: a centre line is fitted (circle + ellipse, robust) and the picture unwrapped to it, so the line is a circle at 1 R;
//    `thick` stretches or squeezes the band's width around that line;
//  - crown: Roz -- as the ring, its line at `at` R; Krysztal -- each of the 8 shards cut out, scaled and set on one circle every 45 deg;
//    both faded out before the look's `ext` (HOLE_LOOKS in game.js);
//  - the seven looks of -02 also need: heart `fade` (where it fades out, in R: the sheet's milky outer band goes); disk `core` (the core's
//    circle given by hand: Cyjan's shows on one side only); ring `solid` (px around the line: the painted colors of that part, an even edge
//    and a clean `glow` instead of the sheet's ragged alpha) or `keep` (Aurora: the leftover arcs above and below the ring go); crown `pieces`
//    (cut out one by one, turned to point outward and set on one circle at equal angles; `use`: the one piece to take -- Złoto's 12 flames are
//    one, so they all stand in the ring the same way; `inner`: the crown's inner end (R), inside the ring's band also when the crown breathes
//    out (pulse in HOLE_LOOKS); `bolt`: only the nearly white lightning of a piece stays, with a tinted light close to it), `orbit` (Ultrafiolet: the ellipse's middle goes to the middle); `emit`: a light, so its dark haze goes; `grade`: saturation;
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
const SHEETS = arg('sheets', '').split(',').map(d => path.resolve(d)), OUT = path.resolve(arg('out', path.join(ROOT, 'qa', 'out', 'hole-raster')));
const CHECK = process.argv.includes('--check');
const STORE_R = 192;
const SHA = {
  'arkusz-3.png': 'b723ca2d8179dd6dc3625141913bdab0fad7708f6f6f7def19446340970ec7c7',
  'arkusz-4.png': '22812774a33c2a1e17273a2c9c8e8a7658aa68a0b6f058c2f17d1f91c4c69e25',
  'arkusz-roz.png': '723c9ad3a068cbdaa74e12bfde6c7ee1119d6e2cbdaf3fc1215f3cfcaa0e04e9',
  'cyjan.png': '416d10836ef19ea8dac031e728a73ac78f0ed5664dee8b18097c168ba19fb89f',
  'toksyczna-zielen.png': '11483296657c4cabf2a51fc66bd5223cfe69bdeb463cb1cb7964ebb95ce26f07',
  'ultrafiolet.png': 'e239df6622d7917220d9f15a78fbbd55e31df4e29d9ca9cb496e31f8b69d824a',
  'neonowe-zloto.png': 'eac1f1bca391294635ec104a012b8630dd9d3e883615544b2c55c61ec549b5cd',
  'biala-plazma.png': '734dfef81d7f02c6866f121ccaba01f4f085f5406f5c3d61792c8fa289d17fb5',
  'aurora-finalu.png': '4b69ebe9c0ce83ce9d66665e436760757518d82fab61125f7a045594020e9506',
  'pryzmat.png': 'b34010464dd35d77aac33c882d3550f2eca941f30e465a2b79183bd26d6c2bc1'
};
// The 11 pictures of -01 have to come out byte for byte as published.
const KEEP = { looks: ['horizon', 'plasma', 'crystal'], sha: '0b96d7901bf4d3991fe2a5eac040a597d0ad16ad154ddc16c9c272724866115c' };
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
    crown: { c: [915, 895], shards: 8, at: 1.255, scale: 0.62, win: 72, ext: 1.48, flip: false, q: 0.8 } } },
  // --- GG-HOLE-RASTER-02
  tech: { sheet: 'cyjan.png', parts: {
    disk: { edge: 288, c: [384, 384], core: { x: 385.6, y: 382.4, r: 87 }, lip: [0.95, 0.7, 0.66], lipFrom: 0.66, tone: [1.2, 0.92], flip: true, q: 0.8 },
    heart: { c: [1152, 384], core: 0.32, coreLum: 30, fade: [0.45, 0.53], flip: true, q: 0.8 },
    rim: { c: [384, 1152], band: [222, 264], solid: 9, glow: [0.5, 0.13], thick: 1.15, ext: 1.2, flip: false, q: 0.8 },
    crown: { c: [1152, 1152], band: [262, 322], at: 1.205, thick: 0.72, ext: 1.36, flip: false, q: 0.8 } } },
  toxic: { sheet: 'toksyczna-zielen.png', parts: {
    disk: { c: [384, 384], edge: 291, coreLum: 14, lip: [0.96, 0.6, 0.84], lipFrom: 0.6, tone: [1.12, 1.04], flip: true, q: 0.8 },
    heart: { c: [1152, 384], core: 0.31, coreLum: 30, fade: [0.43, 0.52], flip: true, q: 0.8 },
    rim: { c: [384, 1152], band: [240, 325], thick: 0.78, tone: [1, 1.12], ext: 1.2, flip: false, q: 0.8 },
    crown: { c: [1152, 1152], at: 1.265, pieces: { n: 9, from: -90, scale: [0.6, 0.36, 0.46], win: 50 }, ext: 1.42, flip: false, q: 0.8 } } },
  galaxy: { sheet: 'ultrafiolet.png', parts: {
    disk: { c: [384, 384], edge: 288, coreLum: 24, lip: [0.78, 0.9, 0.58], lipFrom: 0.64, tone: [1.1, 1.06], flip: true, q: 0.8 },
    heart: { c: [1152, 384], core: 0.31, coreLum: 30, fade: [0.43, 0.52], tone: [1.35, 1.2], flip: true, q: 0.8 },
    rim: { c: [384, 1152], band: [214, 280], solid: 20, glow: [0.45, 0.14], thick: 0.62, tone: [0.9, 1.12], ext: 1.2, flip: false, q: 0.8 },
    crown: { c: [1153, 1162], orbit: [120, 310], px: 232, ext: 1.48, flip: false, q: 0.8 } } },
  sun: { sheet: 'neonowe-zloto.png', parts: {
    disk: { c: [384, 384], edge: 286, coreLum: 24, lip: [0.7, 0.76, 0.84], lipFrom: 0.6, tone: [0.92, 1.12], grade: { sat: 1.25, mul: [1, 0.98, 1] }, flip: true, q: 0.8 },
    heart: { c: [1152, 384], core: 0.31, coreLum: 30, fade: [0.43, 0.52], tone: [1.05, 1.1], grade: { sat: 1.3, mul: [1, 0.98, 1] }, flip: true, q: 0.8 },
    rim: { c: [384, 1152], band: [214, 290], solid: 18, glow: [0.45, 0.13], thick: 0.66, ext: 1.2, flip: false, q: 0.8 },
    crown: { c: [1152, 1152], at: 1.09, inner: [0.97, 1], pieces: { n: 12, from: -90, tip: true, use: 0, turn: 50, scale: 0.88, win: 80 }, ext: 1.5, flip: true, q: 0.8 } } },
  storm: { sheet: 'biala-plazma.png', parts: {
    disk: { c: [384, 384], edge: 287, coreLum: 24, lip: [0.66, 0.6, 0.52], lipFrom: 0.64, tone: [1.15, 1.04], flip: true, q: 0.8 },
    heart: { c: [1152, 384], core: 0.31, coreLum: 30, fade: [0.43, 0.52], tone: [1.3, 1.15], flip: true, q: 0.8 },
    rim: { c: [384, 1152], band: [214, 290], solid: 26, glow: [0.3, 0.12], thick: 0.74, tone: [0.74, 1.2], ext: 1.18, flip: false, q: 0.8 },
    crown: { c: [1152, 1152], at: 1.165, pieces: { n: 6, from: -90, scale: 0.5, stretch: [0.94, 1.05], win: 76, bolt: [0.6, 0.9], haze: [0.8, 0.3, 0.75], tint: [[0.6, 0.46, 1], [0.31, 0.94, 0.98], [0.6, 0.46, 1], [0.31, 0.94, 0.98], [0.6, 0.46, 1], [0.31, 0.94, 0.98]] }, ext: 1.34, flip: false, q: 0.8 } } },
  aurora: { sheet: 'aurora-finalu.png', parts: {
    disk: { c: [384, 384], edge: 292, coreLum: 24, lip: [0.94, 0.7, 0.62], lipFrom: 0.58, tone: [1.1, 1.04], flip: true, q: 0.8 },
    heart: { c: [1152, 384], core: 0.31, coreLum: 30, fade: [0.46, 0.56], flip: true, q: 0.8 },
    rim: { c: [384, 1152], band: [200, 288], keep: [-58, -44, 34, 44], thick: 0.72, emit: 1.5, ext: 1.2, flip: false, q: 0.8 },
    crown: { c: [1152, 1152], band: [200, 336], at: 1.19, thick: 0.72, emit: 1.4, soft: 0.2, ext: 1.42, flip: false, q: 0.8 } } },
  prism: { sheet: 'pryzmat.png', parts: {
    disk: { c: [384, 384], edge: 291, coreLum: 30, lip: [0.72, 0.72, 0.66], lipFrom: 0.62, tone: [1.02, 1.08], grade: { sat: 1.08 }, flip: true, q: 0.8 },
    heart: { c: [1152, 384], core: 0.31, coreLum: 30, fade: [0.45, 0.55], tone: [1, 1.15], flip: true, q: 0.8 },
    rim: { c: [384, 1152], band: [224, 284], solid: 22, glow: [0.32, 0.12], thick: 0.64, grade: { sat: 0.92 }, ext: 1.2, flip: false, q: 0.8 },
    crown: { c: [1152, 1152], at: 1.22, pieces: { n: 6, from: -90, dir: [-90, 90, -90, 90, -90, 90], scale: 0.78, stretch: [1.3, 0.92], win: 64 }, tone: [0.85, 1.12], grade: { sat: 1.35 }, ext: 1.46, flip: false, q: 0.8 } } }
};

const sheets = {};
for (const f of Object.keys(SHA)) {
  const dir = SHEETS.find(d => fs.existsSync(path.join(d, f)));
  if (!dir) throw new Error(f + ': not in --sheets');
  const buf = fs.readFileSync(path.join(dir, f)), sha = crypto.createHash('sha256').update(buf).digest('hex');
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
  const paint = (s, ext, map, flip, opaque, tone, grade, emit) => {
    const half = Math.ceil(STORE_R * ext), size = half * 2, c = document.createElement('canvas'); c.width = c.height = size;
    const g = c.getContext('2d', { alpha: !opaque }), id = g.createImageData(size, size), N = 4;
    for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
      let R = 0, G = 0, B = 0, A = 0;
      for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
        let u = (x + (i + 0.5) / N - half) / STORE_R; const v = (y + (j + 0.5) / N - half) / STORE_R; if (flip) u = -u;
        const q = map(u, v); if (!q || q[2] <= 0) continue;
        const t = q[4] || sample(s, q[0], q[1]); const f = q[3]; R += t[0] * (f ? f[0] : q[2]); G += t[1] * (f ? f[1] : q[2]); B += t[2] * (f ? f[2] : q[2]); A += t[3] * q[2];
      }
      const k = (y * size + x) * 4, m = N * N;
      if (tone && A > 0) {
        const q = [R / A, G / A, B / A], l = Math.max(1e-3, (0.3 * q[0] + 0.59 * q[1] + 0.11 * q[2])), w = tone[1] * Math.pow(l, tone[0] - 1), v = q.map(x => x * w), over = v.reduce((t, x) => t + Math.max(0, x - 1), 0) / 2;
        [R, G, B] = v.map(x => Math.min(1, x + over) * A);
      }
      if (grade && A > 0) {   // saturation (around the lightness) and a color factor
        const l = 0.3 * R + 0.59 * G + 0.11 * B, sat = grade.sat == null ? 1 : grade.sat, mul = grade.mul || [1, 1, 1];
        [R, G, B] = [R, G, B].map((x, i) => Math.min(A, Math.max(0, l + (x - l) * sat) * mul[i]));
      }
      if (emit && A > 0) { A = Math.min(A, Math.max(R, G, B) * emit); R = Math.min(A, R); G = Math.min(A, G); B = Math.min(A, B); }   // a light, not a paint: its dark haze goes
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
      const core = o.core || coreOf(s, o.c, o.coreLum, o.edge * 0.6), e = o.ring ? lineOf(s, o.c, o.ring, true, 3) : edgeOf(s, o.c, o.edge);
      ext = 1.02;
      map = (u, v) => { let r = Math.hypot(u, v); if (r > 1) { u /= r; v /= r; r = 1; } const k = smooth(core.r / o.edge, 1, r); return [core.x + (e.x - core.x) * k + u * o.edge, core.y + (e.y - core.y) * k + v * o.edge, 1, o.lip && o.lip.map(l => 1 - l * smooth(o.lipFrom || 0.7, 1, r))]; };
      log = { core: [core.x, core.y, core.r].map(n1), coreInR: +(core.r / o.edge).toFixed(3), centre: [e.x, e.y, e.r0].map(n1) };
    } else if (name === 'heart') {
      const core = coreOf(s, o.c, o.coreLum, 120), px = core.r / o.core;
      const [f0, f1] = o.fade || [0.58, 0.715];
      ext = o.fade ? f1 + 0.005 : 0.72;
      map = (u, v) => [core.x + u * px, core.y + v * px, 1 - smooth(f0, f1, Math.hypot(u, v))];
      log = { core: [core.x, core.y, core.r].map(n1), pxPerR: n1(px) };
    } else if (o.pieces) {
      // pieces cut out one by one, each turned and set on one circle at equal angles
      const p = o.pieces, n = p.n, rad = TAU / 360, a0 = p.from * rad, b0 = (p.to == null ? p.from : p.to) * rad, acc = Array.from({ length: n }, () => []);
      const sector = (a, st) => ((Math.round((a - st) / TAU * n) % n) + n) % n;
      for (let y = Math.max(768, o.c[1] - 370); y < Math.min(s.H, o.c[1] + 370); y++) for (let x = Math.max(768, o.c[0] - 370); x < Math.min(s.W, o.c[0] + 370); x++) {
        if (s.p[(y * s.W + x) * 4 + 3] < 0.7 || Math.hypot(x - o.c[0], y - o.c[1]) < 190) continue;
        acc[sector(Math.atan2(y - o.c[1], x - o.c[0]), a0)].push([x, y]);
      }
      const mean = (q, i) => q.reduce((t, v) => t + v[i], 0) / q.length, cen = acc.map(q => [mean(q, 0), mean(q, 1)]);
      // the way each piece points: `dir` (degrees, read off the sheet), toward its far end (`tip`) or straight outward
      const dirs = acc.map((q, i) => {
        if (p.dir) return p.dir[i] * rad;
        if (!p.tip) return Math.atan2(cen[i][1] - o.c[1], cen[i][0] - o.c[0]);
        const f = q.map(([x, y]) => [x, y, Math.hypot(x - o.c[0], y - o.c[1])]).sort((a, b) => b[2] - a[2]).slice(0, Math.ceil(q.length * 0.02));
        return Math.atan2(mean(f, 1) - cen[i][1], mean(f, 0) - cen[i][0]);
      });
      const pick = (v, i) => Array.isArray(v) ? v[i % v.length] : v;
      map = (u, v) => {
        const r = Math.hypot(u, v), i = sector(Math.atan2(v, u), b0), th = b0 + i / n * TAU, j = p.use ? pick(p.use, i) : i, scale = pick(p.scale, i), at = pick(o.at, i);
        const lx = (u - Math.cos(th) * at) * STORE_R / scale, ly = (v - Math.sin(th) * at) * STORE_R / scale;
        const rot = dirs[j] - (p.turn || 0) * rad, co = Math.cos(rot), si = Math.sin(rot), [sx, sy] = p.stretch || [1, 1];
        const px = (lx * Math.cos(th) + ly * Math.sin(th)) / sx, py = (ly * Math.cos(th) - lx * Math.sin(th)) / sy;   // along / across its own axis
        let k = (1 - smooth(p.win * 0.85, p.win, Math.hypot(px, py))) * (1 - smooth(o.ext - 0.05, o.ext - 0.01, r));
        if (o.inner) k *= smooth(o.inner[0], o.inner[1], r);
        if (k <= 0) return null;
        const t = sample(s, cen[j][0] + px * co - py * si, cen[j][1] + px * si + py * co);
        if (p.bolt) {   // lightning: only what is nearly white stays, of the blot of haze behind it the part near the bolt (by lightness) becomes a light in the bolt's own tint
          const a = t[3]; if (a <= 0) return null;
          const c = t.map(x => x / a), l = (c[0] + c[1] + c[2]) / 3 * a, core = smooth(p.bolt[0], p.bolt[1], l), w = Math.max(core, p.haze[0] * smooth(p.haze[1], p.haze[2], l));
          return w <= 0 ? null : [0, 0, k * w, null, [0, 1, 2].map(n => c[n] + (p.tint[j][n] - c[n]) * (1 - core)).concat(1)];
        }
        return [0, 0, k, null, t];
      };
      log = { pieces: cen.map(q => q.map(Math.round)), dirs: dirs.map(d => Math.round(d / rad)) };
    } else if (o.orbit) {
      // the orbit's middle (between its opposite points) goes to the middle, the whole picture scaled
      let [cx, cy] = o.c;
      for (let it = 0; it < 12; it++) {
        const far = Array.from({ length: 360 }, (_, k) => { const th = k / 360 * TAU; let w = 0, m = 0; for (let r = o.orbit[0]; r < o.orbit[1]; r += 0.5) { const a = sample(s, cx + Math.cos(th) * r, cy + Math.sin(th) * r)[3]; if (a > 0.6) { w += a; m += a * r; } } return w > 1 ? m / w : 0; });
        let dx = 0, dy = 0, n = 0;
        for (let k = 0; k < 180; k++) { const a = far[k], b = far[k + 180]; if (!a || !b) continue; dx += Math.cos(k / 360 * TAU) * (a - b); dy += Math.sin(k / 360 * TAU) * (a - b); n++; }
        cx += dx / n; cy += dy / n;
      }
      map = (u, v) => [cx + u * o.px, cy + v * o.px, 1 - smooth(o.ext - 0.04, o.ext - 0.01, Math.hypot(u, v))];
      log = { centre: [cx, cy].map(n1) };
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
        const base = f.r0 + f.c2 * Math.cos(2 * th) + f.s2 * Math.sin(2 * th), sr = base * k, end = 1 - smooth(o.ext - (o.soft || 0.06), o.ext - 0.01, r), d = sr - base;
        if (!o.solid) return [f.x + Math.cos(th) * sr, f.y + Math.sin(th) * sr, end * (o.keep ? smooth(o.keep[0], o.keep[1], d) * (1 - smooth(o.keep[2], o.keep[3], d)) : 1)];
        // a clean band: the painted colors of its solid part, an even edge, its own light around (`glow`: alpha at the edge, reach in R)
        const dc = Math.min(o.solid, Math.max(-o.solid, d)), over = Math.max(0, Math.abs(d) - o.solid) / base * o.thick * at;
        const t = sample(s, f.x + Math.cos(th) * (base + dc), f.y + Math.sin(th) * (base + dc)), a = Math.max(0.02, t[3]);
        const w = Math.max(1 - smooth(0, 0.012, over), o.glow[0] * Math.pow(Math.max(0, 1 - over / o.glow[1]), 2));
        return w <= 0.004 ? null : [0, 0, end * w, null, [t[0] / a, t[1] / a, t[2] / a, 1]];
      };
      log = { line: [f.x, f.y, f.r0].map(n1), ellipse: [f.c2, f.s2].map(n1), points: f.used + '/' + f.of };
    }
    const { c, half, size } = paint(s, ext, map, o.flip, opaque, o.tone, o.grade, o.emit);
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
const kept = crypto.createHash('sha256').update(KEEP.looks.map(l => Object.values(data[l]).join('|')).join('|')).digest('hex');
if (kept !== KEEP.sha) { await browser.close(); throw new Error(`the pictures of ${KEEP.looks.join(', ')} changed (${kept}): hole-raster.js not written`); }
const lines = [
  '// GG-HOLE-RASTER-01 / -02: the ten painted vortices\' bitmaps (disk, heart, ring, crown; Horyzont has no crown), WebP as data: URLs',
  '// (release graph = JS/CSS only). Built by tools/build-hole-raster.mjs from ten sheets generated in ChatGPT (2026-12-02) from the',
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
