// GG-HOLE-RASTER-01: the vortices painted from the WebP bitmaps of hole-raster.js (tools/build-hole-raster.mjs): Horyzont (horizon),
// Gorący Róż (plasma), Kryształ (crystal). Compares THIS checkout with a base checkout (--base=DIR, a git worktree of origin/main).
//  - HR-1 the module: imported statically ('./hole-raster.js'), <= 255 KB (26 releases have to fit in 400 MB: qa/release.mjs L1), 11 bitmaps, every one a WebP that decodes at its meta size;
//         the header says where they come from and points at no local path
//  - HR-2 geometry, measured on the decoded bitmaps: every part's centre (black core, ring line, crown) within 1% R of the middle, the
//         ring line a circle at 1 R, nothing at the picture's border; the cached `under` sprite is opaque up to R
//  - HR-3 the arms (under + inner) trail their own spin in the cached sprite -- the measure of qa/ux3.mjs V3
//  - HR-4 fallback: with the bitmaps failing every layer of the three looks is pixel-identical to the base's; one failing picture
//         keeps its whole look on Canvas (never mixed) and leaves the other two painted
//  - HR-5 the swap: Canvas sprites before the bitmaps are decoded, none of them left in the cache afterwards, its pixel count right
//  - HR-6 color: the skin's own color = the original pictures; a rival's color turns every bitmap to that hue and keeps its lightness
//  - HR-7 the cache: the limits are the base's, a second frame paints no bitmap (stamps only), many sizes stay inside the limits
//  - HR-8 nothing else changes: ext / spin / flow / pulse of the 10 looks, and a 6 s seeded Arena round (positions, radii, scores,
//         Math.random draws) equal the base
//  - HR-9 cost (run it alone): a frame of the player + 8 rivals painted vs Canvas in the same page; the frame that rebuilds the
//         sprites after the swap; what decoding adds to the start
// Usage: node qa/holeraster1.mjs --base=DIR [--only=module,geometry,arms,fallback,swap,color,cache,same,cost]
import fs from 'node:fs';
import path from 'node:path';
import { serve, openGame, report, ROOT, OUT, isMain, frozenDateScript, QA_RANDOM } from './lib.mjs';
import { NO_BITMAPS } from './city2.mjs';

const arg = (n, d) => { const a = process.argv.find((x) => x.startsWith('--' + n + '=')); return a ? a.slice(n.length + 3) : d; };
const ONLY = arg('only', '').split(',').filter(Boolean), want = (k) => !ONLY.length || ONLY.includes(k);
const DIR = path.join(OUT, 'holeraster1');
const LOOKS = ['horizon', 'plasma', 'crystal'], OWN = { horizon: '#50F0FA', plasma: '#FF54AD', crystal: '#8ce8ff' };
const PARTS = { horizon: ['disk', 'heart', 'rim'], plasma: ['disk', 'heart', 'rim', 'crown'], crystal: ['disk', 'heart', 'rim', 'crown'] };
const LAYERS = ['under', 'inner', 'flow', 'rim', 'crown', 'ring'];

/** A served copy of a checkout whose game.js also exports the vortex internals (as __hr). */
function copyRoot(root, name) {
  const dir = path.join(DIR, name), src = fs.readFileSync(path.join(root, 'game.js'), 'utf8');
  fs.mkdirSync(dir, { recursive: true });
  for (const f of ['index.html', 'style.css', ...[...src.matchAll(/^import .* from '\.\/([\w-]+\.js)';/gm)].map(m => m[1])]) fs.copyFileSync(path.join(root, f), path.join(dir, f));
  const raster = /^const HOLE_RASTER = /m.test(src);
  fs.writeFileSync(path.join(dir, 'game.js'), src + `\nconst __hr = { Hole, holeSprite, HOLE_LOOKS, HOLE_SPRITES, HOLE_SPRITE_MAX_ENTRIES, HOLE_SPRITE_MAX_PIXELS, HOLE_SPRITE_MAX_R, BOT_COLORS, ${raster ? 'HOLE_RASTER, HOLE_RASTER_META, HOLE_RASTER_DATA,' : ''} pixels: () => holeSpritePixels, drop: () => { HOLE_SPRITES.clear(); holeSpritePixels = 0; } };\nexport { __hr };\n`);
  return dir;
}

/** Page helpers: window.hr = the internals, hrReady() waits for the three looks. */
const HELPERS = async () => {
  window.hr = (await import(document.querySelector('script[type="module"][src]').src)).__hr;
  window.hrReady = async (ms = 10000) => {
    const R = hr.HOLE_RASTER, t0 = performance.now();
    R.look('horizon');
    while (performance.now() - t0 < ms) {
      const l = Object.values(R.looks);
      if (l.length === 3 && l.every(x => x.status !== 'loading')) break;
      await new Promise(r => setTimeout(r, 10));
    }
    return Object.fromEntries(Object.entries(R.looks).map(([k, v]) => [k, v.status]));
  };
  window.hrStop = () => { const g = window.game; if (g.rafId) cancelAnimationFrame(g.rafId); g.running = false; cancelAnimationFrame(g.screenAnimRaf); g.screenAnimRaf = -1; };
};
async function open(dir, opts = {}) {
  const s = await serve({ root: dir });
  const g = await openGame(s.url, { viewport: { width: 390, height: 844 }, mobile: true, ...opts });
  await g.page.evaluate(HELPERS);
  g.close = async () => { await g.browser.close(); s.server.close(); };
  return g;
}

async function moduleChecks(dir) {
  const out = [], file = path.join(ROOT, 'hole-raster.js'), src = fs.readFileSync(file, 'utf8'), game = fs.readFileSync(path.join(ROOT, 'game.js'), 'utf8');
  const kb = fs.statSync(file).size / 1024;
  out.push(report('HR-1 game.js imports the vortex bitmaps statically from ./hole-raster.js; the module is <= 255 KB', /^import \{ HOLE_RASTER_META, HOLE_RASTER_DATA \} from '\.\/hole-raster\.js';\r?$/m.test(game) && kb <= 255, kb.toFixed(0) + ' KB'));
  const g = await open(dir);
  const r = await g.page.evaluate(async () => {
    const res = {};
    for (const [l, ps] of Object.entries(hr.HOLE_RASTER_DATA)) for (const [p, u] of Object.entries(ps)) { const im = new Image(); im.src = u; await im.decode(); res[l + '/' + p] = [im.naturalWidth, im.naturalHeight, hr.HOLE_RASTER_META.half[l][p] * 2, u.startsWith('data:image/webp;base64,')]; }
    return res;
  });
  const names = LOOKS.flatMap(l => PARTS[l].map(p => l + '/' + p)).sort();
  out.push(report('HR-1 11 bitmaps (3 disks, 3 hearts, 3 rings, 2 crowns), each a WebP that decodes at its meta size', Object.keys(r).sort().join() === names.join() && Object.values(r).every(v => v[0] === v[2] && v[1] === v[2] && v[3]), JSON.stringify(Object.fromEntries(Object.entries(r).map(([k, v]) => [k, v[0]])))));
  const tool = fs.readFileSync(path.join(ROOT, 'tools', 'build-hole-raster.mjs'), 'utf8');
  out.push(report('HR-1 the module and the build tool say where the pictures come from and point at no local path', [src.slice(0, 900), tool.slice(0, 1200)].every(t => /ChatGPT \(2026-12-02\)/.test(t)) && ![src.slice(0, 2000), tool].some(t => /koordynacja|[A-Z]:[\\/]/.test(t))));
  out.push(report('HR-1 no runtime errors, no outside request', !g.errors.length && !g.external.length, g.errors.concat(g.external).slice(0, 2).join(' | ')));
  await g.close();
  return out;
}

async function geometryChecks(dir) {
  const out = [], g = await open(dir);
  const r = await g.page.evaluate(async () => {
    await hrReady();
    const TAU = Math.PI * 2, M = hr.HOLE_RASTER_META, R = M.r;
    const load = async (u) => { const im = new Image(); im.src = u; await im.decode(); const c = document.createElement('canvas'); c.width = c.height = im.naturalWidth; const x = c.getContext('2d'); x.drawImage(im, 0, 0); return { d: x.getImageData(0, 0, c.width, c.height).data, w: c.width }; };
    const at = (p, x, y) => { x = Math.min(p.w - 1, Math.max(0, Math.round(x - 0.5))); y = Math.min(p.w - 1, Math.max(0, Math.round(y - 0.5))); const i = (y * p.w + x) * 4, a = p.d[i + 3] / 255; return [(0.3 * p.d[i] + 0.59 * p.d[i + 1] + 0.11 * p.d[i + 2]) * a, a]; };
    // r(th) = r0 + a cos + b sin, outliers dropped
    const fit = (pts, cut) => { let use = pts, s; for (let k = 0; k < 6; k++) { const n = use.length; const r0 = use.reduce((t, q) => t + q[1], 0) / n; let a = 0, b = 0; for (const [th, v] of use) { a += (v - r0) * Math.cos(th) * 2 / n; b += (v - r0) * Math.sin(th) * 2 / n; } s = { r0, a, b, n }; const nx = pts.filter(([th, v]) => Math.abs(v - r0 - a * Math.cos(th) - b * Math.sin(th)) <= cut); if (nx.length < pts.length * 0.4) break; use = nx; } return s; };
    const core = (p, thr, max) => { let c = [p.w / 2, p.w / 2], f; for (let it = 0; it < 4; it++) { const pts = []; for (let k = 0; k < 360; k++) { const th = k / 360 * TAU; for (let q = 3; q < max; q += 0.5) if (at(p, c[0] + Math.cos(th) * q, c[1] + Math.sin(th) * q)[0] > thr) { pts.push([th, q]); break; } } f = fit(pts, Math.max(4, max * 0.08)); c = [c[0] + f.a, c[1] + f.b]; } return { off: Math.hypot(c[0] - p.w / 2, c[1] - p.w / 2) / R, r: f.r0 / R }; };
    const line = (p, r1, r2, light) => { const pts = []; for (let k = 0; k < 720; k++) { const th = k / 720 * TAU; let w = 0, m = 0; for (let q = r1 * R; q < r2 * R; q += 0.5) { const v = at(p, p.w / 2 + Math.cos(th) * q, p.w / 2 + Math.sin(th) * q), t = light ? Math.pow(v[0] / 255, 4) : v[1] > 0.6 ? v[1] : 0; w += t; m += t * q; } if (w > 0.4) pts.push([th, m / w]); } const f = fit(pts, 0.06 * R); let c2 = 0, s2 = 0; for (const [th, v] of pts) { c2 += (v - f.r0) * Math.cos(2 * th) * 2 / pts.length; s2 += (v - f.r0) * Math.sin(2 * th) * 2 / pts.length; } return { off: Math.hypot(f.a, f.b) / R, r: f.r0 / R, oval: Math.hypot(c2, s2) / R, pts: pts.length }; };
    const border = (p) => { let m = 0; for (let i = 0; i < p.w; i++) for (const k of [i, (p.w - 1) * p.w + i, i * p.w, i * p.w + p.w - 1]) m = Math.max(m, p.d[k * 4 + 3]); return m; };
    const res = {}, under = {};
    for (const [l, ps] of Object.entries(hr.HOLE_RASTER_DATA)) {
      const P = {}; for (const k of Object.keys(ps)) P[k] = await load(ps[k]);
      const thr = { horizon: [24, 30], plasma: [24, 30], crystal: [40, 60] }[l], mx = { horizon: [122, 120 * 192 / 191], plasma: [115, 103], crystal: [115, 126] }[l];
      res[l] = { disk: core(P.disk, thr[0], mx[0]), heart: core(P.heart, thr[1], mx[1]), rim: line(P.rim, 0.78, 1.18, l === 'horizon'), border: Math.max(...Object.entries(P).filter(([k]) => k !== 'disk').map(([, p]) => border(p))) };
      if (P.crown) { // Róż: the arcs' centre line; Kryształ: the 8 shards' centres (each shard counts once, whatever its size)
        const sh = Array.from({ length: 8 }, () => [0, 0, 0]);
        for (let i = 0; i < P.crown.w ** 2; i++) if (P.crown.d[i * 4 + 3] > 200) { const x = i % P.crown.w + 0.5 - P.crown.w / 2, y = Math.floor(i / P.crown.w) + 0.5 - P.crown.w / 2, q = sh[((Math.round(Math.atan2(y, x) / TAU * 8) % 8) + 8) % 8]; q[0] += x; q[1] += y; q[2]++; }
        const cs = sh.map(q => [q[0] / q[2], q[1] / q[2]]), rs = cs.map(q => Math.hypot(...q) / R);
        res[l].crown = l === 'plasma' ? line(P.crown, 1.05, 1.36, false) : { off: Math.hypot(cs.reduce((t, q) => t + q[0], 0) / 8, cs.reduce((t, q) => t + q[1], 0) / 8) / R, spread: Math.max(...rs) - Math.min(...rs) };
      }
      for (const col of [l === 'horizon' ? '#50F0FA' : l === 'plasma' ? '#FF54AD' : '#8ce8ff', '#46D99A']) {
        const s = hr.holeSprite(l, 'under', col, 90), x = s.canvas.getContext('2d').getImageData(0, 0, s.canvas.width, s.canvas.height).data;
        let min = 255; for (let i = 0; i < s.canvas.width ** 2; i++) if (Math.hypot(i % s.canvas.width + 0.5 - s.half, Math.floor(i / s.canvas.width) + 0.5 - s.half) < s.r - 1.2) min = Math.min(min, x[i * 4 + 3]);
        under[l + col] = min;
      }
    }
    return { res, under };
  });
  const rows = Object.entries(r.res), f = (v) => +(v * 100).toFixed(2);
  const offs = Object.fromEntries(rows.flatMap(([l, v]) => ['disk', 'heart', 'rim', 'crown'].filter(k => v[k]).map(k => [l + '/' + k, f(v[k].off)])));
  out.push(report('HR-2 every part sits on the middle: black core / ring line / crown within 1% R', Object.values(offs).every(v => v <= 1) && Object.keys(offs).length === 11, '% of R: ' + JSON.stringify(offs)));
  out.push(report('HR-2 the ring line is a circle at 1 R (radius within 1.5%, oval <= 0.5%) and the black core is there', rows.every(([, v]) => Math.abs(v.rim.r - 1) <= 0.015 && v.rim.oval <= 0.005 && v.heart.r > 0.2 && v.heart.r < 0.42), JSON.stringify(rows.map(([l, v]) => [l, 'ring ' + v.rim.r.toFixed(3), 'oval ' + f(v.rim.oval) + '%', 'core ' + v.heart.r.toFixed(2)]))));
  out.push(report('HR-2 nothing is cut at a picture\'s border (heart, ring, crown: alpha 0 there) and the `under` sprite is opaque up to R', rows.every(([, v]) => v.border === 0) && Object.values(r.under).every(v => v === 255), JSON.stringify({ border: rows.map(([l, v]) => l + ' ' + v.border), under: r.under })));
  await g.close();
  return out;
}

async function armChecks(dir) {
  const out = [], g = await open(dir);
  const r = await g.page.evaluate(async (OWN) => {
    const st = await hrReady(), res = [];
    // (qa/ux3.mjs V3's measure: the shift of the brightness pattern between two radii)
    const pitch = (d, w, R, r1, r2) => {
      const N = 360, prof = (rr) => { const p = new Float64Array(N); for (let k = 0; k < N; k++) { const a = k / N * Math.PI * 2, x = Math.round(w / 2 + Math.cos(a) * rr), y = Math.round(w / 2 + Math.sin(a) * rr), i = (y * w + x) * 4; p[k] = (d[i] + d[i + 1] + d[i + 2]) * d[i + 3] / 255; } let m = 0; p.forEach(v => m += v); m /= N; return p.map(v => v - m); };
      const a = prof(R * r1), b = prof(R * r2); let best = 0, bv = -Infinity, e = 0, f = 0; a.forEach(v => e += v * v); b.forEach(v => f += v * v);
      for (let s = -45; s <= 45; s++) { let v = 0; for (let k = 0; k < N; k++) v += a[k] * b[(k + s + N) % N]; if (v > bv) { bv = v; best = s; } }
      return { shift: best, strength: +(bv / Math.sqrt(e * f)).toFixed(2) };
    };
    for (const [style, col] of Object.entries(OWN)) for (const layer of ['under', 'inner']) {
      const s = hr.holeSprite(style, layer, col, 90), d = s.canvas.getContext('2d').getImageData(0, 0, s.canvas.width, s.canvas.height).data;
      const p = pitch(d, s.canvas.width, s.r, ...(layer === 'inner' ? [0.42, 0.52] : [0.62, 0.74]));
      res.push({ k: style + '|' + layer, spin: hr.HOLE_LOOKS[style].spin[layer === 'under' ? 0 : 1], ...p });
    }
    return { st, res };
  }, OWN);
  out.push(report('HR-3 every arm layer (under + inner of the three looks) trails its own spin (shift x spin < 0, a clear pattern)', Object.values(r.st).every(v => v === 'ready') && r.res.length === 6 && r.res.every(x => x.shift * x.spin < 0 && Math.abs(x.shift) >= 3 && x.strength >= 0.3), JSON.stringify(r.res)));
  await g.close();
  return out;
}

const GRAB = async ({ LOOKS, LAYERS, OWN }) => {
  const out = {};
  for (const l of LOOKS) for (const layer of LAYERS) for (const col of [OWN[l], '#46D99A']) { if ((layer === 'crown') && !hr.HOLE_LOOKS[l].crown) continue; for (const r of [20, 90]) out[[l, layer, col, r].join('|')] = hr.holeSprite(l, layer, col, r).canvas.toDataURL(); }
  return out;
};
async function fallbackChecks(dir, baseDir) {
  const out = [];
  const b = await open(baseDir, { initScript: NO_BITMAPS }), c = await open(dir, { initScript: NO_BITMAPS });
  const st = await c.page.evaluate(() => hrReady());
  const A = await b.page.evaluate(GRAB, { LOOKS, LAYERS, OWN }), B = await c.page.evaluate(GRAB, { LOOKS, LAYERS, OWN });
  const diff = Object.keys(A).filter(k => A[k] !== B[k]);
  out.push(report('HR-4 the bitmaps failing to decode: every layer of the three looks (own color and a rival\'s, two sizes) is pixel-identical to the base, no runtime errors', Object.values(st).every(v => v === 'failed') && Object.keys(A).length >= 60 && Object.keys(A).length === Object.keys(B).length && !diff.length && !c.errors.length, `${Object.keys(A).length} sprites ${JSON.stringify(st)} ${diff.slice(0, 3).join(' ')} ${c.errors.slice(0, 2).join(' | ')}`));
  await b.close(); await c.close();
  // one picture of one look fails: that look stays whole Canvas, the others are painted
  const tail = /crystal: \{[^}]*crown: '([^']+)'/.exec(fs.readFileSync(path.join(ROOT, 'hole-raster.js'), 'utf8'))[1].slice(-40);
  const one = await open(dir, { initScript: `(() => { const d = HTMLImageElement.prototype.decode; HTMLImageElement.prototype.decode = function () { return this.src.endsWith(${JSON.stringify(tail)}) ? Promise.reject(new Error('qa')) : d.call(this); }; })();` });
  const st1 = await one.page.evaluate(() => hrReady()), C = await one.page.evaluate(GRAB, { LOOKS, LAYERS, OWN });
  const mixed = Object.keys(C).filter(k => !/\|flow\|/.test(k) && (k.startsWith('crystal') ? C[k] !== A[k] : C[k] === A[k]));
  out.push(report('HR-4 one failing picture (the Kryształ crown) keeps the whole Kryształ on Canvas -- no look is ever half painted -- and leaves Horyzont and Gorący Róż painted', st1.crystal === 'failed' && st1.horizon === 'ready' && st1.plasma === 'ready' && !mixed.length && !one.errors.length, JSON.stringify(st1) + ' ' + mixed.slice(0, 3).join(' ')));
  await one.close();
  return out;
}

async function swapChecks(dir) {
  const out = [];
  // decode() held back until the test lets it go
  const g = await open(dir, { initScript: `(() => { const d = HTMLImageElement.prototype.decode; let go; window.__gate = new Promise(r => { go = r; }); window.__go = go; HTMLImageElement.prototype.decode = function () { return window.__gate.then(() => d.call(this)); }; })();` });
  const r = await g.page.evaluate(async (OWN) => {
    hrStop();
    hr.HOLE_RASTER.look('horizon');
    await new Promise(x => setTimeout(x, 900));
    const take = () => Object.fromEntries(Object.entries(OWN).flatMap(([l, col]) => ['under', 'inner', 'flow', 'ring'].map(k => [l + '|' + k, hr.holeSprite(l, k, col, 60).canvas])));
    const before = take(), canvases = new Set(Object.values(before)), st0 = Object.values(hr.HOLE_RASTER.looks).map(l => l.status);
    hr.holeSprite('tech', 'under', '#50F0FA', 60);
    const sum = () => [...hr.HOLE_SPRITES.values()].reduce((s, q) => s + q.canvas.width ** 2, 0);
    window.__go();
    const st = await hrReady();
    const left = [...hr.HOLE_SPRITES].filter(([k, s]) => canvases.has(s.canvas)).map(([k]) => k), tech = [...hr.HOLE_SPRITES.keys()].some(k => k.startsWith('tech|')), px = [hr.pixels(), sum()];
    const after = take();
    const changed = Object.keys(before).filter(k => before[k].toDataURL() !== after[k].toDataURL());
    return { st0, st, left, tech, px, px2: [hr.pixels(), sum()], changed };
  }, OWN);
  out.push(report('HR-5 the swap: Canvas until decoded; then no old sprite of a painted look is left, the other looks\' sprites stay, the pixel count is exact, every painted layer is the bitmap one (flow stays Canvas)', r.st0.every(s => s === 'loading') && Object.values(r.st).every(s => s === 'ready') && !r.left.length && r.tech && r.px[0] === r.px[1] && r.px2[0] === r.px2[1] && r.changed.length === 9 && !r.changed.some(k => /flow/.test(k)), JSON.stringify(r)));
  await g.close();
  return out;
}

async function colorChecks(dir) {
  const out = [], g = await open(dir);
  const r = await g.page.evaluate(async (OWN) => {
    await hrReady();
    const hue = (R, G, B) => { const M = Math.max(R, G, B), m = Math.min(R, G, B), d = M - m; if (d < 24) return null; const h = M === R ? ((G - B) / d) % 6 : M === G ? (B - R) / d + 2 : (R - G) / d + 4; return (h * 60 + 360) % 360; };
    const px = (s) => s.canvas.getContext('2d').getImageData(0, 0, s.canvas.width, s.canvas.height).data;
    const rgb = (c) => [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16)), res = [], own = {};
    for (const l of ['plasma', 'crystal']) {
      for (const col of hr.BOT_COLORS) for (const layer of ['under', 'inner', 'rim', 'crown']) {
        const a = px(hr.holeSprite(l, layer, OWN[l], 80)), b = px(hr.holeSprite(l, layer, col, 80)), H = hue(...rgb(col));
        // the share of colored pixels within 25 deg of the rival's hue; lightness: mean |difference| against the original
        let n = 0, ok = 0, dl = 0, m = 0;
        for (let i = 0; i < b.length; i += 4) { if (b[i + 3] < 160) continue; const h = hue(b[i], b[i + 1], b[i + 2]); if (h != null) { n++; if (Math.abs(((h - H + 540) % 360) - 180) <= 25) ok++; } if (a[i + 3] >= 160) { m++; dl += Math.abs(0.3 * (a[i] - b[i]) + 0.59 * (a[i + 1] - b[i + 1]) + 0.11 * (a[i + 2] - b[i + 2])); } }
        if (col.toLowerCase() !== OWN[l].toLowerCase()) res.push({ k: [l, layer, col].join(' '), hue: +(ok / n).toFixed(3), light: +(dl / m).toFixed(1) });
      }
      // own color: exactly the bitmap drawn into the sprite (violet and cyan of Gorący Róż survive)
      const d = px(hr.holeSprite(l, 'crown', OWN[l], 80)), hs = new Set(); for (let i = 0; i < d.length; i += 4) if (d[i + 3] > 200) { const h = hue(d[i], d[i + 1], d[i + 2]); if (h != null) hs.add(Math.round(h / 60)); }
      own[l] = [...hs];
    }
    const upper = hr.holeSprite('crystal', 'inner', '#8CE8FF', 80).canvas.toDataURL() === hr.holeSprite('crystal', 'inner', '#8ce8ff', 80).canvas.toDataURL();
    return { res, own, upper };
  }, OWN);
  const worst = (k, f) => r.res.slice().sort(f)[0];
  out.push(report('HR-6 a rival\'s color: in every painted layer of plasma and crystal, for every bot color, >= 95% of the colored pixels have that hue (+-25 deg) and the lightness stays (mean difference <= 14 of 255)', r.res.length >= 40 && r.res.every(x => x.hue >= 0.95 && x.light <= 14), 'worst ' + JSON.stringify([worst('hue', (a, b) => a.hue - b.hue), worst('light', (a, b) => b.light - a.light)])));
  out.push(report('HR-6 the skin\'s own color keeps the original pictures (Gorący Róż: pink and cyan arcs in the crown; any letter case)', r.own.plasma.includes(3) && r.own.plasma.includes(5) && r.upper, JSON.stringify(r.own)));
  await g.close();
  return out;
}

async function cacheChecks(dir, baseDir) {
  const out = [], g = await open(dir), b = await open(baseDir);
  const lim = () => [hr.HOLE_SPRITE_MAX_ENTRIES, hr.HOLE_SPRITE_MAX_PIXELS, hr.HOLE_SPRITE_MAX_R];
  const L = [await g.page.evaluate(lim), await b.page.evaluate(lim)];
  const r = await g.page.evaluate(async () => {
    await hrReady(); hrStop();
    const cv = document.createElement('canvas'); cv.width = cv.height = 900; const c = cv.getContext('2d');
    const holes = ['rainbow', 'pink', 'krysztal'].map(s => { const h = new hr.Hole('', 300, 300, true); h.skin = s; return h; });
    for (const st of ['plasma', 'crystal']) for (const col of hr.BOT_COLORS) { const h = new hr.Hole('', 500, 500, false); h.skin = 'custom'; h.edgeColor = col; h.styleOverride = st; holes.push(h); }
    holes.forEach(h => { h.radius = 60; });
    let stamps = 0; const o = hr.HOLE_RASTER.stamp; hr.HOLE_RASTER.stamp = function (...a) { stamps++; return o.apply(this, a); };
    holes.forEach(h => h.draw(c, 5)); const first = stamps; stamps = 0;
    for (let k = 1; k <= 20; k++) holes.forEach(h => h.draw(c, 5 + k / 60)); const again = stamps;
    let maxN = 0, maxP = 0;
    for (let rr = 10; rr <= 320; rr *= 1.06) { holes.forEach(h => { h.radius = rr; h.draw(c, 6); }); maxN = Math.max(maxN, hr.HOLE_SPRITES.size); maxP = Math.max(maxP, hr.pixels()); }
    return { first, again, maxN, maxP, scratch: hr.HOLE_RASTER.scratch.width };
  });
  out.push(report('HR-7 the sprite cache limits are the base\'s; after the first frame 20 more frames of 15 painted vortices paint no bitmap (stamps only); growing from 10 to 320 px stays inside the limits', JSON.stringify(L[0]) === JSON.stringify(L[1]) && r.first >= 30 && r.again === 0 && r.maxN <= L[0][0] && r.maxP <= L[0][1], JSON.stringify({ limits: L[0], ...r })));
  await g.close(); await b.close();
  return out;
}

async function sameChecks(dir, baseDir) {
  const out = [];
  const round = async (d, extra) => {
    const g = await open(d, { initScript: frozenDateScript('2026-12-02T10:00:00Z') + QA_RANDOM + (extra || '') });
    const r = await g.page.evaluate(async () => {
      const g = window.game, hash = [];
      if (hr.HOLE_RASTER) await hrReady();
      const data = JSON.stringify(Object.entries(hr.HOLE_LOOKS).map(([k, l]) => [k, l.ext, l.spin, l.flow, l.flowCol, l.pulse, l.core]));
      window.__qaSeedRandom(11); hrStop();
      const T0 = 900000; let now = T0; performance.now = () => now;
      g.startRound({ seed: 777 }); hrStop();
      g.player.skin = 'pink';
      for (let k = 0; k < 360; k++) { now += 1000 / 60; g.update(1 / 60); if (k % 30 === 0) { g.render(now / 1000); hash.push([g.player, ...g.bots].map(h => [h.name, h.x.toFixed(4), h.y.toFixed(4), h.radius.toFixed(5), h.score].join())); } }
      return { data, hash: JSON.stringify(hash), objects: g.objects.length, calls: window.__qaRandomCalls, styles: g.bots.map(b => b.holeStyle()) };
    });
    const errors = g.errors.slice(); await g.close();
    return { ...r, errors };
  };
  const A = await round(baseDir), B = await round(dir), C = await round(dir, NO_BITMAPS);
  out.push(report('HR-8 ext / spin / flow / pulse of the 10 looks equal the base', A.data === B.data && A.data.length > 200));
  out.push(report('HR-8 a 6 s seeded Arena round (positions, radii, scores of you + rivals every 0.5 s, object count, Math.random draws) equals the base -- painted and with the bitmaps failing', A.hash === B.hash && A.hash === C.hash && A.calls === B.calls && A.calls === C.calls && A.objects === B.objects && A.calls > 0 && !B.errors.length && !C.errors.length, JSON.stringify({ calls: [A.calls, B.calls, C.calls], objects: A.objects, styles: B.styles, errors: B.errors.concat(C.errors).slice(0, 2) })));
  return out;
}

async function costChecks(dir, baseDir) {
  const out = [], rows = [];
  for (const [w, h, dsf, rp, rb] of [[390, 844, 3, 34, 26], [390, 844, 3, 110, 60], [1366, 768, 1, 110, 60]]) {
    const g = await open(dir, { viewport: { width: w, height: h }, mobile: w < 600, deviceScaleFactor: dsf });
    rows.push(await g.page.evaluate(async ({ w, h, dsf, rp, rb }) => {
      await hrReady(); hrStop();
      const cv = document.createElement('canvas'); cv.width = w * dsf; cv.height = h * dsf; const c = cv.getContext('2d'); c.scale(dsf, dsf);
      const p = new hr.Hole('', w / 2, h / 2, true); p.skin = 'pink'; p.radius = rp;
      const bots = Array.from({ length: 8 }, (_, i) => { const b = new hr.Hole('', w / 2 + Math.cos(i) * w * 0.35, h / 2 + Math.sin(i) * h * 0.35, false); b.skin = 'custom'; b.edgeColor = hr.BOT_COLORS[i % 6]; b.styleOverride = i % 2 ? 'crystal' : 'plasma'; b.radius = rb; return b; });
      const frame = (t) => { c.clearRect(0, 0, w, h); p.draw(c, t); bots.forEach(b => b.draw(c, t)); c.getImageData(0, 0, 1, 1); };
      // (the cache emptied with its pixel counter: cleared alone, the counter keeps growing past the limit and every frame repaints
      // every sprite -- `built` proves the measured frames only stamp)
      const keys = () => [...hr.HOLE_SPRITES.values()].map(q => q.canvas); let built = 0;
      const R = hr.HOLE_RASTER, real = R.look, canvasLook = (s) => hr.HOLE_LOOKS[s];
      const med = (a) => a.slice().sort((x, y) => x - y)[a.length >> 1];
      const T = { painted: [], canvas: [] }, build = { painted: [], canvas: [] };
      for (let rep = 0; rep < 6; rep++) for (const k of rep % 2 ? ['canvas', 'painted'] : ['painted', 'canvas']) {
        R.look = k === 'painted' ? real : canvasLook; hr.drop();
        const t0 = performance.now(); frame(1); build[k].push(performance.now() - t0);
        for (let i = 0; i < 12; i++) frame(1 + i / 60);
        const had = new Set(keys());
        for (let i = 0; i < 60; i++) { const a = performance.now(); frame(2 + i / 60); T[k].push(performance.now() - a); }
        built += keys().filter(q => !had.has(q)).length;
      }
      R.look = real;
      return { view: `${w}x${h}@${dsf} r${rp}`, painted: +med(T.painted).toFixed(2), canvas: +med(T.canvas).toFixed(2), buildPainted: +med(build.painted).toFixed(1), buildCanvas: +med(build.canvas).toFixed(1), n: T.painted.length, built };
    }, { w, h, dsf, rp, rb }));
    await g.close();
  }
  out.push(report('HR-9 frame cost (you + 8 rivals, all painted): painted <= Canvas x 1.15 + 0.3 ms in every view; rebuilding all their sprites at once (the swap, a new zoom) <= the Canvas rebuild x 1.5 + 8 ms', rows.every(r => r.n >= 300 && r.built === 0 && r.painted <= r.canvas * 1.15 + 0.3 && r.buildPainted <= r.buildCanvas * 1.5 + 8), JSON.stringify(rows)));
  // the start: base vs candidate, alternating, the time until the game is up (median of 7) and what the bitmaps' decoding does after it
  const boot = async (d) => { const s = await serve({ root: d }); const t0 = Date.now(); const g = await openGame(s.url, { viewport: { width: 390, height: 844 }, mobile: true }); const r = await g.page.evaluate(() => ({ up: performance.getEntriesByType('navigation')[0].loadEventEnd, long: 0 })); await g.browser.close(); s.server.close(); return { up: r.up, all: Date.now() - t0 }; };
  const A = [], B = []; for (let i = 0; i < 7; i++) { for (const k of i % 2 ? ['b', 'a'] : ['a', 'b']) (k === 'a' ? A : B).push(await boot(k === 'a' ? baseDir : dir)); }
  const m = (l) => Math.round(l.map(x => x.up).sort((x, y) => x - y)[3]);
  const g = await open(dir);
  const dec = await g.page.evaluate(async () => { hrStop(); hr.HOLE_RASTER.looks = {}; const t0 = performance.now(); let gap = 0, last = t0, on = true; const tick = () => { const n = performance.now(); gap = Math.max(gap, n - last); last = n; if (on) setTimeout(tick, 0); }; tick(); hr.HOLE_RASTER.start('horizon'); const t1 = performance.now(); await hrReady(); on = false; return { startCall: +(t1 - t0).toFixed(1), allReady: Math.round(performance.now() - t0), longestGap: Math.round(gap) }; });
  await g.close();
  out.push(report('HR-9 the start: load time of the candidate within 150 ms of the base (median of 7, alternating, same machine); decoding the three looks holds the page for <= 60 ms at a time', m(B) - m(A) <= 150 && dec.longestGap <= 60, JSON.stringify({ baseMs: m(A), candidateMs: m(B), base: A.map(x => Math.round(x.up)), cand: B.map(x => Math.round(x.up)), decode: dec })));
  return out;
}

export async function runHoleRaster1Checks(baseRoot) {
  const out = [], dir = copyRoot(ROOT, 'cand'), baseDir = copyRoot(baseRoot, 'base');
  if (want('module')) out.push(...await moduleChecks(dir));
  if (want('geometry')) out.push(...await geometryChecks(dir));
  if (want('arms')) out.push(...await armChecks(dir));
  if (want('fallback')) out.push(...await fallbackChecks(dir, baseDir));
  if (want('swap')) out.push(...await swapChecks(dir));
  if (want('color')) out.push(...await colorChecks(dir));
  if (want('cache')) out.push(...await cacheChecks(dir, baseDir));
  if (want('same')) out.push(...await sameChecks(dir, baseDir));
  if (want('cost')) out.push(...await costChecks(dir, baseDir));
  return out;
}

if (isMain(import.meta.url)) {
  if (!arg('base', '')) { console.error('usage: node qa/holeraster1.mjs --base=DIR [--only=...]'); process.exit(2); }
  const res = await runHoleRaster1Checks(path.resolve(arg('base', '')));
  const failed = res.filter(r => !r.ok);
  console.log(`\n${res.length - failed.length}/${res.length} GG-HOLE-RASTER-01 checks passed`);
  process.exit(failed.length || !res.length ? 1 : 0);
}
