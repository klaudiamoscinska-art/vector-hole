// GG-HOLE-RASTER-01 / -02: the ten vortices painted from the WebP bitmaps of hole-raster.js (tools/build-hole-raster.mjs). Compares THIS checkout with a base checkout (--base=DIR, a git worktree of origin/main).
//  - HR-1 the module: imported statically ('./hole-raster.js'), <= 850 KB (26 releases have to fit in 600 MB: qa/release.mjs L1), 39 bitmaps, every one a WebP that decodes at its meta size, the 11 of -01 byte for byte the base's;
//         the header says where they come from and points at no local path
//  - HR-2 geometry, measured on the decoded bitmaps: every part's centre (black core, ring line, crown) within 1% R of the middle, the
//         ring line a circle at 1 R, Złoto's flames grow out of the ring, nothing at the picture's border; the cached `under` sprite is opaque up to R
//  - HR-3 the arms (under + inner) trail their own spin in the cached sprite -- the measure of qa/ux3.mjs V3
//  - HR-4 fallback: with the bitmaps failing every layer of the ten looks is pixel-identical to the base's; one failing picture
//         keeps its whole look on Canvas (never mixed) and leaves the others painted
//  - HR-5 the swap: Canvas sprites before the bitmaps are decoded, none of them left in the cache afterwards, its pixel count right
//  - HR-6 color: the skin's own color = the original pictures; a rival's color turns every bitmap to that hue and keeps its lightness; the many-colored
//         looks (Horyzont, Biała Plazma, Aurora, Pryzmat) are never recolored
//  - HR-7 the cache: the limits are the base's, a second frame paints no bitmap (stamps only), many sizes stay inside the limits
//  - HR-8 nothing else changes: ext / spin / flow / pulse of the 10 looks, and a 6 s seeded Arena round (positions, radii, scores,
//         Math.random draws) equal the base
//  - HR-10 decoding on demand: the player's and the rivals' looks; the rest only when drawn
//  - HR-9 cost (run it alone): a frame of the player + 8 rivals painted vs Canvas in the same page; the frame that rebuilds the
//         sprites after the swap; what decoding adds to the start
// Usage: node qa/holeraster1.mjs --base=DIR [--only=module,geometry,arms,fallback,swap,demand,color,cache,same,cost]
import fs from 'node:fs';
import path from 'node:path';
import { serve, openGame, report, ROOT, OUT, isMain, frozenDateScript, QA_RANDOM } from './lib.mjs';
import { NO_BITMAPS } from './city2.mjs';

const arg = (n, d) => { const a = process.argv.find((x) => x.startsWith('--' + n + '=')); return a ? a.slice(n.length + 3) : d; };
const ONLY = arg('only', '').split(',').filter(Boolean), want = (k) => !ONLY.length || ONLY.includes(k);
const DIR = path.join(OUT, 'holeraster1');
// the color each look is drawn in as the player's skin (Hole.lookOf(): Pryzmat has none)
const OWN = { horizon: '#50F0FA', tech: '#50F0FA', plasma: '#FF54AD', toxic: '#46D99A', galaxy: '#9875FF', sun: '#EFCB63', storm: '#ffffff', aurora: '#7cffcb', crystal: '#8ce8ff', prism: '' };
const LOOKS = Object.keys(OWN), FIRST = ['horizon', 'plasma', 'crystal'], FIXED = ['horizon', 'storm', 'aurora', 'prism'];
const PARTS = Object.fromEntries(LOOKS.map(l => [l, l === 'horizon' ? ['disk', 'heart', 'rim'] : ['disk', 'heart', 'rim', 'crown']]));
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

/** Page helpers: window.hr = the internals, hrReady() asks for every look and waits for them. */
const HELPERS = async () => {
  window.hr = (await import(document.querySelector('script[type="module"][src]').src)).__hr;
  window.hrReady = async (ms = 10000) => {
    const R = hr.HOLE_RASTER, t0 = performance.now();
    const all = Object.keys(hr.HOLE_LOOKS);
    for (const k of all) R.look(k);
    while (performance.now() - t0 < ms) {
      if (all.every(k => R.looks[k] && R.looks[k].status !== 'loading')) break;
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

async function moduleChecks(dir, baseRoot) {
  const out = [], file = path.join(ROOT, 'hole-raster.js'), src = fs.readFileSync(file, 'utf8'), game = fs.readFileSync(path.join(ROOT, 'game.js'), 'utf8');
  const kb = fs.statSync(file).size / 1024;
  out.push(report('HR-1 game.js imports the vortex bitmaps statically from ./hole-raster.js; the module is <= 850 KB (ten looks; 255 KB was the limit for three while 26 releases had to fit in 400 MB)', /^import \{ HOLE_RASTER_META, HOLE_RASTER_DATA \} from '\.\/hole-raster\.js';\r?$/m.test(game) && kb <= 850, kb.toFixed(0) + ' KB'));
  const g = await open(dir);
  const r = await g.page.evaluate(async () => {
    const res = {};
    for (const [l, ps] of Object.entries(hr.HOLE_RASTER_DATA)) for (const [p, u] of Object.entries(ps)) { const im = new Image(); im.src = u; await im.decode(); res[l + '/' + p] = [im.naturalWidth, im.naturalHeight, hr.HOLE_RASTER_META.half[l][p] * 2, u.startsWith('data:image/webp;base64,')]; }
    return res;
  });
  const names = LOOKS.flatMap(l => PARTS[l].map(p => l + '/' + p)).sort();
  const baseSrc = fs.readFileSync(path.join(baseRoot, 'hole-raster.js'), 'utf8'), pics = (t, l) => [...(new RegExp('^  ' + l + ': \\{\\r?\\n([^}]*)\\}', 'm').exec(t) || ['', ''])[1].matchAll(/(\w+): '(data:[^']+)'/g)].map(m => m[1] + m[2]).join('|');
  const kept = FIRST.map(l => [l, pics(src, l), pics(baseSrc, l)]);
  out.push(report('HR-1 the 11 bitmaps of GG-HOLE-RASTER-01 (Horyzont, Gorący Róż, Kryształ) are byte for byte the base\'s', kept.every(([, a, b]) => a.length > 20000 && a === b), JSON.stringify(kept.map(([l, a, b]) => [l, a.length, b.length]))));
  out.push(report('HR-1 39 bitmaps (10 disks, 10 hearts, 10 rings, 9 crowns), each a WebP that decodes at its meta size', Object.keys(r).sort().join() === names.join() && Object.values(r).every(v => v[0] === v[2] && v[1] === v[2] && v[3]), JSON.stringify(Object.fromEntries(Object.entries(r).map(([k, v]) => [k, v[0]])))));
  const tool = fs.readFileSync(path.join(ROOT, 'tools', 'build-hole-raster.mjs'), 'utf8');
  out.push(report('HR-1 the module and the build tool say where the pictures come from and point at no local path', [src.slice(0, 900), tool.slice(0, 1200)].every(t => /ChatGPT \(2026-12-02\)/.test(t)) && ![src.slice(0, 2000), tool].some(t => /koordynacja|[A-Z]:[\\/]/.test(t))));
  out.push(report('HR-1 no runtime errors, no outside request', !g.errors.length && !g.external.length, g.errors.concat(g.external).slice(0, 2).join(' | ')));
  await g.close();
  return out;
}

async function geometryChecks(dir) {
  const out = [], g = await open(dir);
  const r = await g.page.evaluate(async (OWN) => {
    await hrReady();
    const TAU = Math.PI * 2, M = hr.HOLE_RASTER_META, R = M.r;
    const load = async (u) => { const im = new Image(); im.src = u; await im.decode(); const c = document.createElement('canvas'); c.width = c.height = im.naturalWidth; const x = c.getContext('2d'); x.drawImage(im, 0, 0); return { d: x.getImageData(0, 0, c.width, c.height).data, w: c.width }; };
    const at = (p, x, y) => { x = Math.min(p.w - 1, Math.max(0, Math.round(x - 0.5))); y = Math.min(p.w - 1, Math.max(0, Math.round(y - 0.5))); const i = (y * p.w + x) * 4, a = p.d[i + 3] / 255; return [(0.3 * p.d[i] + 0.59 * p.d[i + 1] + 0.11 * p.d[i + 2]) * a, a]; };
    // r(th) = r0 + a cos + b sin, outliers dropped
    const fit = (pts, cut) => { let use = pts, s; for (let k = 0; k < 6; k++) { const n = use.length; const r0 = use.reduce((t, q) => t + q[1], 0) / n; let a = 0, b = 0; for (const [th, v] of use) { a += (v - r0) * Math.cos(th) * 2 / n; b += (v - r0) * Math.sin(th) * 2 / n; } s = { r0, a, b, n }; const nx = pts.filter(([th, v]) => Math.abs(v - r0 - a * Math.cos(th) - b * Math.sin(th)) <= cut); if (nx.length < pts.length * 0.4) break; use = nx; } return s; };
    const core = (p, thr, max) => { let c = [p.w / 2, p.w / 2], f; for (let it = 0; it < 4; it++) { const pts = []; for (let k = 0; k < 360; k++) { const th = k / 360 * TAU; for (let q = 3; q < max; q += 0.5) if (at(p, c[0] + Math.cos(th) * q, c[1] + Math.sin(th) * q)[0] > thr) { pts.push([th, q]); break; } } f = fit(pts, Math.max(4, max * 0.08)); c = [c[0] + f.a, c[1] + f.b]; } return { off: Math.hypot(c[0] - p.w / 2, c[1] - p.w / 2) / R, r: f.r0 / R }; };
    const line = (p, r1, r2, light) => { const pts = []; for (let k = 0; k < 720; k++) { const th = k / 720 * TAU; let w = 0, m = 0; for (let q = r1 * R; q < r2 * R; q += 0.5) { const v = at(p, p.w / 2 + Math.cos(th) * q, p.w / 2 + Math.sin(th) * q), t = light === 'soft' ? v[1] : light ? Math.pow(v[0] / 255, 4) : v[1] > 0.6 ? v[1] : 0; w += t; m += t * q; } if (w > 0.4) pts.push([th, m / w]); } const f = fit(pts, 0.06 * R); let c2 = 0, s2 = 0; for (const [th, v] of pts) { c2 += (v - f.r0) * Math.cos(2 * th) * 2 / pts.length; s2 += (v - f.r0) * Math.sin(2 * th) * 2 / pts.length; } return { off: Math.hypot(f.a, f.b) / R, r: f.r0 / R, oval: Math.hypot(c2, s2) / R, pts: pts.length }; };
    // Cyjan's disk: the thin circle round its core shows on one side only (the rest is as dark as the core): its brightest point between
    // 0.27 and 0.34 R per angle, a least squares circle through those
    const thin = (p) => { let pts = []; for (let k = 0; k < 720; k++) { const th = k / 720 * TAU; let m = 0, r = 0; for (let q = 0.27 * R; q < 0.34 * R; q += 0.25) { const v = at(p, p.w / 2 + Math.cos(th) * q, p.w / 2 + Math.sin(th) * q)[0]; if (v > m) { m = v; r = q; } } if (m > 14 && m < 70 && r > 0.275 * R && r < 0.33 * R) pts.push([th, r]); }
      let s; for (let it = 0; it < 8; it++) { const M = [[0, 0, 0, 0], [0, 0, 0, 0], [0, 0, 0, 0]]; for (const [th, r] of pts) { const v = [1, Math.cos(th), Math.sin(th)]; for (let i = 0; i < 3; i++) { for (let j = 0; j < 3; j++) M[i][j] += v[i] * v[j]; M[i][3] += v[i] * r; } } for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) if (i !== j) { const f = M[j][i] / M[i][i]; for (let q = i; q < 4; q++) M[j][q] -= f * M[i][q]; } s = M.map((m, i) => m[3] / m[i]); const nx = pts.filter(([th, r]) => Math.abs(r - s[0] - s[1] * Math.cos(th) - s[2] * Math.sin(th)) <= 1.5); if (nx.length < 60) break; pts = nx; }
      return { off: Math.hypot(s[1], s[2]) / R, r: s[0] / R, pts: pts.length }; };
    const border = (p) => { let m = 0; for (let i = 0; i < p.w; i++) for (const k of [i, (p.w - 1) * p.w + i, i * p.w, i * p.w + p.w - 1]) m = Math.max(m, p.d[k * 4 + 3]); return m; };
    const res = {}, under = {};
    for (const [l, ps] of Object.entries(hr.HOLE_RASTER_DATA)) {
      const P = {}; for (const k of Object.keys(ps)) P[k] = await load(ps[k]);
      // (the core's light threshold and how far it is looked for: as the build tool measures it)
      const thr = { crystal: [40, 60], toxic: [14, 30], prism: [30, 30] }[l] || [24, 30], mx = { horizon: [122, 120 * 192 / 191], plasma: [115, 103], crystal: [115, 126] }[l] || [115, 68];
      res[l] = { disk: l === 'tech' ? thin(P.disk) : core(P.disk, thr[0], mx[0]), heart: core(P.heart, thr[1], mx[1]), rim: line(P.rim, 0.78, 1.18, l === 'horizon'), border: Math.max(...Object.entries(P).filter(([k]) => k !== 'disk').map(([, p]) => border(p))) };
      if (P.crown) {
        // bands (Róż, Cyjan, Aurora): the centre line; pieces (Kryształ, Zieleń, Złoto, Plazma, Pryzmat): each piece's centre counts once,
        // whatever its size -- their mean, their radii and their angles; Ultrafiolet: the orbit's middle (between its opposite points)
        const p = P.crown, n = { crystal: 8, toxic: 9, sun: 12, storm: 6, prism: 6 }[l], c0 = p.w / 2;
        if (n) {
          const from = l === 'crystal' ? 0 : -TAU / 4, sh = Array.from({ length: n }, () => [0, 0, 0]);
          for (let i = 0; i < p.w ** 2; i++) if (p.d[i * 4 + 3] > (l === 'storm' ? 120 : 200)) { const x = i % p.w + 0.5 - c0, y = Math.floor(i / p.w) + 0.5 - c0, q = sh[((Math.round((Math.atan2(y, x) - from) / TAU * n) % n) + n) % n]; q[0] += x; q[1] += y; q[2]++; }
          const cs = sh.map(q => [q[0] / q[2], q[1] / q[2]]), rs = cs.map(q => Math.hypot(...q) / R), as = cs.map((q, i) => ((Math.atan2(q[1], q[0]) - from - i / n * TAU) / TAU * 360 + 900) % 360 - 180);
          res[l].crown = { off: Math.hypot(cs.reduce((t, q) => t + q[0], 0) / n, cs.reduce((t, q) => t + q[1], 0) / n) / R, spread: Math.max(...rs) - Math.min(...rs), turn: Math.max(...as) - Math.min(...as), n: sh.filter(q => q[2] > 20).length };
          if (l === 'sun') {
            // the flames grow out of the ring: the crown turns on its own and breathes (pulse), so at its widest every flame still has to
            // start inside the ring's solid band, over a real width (not just one corner), and at its narrowest not inside the pit
            const solid = (pic, th, q) => at(pic, pic.w / 2 + Math.cos(th) * q * R, pic.w / 2 + Math.sin(th) * q * R)[1] >= 0.78, N = 1440, pulse = hr.HOLE_LOOKS.sun.pulse;
            let out = 9, inn = 0;
            for (let k = 0; k < N; k++) { const th = k / N * TAU; let a = 0, b = 0; for (let q = 0.85; q < 1.2; q += 0.002) if (solid(P.rim, th, q)) { a = a || q; b = q; } out = Math.min(out, b); inn = Math.max(inn, a); }
            const base = Array.from({ length: 12 }, () => 9), wide = new Array(12).fill(0), need = out / (1 + pulse);   // need: where a flame has to be solid at rest
            for (let k = 0; k < N; k++) { const th = k / N * TAU, i = Math.round(k / N * 12 + 3) % 12; let m = 9; for (let q = 0.85; q < 1.5; q += 0.002) if (solid(p, th, q)) { m = q; break; } base[i] = Math.min(base[i], m); if (m <= need) wide[i] += TAU / N; }
            res[l].flames = { band: [inn, out], pulse, base, wide };
          }
        } else if (l === 'galaxy') {
          let dx = 0, dy = 0, m = 0; const far = (th) => { let w = 0, t = 0; for (let q = 0.45 * R; q < 1.28 * R; q += 0.5) { const a = at(p, c0 + Math.cos(th) * q, c0 + Math.sin(th) * q)[1]; if (a > 0.6) { w += a; t += a * q; } } return w > 0.8 ? t / w : 0; };
          for (let k = 0; k < 180; k++) { const th = k / 360 * TAU, a = far(th), b = far(th + Math.PI); if (!a || !b || Math.abs(a - b) > 0.12 * R) continue; dx += Math.cos(th) * (a - b); dy += Math.sin(th) * (a - b); m++; }
          res[l].crown = { off: Math.hypot(dx, dy) / m / R, pts: m };
        } else res[l].crown = line(p, l === 'plasma' ? 1.05 : 1.02, l === 'plasma' ? 1.36 : 1.4, l === 'aurora' ? 'soft' : false);
      }
      for (const col of [OWN[l], '#46D99A']) {
        const s = hr.holeSprite(l, 'under', col, 90), x = s.canvas.getContext('2d').getImageData(0, 0, s.canvas.width, s.canvas.height).data;
        let min = 255; for (let i = 0; i < s.canvas.width ** 2; i++) if (Math.hypot(i % s.canvas.width + 0.5 - s.half, Math.floor(i / s.canvas.width) + 0.5 - s.half) < s.r - 1.2) min = Math.min(min, x[i * 4 + 3]);
        under[l + col] = min;
      }
    }
    return { res, under };
  }, OWN);
  const rows = Object.entries(r.res), f = (v) => +(v * 100).toFixed(2);
  const offs = Object.fromEntries(rows.flatMap(([l, v]) => ['disk', 'heart', 'rim', 'crown'].filter(k => v[k]).map(k => [l + '/' + k, f(v[k].off)])));
  out.push(report('HR-2 every part sits on the middle: black core / ring line / crown within 1% R', rows.find(([l]) => l === 'tech')[1].disk.pts >= 120 && Object.values(offs).every(v => v <= 1) && Object.keys(offs).length === 39, '% of R: ' + JSON.stringify(offs)));
  out.push(report('HR-2 the ring line is a circle at 1 R (radius within 1.5%, oval <= 0.5%) and the black core is there (0.2-0.42 R)', rows.every(([, v]) => Math.abs(v.rim.r - 1) <= 0.015 && v.rim.oval <= 0.005 && v.heart.r > 0.2 && v.heart.r < 0.42), JSON.stringify(rows.map(([l, v]) => [l, 'ring ' + v.rim.r.toFixed(3), 'oval ' + f(v.rim.oval) + '%', 'core ' + v.heart.r.toFixed(2)]))));
  const PC = rows.filter(([, v]) => v.crown && v.crown.n != null);
  out.push(report('HR-2 the crowns made of pieces (8 shards, 9 bubbles, 12 flames, 6 bolts, 6 prisms): every piece is there, on one circle (the radii of their middles within 4% R), at equal angles (within 4 deg)', PC.length === 5 && PC.every(([l, v]) => v.crown.n === { crystal: 8, toxic: 9, sun: 12, storm: 6, prism: 6 }[l] && v.crown.spread <= 0.04 && v.crown.turn <= 4), JSON.stringify(PC.map(([l, v]) => [l, v.crown.n, 'radii ' + f(v.crown.spread) + '%', 'angles ' + v.crown.turn.toFixed(1)]))));
  const F = r.res.sun.flames, n3 = (v) => +v.toFixed(3), top = Math.max(...F.base) * (1 + F.pulse), low = Math.min(...F.base) * (1 - F.pulse);
  out.push(report('HR-2 the 12 flames of Neonowe Złoto grow out of the ring, all alike: with the crown at its widest (pulse) every base is still inside the solid band of the ring over >= 0.1 R, at its narrowest at most 0.03 R inside it, the bases within 1% R', F.band[1] > 1 && F.band[0] < 1 && F.pulse > 0 && top <= F.band[1] && F.wide.every(v => v >= 0.1) && low >= F.band[0] - 0.03 && Math.max(...F.base) - Math.min(...F.base) <= 0.01, JSON.stringify({ band: F.band.map(n3), basesAtRest: F.base.map(n3), widest: n3(top), narrowest: n3(low), widths: F.wide.map(n3) })));
  out.push(report('HR-2 nothing is cut at a picture\'s border (heart, ring, crown: alpha 0 there) and the `under` sprite is opaque up to R', rows.every(([, v]) => v.border === 0) && Object.values(r.under).every(v => v === 255), JSON.stringify({ border: rows.map(([l, v]) => l + ' ' + v.border), under: r.under })));
  await g.close();
  return out;
}

async function armChecks(dir) {
  const out = [], g = await open(dir);
  const r = await g.page.evaluate(async ({ OWN, FIRST }) => {
    const st = await hrReady(), res = [];
    // (qa/ux3.mjs V3's measure: the shift of the brightness pattern between two radii)
    const pitch = (d, w, R, r1, r2) => {
      const N = 360, prof = (rr) => { const p = new Float64Array(N); for (let k = 0; k < N; k++) { const a = k / N * Math.PI * 2, x = Math.round(w / 2 + Math.cos(a) * rr), y = Math.round(w / 2 + Math.sin(a) * rr), i = (y * w + x) * 4; p[k] = (d[i] + d[i + 1] + d[i + 2]) * d[i + 3] / 255; } let m = 0; p.forEach(v => m += v); m /= N; return p.map(v => v - m); };
      const a = prof(R * r1), b = prof(R * r2); let best = 0, bv = -Infinity, e = 0, f = 0; a.forEach(v => e += v * v); b.forEach(v => f += v * v);
      for (let s = -45; s <= 45; s++) { let v = 0; for (let k = 0; k < N; k++) v += a[k] * b[(k + s + N) % N]; if (v > bv) { bv = v; best = s; } }
      return { shift: best, strength: +(bv / Math.sqrt(e * f)).toFixed(2) };
    };
    // The seven looks of -02: V3's one wide step (0.12 R, +-45 deg) is ambiguous for their many finer arms (a pattern that repeats every
    // 40-60 deg fits a shift and that shift minus the period), so the turn is followed in small steps (<= 12 deg each) and added up,
    // within the heart's own ring (it ends at 0.52 R).
    const wind = (d, w, R, r1, r2, n) => {
      const N = 720, prof = (rr) => { const p = new Float64Array(N); for (let k = 0; k < N; k++) for (let t = -1; t <= 1; t++) { const a = k / N * Math.PI * 2, x = Math.round(w / 2 + Math.cos(a) * (rr + t)), y = Math.round(w / 2 + Math.sin(a) * (rr + t)), i = (y * w + x) * 4; p[k] += (d[i] + d[i + 1] + d[i + 2]) * d[i + 3] / 255; } let m = 0; p.forEach(v => m += v); m /= N; return p.map(v => v - m); };
      let shift = 0, strength = 0;
      for (let q = 0; q < n; q++) { const a = prof(R * (r1 + (r2 - r1) * q / n)), b = prof(R * (r1 + (r2 - r1) * (q + 1) / n)); let best = 0, bv = -Infinity, e = 0, f = 0; a.forEach(v => e += v * v); b.forEach(v => f += v * v); for (let s = -24; s <= 24; s++) { let v = 0; for (let k = 0; k < N; k++) v += a[k] * b[(k + s + N) % N]; if (v > bv) { bv = v; best = s; } } shift += best / 2; strength += bv / Math.sqrt(e * f) / n; }
      return { shift, strength: +strength.toFixed(2) };
    };
    for (const [style, col] of Object.entries(OWN)) for (const layer of ['under', 'inner']) {
      const s = hr.holeSprite(style, layer, col, FIRST.includes(style) ? 90 : 180), d = s.canvas.getContext('2d').getImageData(0, 0, s.canvas.width, s.canvas.height).data;
      const p = FIRST.includes(style) ? pitch(d, s.canvas.width, s.r, ...(layer === 'inner' ? [0.42, 0.52] : [0.62, 0.74])) : wind(d, s.canvas.width, s.r, ...(layer === 'inner' ? [0.35, 0.46, 8] : [0.5, 0.82, 16]));
      res.push({ k: style + '|' + layer, spin: hr.HOLE_LOOKS[style].spin[layer === 'under' ? 0 : 1], ...p });
    }
    return { st, res };
  }, { OWN, FIRST });
  out.push(report('HR-3 every arm layer (under + inner of the ten looks) trails its own spin (shift x spin < 0, a clear pattern); Cyjan is rings and circuits without arms: it winds neither way (<= 5 deg)', Object.values(r.st).every(v => v === 'ready') && r.res.length === 20 && r.res.every(x => x.k.startsWith('tech|') ? Math.abs(x.shift) <= 5 : x.shift * x.spin < 0 && Math.abs(x.shift) >= 3 && x.strength >= 0.3), JSON.stringify(r.res)));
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
  out.push(report('HR-4 the bitmaps failing to decode: every layer of the ten looks (own color and a rival\'s, two sizes) is pixel-identical to the base, no runtime errors', Object.values(st).every(v => v === 'failed') && Object.keys(A).length >= 200 && Object.keys(A).length === Object.keys(B).length && !diff.length && !c.errors.length, `${Object.keys(A).length} sprites ${JSON.stringify(st)} ${diff.slice(0, 3).join(' ')} ${c.errors.slice(0, 2).join(' | ')}`));
  await b.close(); await c.close();
  // one picture of one look fails: that look stays whole Canvas, the others are painted
  const tail = /crystal: \{[^}]*crown: '([^']+)'/.exec(fs.readFileSync(path.join(ROOT, 'hole-raster.js'), 'utf8'))[1].slice(-40);
  const one = await open(dir, { initScript: `(() => { const d = HTMLImageElement.prototype.decode; HTMLImageElement.prototype.decode = function () { return this.src.endsWith(${JSON.stringify(tail)}) ? Promise.reject(new Error('qa')) : d.call(this); }; })();` });
  const st1 = await one.page.evaluate(() => hrReady()), C = await one.page.evaluate(GRAB, { LOOKS, LAYERS, OWN });
  const mixed = Object.keys(C).filter(k => !/\|flow\|/.test(k) && (k.startsWith('crystal') ? C[k] !== A[k] : C[k] === A[k]));
  out.push(report('HR-4 one failing picture (the Kryształ crown) keeps the whole Kryształ on Canvas -- no look is ever half painted -- and leaves the other nine painted', st1.crystal === 'failed' && LOOKS.every(l => l === 'crystal' || st1[l] === 'ready') && !mixed.length && !one.errors.length, JSON.stringify(st1) + ' ' + mixed.slice(0, 3).join(' ')));
  await one.close();
  return out;
}

async function swapChecks(dir) {
  const out = [];
  // decode() held back, look by look, until the test lets it go
  const g = await open(dir, { initScript: `(() => { const d = HTMLImageElement.prototype.decode; window.__free = new Set(); HTMLImageElement.prototype.decode = async function () { if (this.src.startsWith('data:image/webp')) while (window.__free !== true && !window.__free.has(this.src)) await new Promise(r => setTimeout(r, 15)); return d.call(this); }; })();` });
  const r = await g.page.evaluate(async (OWN) => {
    hrStop();
    for (const l of Object.keys(OWN)) hr.HOLE_RASTER.look(l);
    await new Promise(x => setTimeout(x, 300));
    const take = () => Object.fromEntries(Object.entries(OWN).flatMap(([l, col]) => ['under', 'inner', 'flow', 'ring'].map(k => [l + '|' + k, hr.holeSprite(l, k, col, 60).canvas])));
    hr.drop();
    const before = take(), st0 = Object.values(hr.HOLE_RASTER.looks).map(l => l.status), shot = Object.fromEntries(Object.entries(before).map(([k, c]) => [k, c.toDataURL()]));
    const sum = () => [...hr.HOLE_SPRITES.values()].reduce((s, q) => s + q.canvas.width ** 2, 0), held = () => new Set([...hr.HOLE_SPRITES.values()].map(q => q.canvas));
    // one look arrives: only its own sprites go
    for (const u of Object.values(hr.HOLE_RASTER_DATA.sun)) window.__free.add(u);
    for (let i = 0; i < 400 && hr.HOLE_RASTER.looks.sun.status === 'loading'; i++) await new Promise(x => setTimeout(x, 10));
    const h1 = held(), one = { st: hr.HOLE_RASTER.looks.sun.status, gone: Object.keys(before).filter(k => !h1.has(before[k])), px: [hr.pixels(), sum()] };
    window.__free = true;
    const st = await hrReady(), h2 = held(), left = Object.keys(before).filter(k => h2.has(before[k])), px = [hr.pixels(), sum()];
    const after = take(), changed = Object.keys(before).filter(k => shot[k] !== after[k].toDataURL());
    return { st0, one, st, left, px, px2: [hr.pixels(), sum()], changed: changed.length, flow: changed.filter(k => /flow/.test(k)).length };
  }, OWN);
  out.push(report('HR-5 the swap: Canvas until decoded; a look that arrives drops its own old sprites and no other look\'s; at the end no Canvas sprite is left, the pixel count is exact, every painted layer is the bitmap one (flow stays Canvas)', r.st0.length === 10 && r.st0.every(s => s === 'loading') && r.one.st === 'ready' && r.one.gone.length === 4 && r.one.gone.every(k => k.startsWith('sun|')) && r.one.px[0] === r.one.px[1] && Object.values(r.st).every(s => s === 'ready') && !r.left.length && r.px[0] === r.px[1] && r.px2[0] === r.px2[1] && r.changed === 30 && !r.flow, JSON.stringify(r)));
  await g.close();
  return out;
}

async function demandChecks(dir) {
  const out = [], g = await open(dir);
  const r = await g.page.evaluate(async () => {
    const mb = () => +(Object.values(hr.HOLE_RASTER.looks).flatMap(l => Object.values(l.img)).reduce((s, i) => s + i.naturalWidth * i.naturalHeight * 4, 0) / 1048576).toFixed(1);
    const names = () => Object.keys(hr.HOLE_RASTER.looks).sort();
    hrStop();
    window.game.startRound({ seed: 777 }); hrStop(); window.game.player.skin = 'pink'; window.game.render(1);
    await new Promise(x => setTimeout(x, 2500));
    const round = names(), st = Object.values(hr.HOLE_RASTER.looks).map(l => l.status), roundMB = mb();
    const cv = document.createElement('canvas'); cv.width = cv.height = 200; const h = new hr.Hole('', 100, 100, true); h.radius = 40; h.skin = 'aurora'; h.draw(cv.getContext('2d'), 1);
    const asked = names();
    await hrReady();
    return { round, st, roundMB, asked, all: names().length, allMB: mb() };
  });
  const extra = r.asked.filter(k => !r.round.includes(k));
  out.push(report('HR-10 decoding on demand: a round decodes the player\'s and the rivals\' looks (and Horyzont of the menu), never the ones nobody wears; drawing one of those (the Warsztat) asks for it alone', ['tech', 'plasma', 'toxic', 'galaxy', 'crystal', 'sun'].every(k => r.round.includes(k)) && !['storm', 'aurora', 'prism'].some(k => r.round.includes(k)) && r.st.every(s => s === 'ready') && extra.join() === 'aurora' && r.all === 10 && r.roundMB > 0 && r.roundMB < r.allMB, JSON.stringify({ round: r.round, then: extra, decodedMB: 'round ' + r.roundMB + ' / all ten ' + r.allMB })));
  await g.close();
  return out;
}

async function colorChecks(dir) {
  const out = [], g = await open(dir);
  const r = await g.page.evaluate(async ({ OWN, FIXED }) => {
    await hrReady();
    const hue = (R, G, B) => { const M = Math.max(R, G, B), m = Math.min(R, G, B), d = M - m; if (d < 24) return null; const h = M === R ? ((G - B) / d) % 6 : M === G ? (B - R) / d + 2 : (R - G) / d + 4; return (h * 60 + 360) % 360; };
    const px = (s) => s.canvas.getContext('2d').getImageData(0, 0, s.canvas.width, s.canvas.height).data;
    const rgb = (c) => [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16)), res = [], own = {};
    for (const l of ['plasma', 'crystal', 'tech', 'toxic', 'galaxy', 'sun']) {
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
    // the many-colored looks: whatever color arrives, the same painted pixels (rim and ring also hold the gravity well's tint)
    const fixed = []; for (const l of FIXED) for (const layer of ['under', 'inner', 'crown']) { if (layer === 'crown' && !hr.HOLE_LOOKS[l].crown) continue; const ref = hr.holeSprite(l, layer, OWN[l], 80).canvas.toDataURL(); for (const col of ['', '#9875FF', '#ffffff', ...hr.BOT_COLORS]) { hr.drop(); if (hr.holeSprite(l, layer, col, 80).canvas.toDataURL() !== ref) fixed.push([l, layer, col].join(' ')); } }
    const paths = {}; for (const s of SKINS) { const h = new hr.Hole('', 0, 0, true); h.skin = s.id; const k = h.lookOf(); paths[s.id] = k.style + ' ' + k.col; }
    const upper = hr.holeSprite('crystal', 'inner', '#8CE8FF', 80).canvas.toDataURL() === hr.holeSprite('crystal', 'inner', '#8ce8ff', 80).canvas.toDataURL();
    return { res, own, upper, fixed, paths };
  }, { OWN, FIXED });
  const worst = (k, f) => r.res.slice().sort(f)[0];
  out.push(report('HR-6 a rival\'s color: in every painted layer of the six rival looks, for every bot color, >= 95% of the colored pixels have that hue (+-25 deg) and the lightness stays (mean difference <= 14 of 255; <= 16 for the gold rival, whose warm light is put on top of it: on the near-white violet stars and orbit of Ultrafiolet that light weighs the most, 14.8)', r.res.length >= 120 && r.res.every(x => x.hue >= 0.95 && x.light <= (/#efcb63$/i.test(x.k) ? 16 : 14)), 'worst ' + JSON.stringify([worst('hue', (a, b) => a.hue - b.hue), worst('light', (a, b) => b.light - a.light)])));
  out.push(report('HR-6 the skin\'s own color keeps the original pictures (Gorący Róż: pink and cyan arcs in the crown; any letter case)', r.own.plasma.includes(3) && r.own.plasma.includes(5) && r.upper, JSON.stringify(r.own)));
  out.push(report('HR-6 Horyzont, Biała Plazma, Aurora Finału and Pryzmat are never recolored: disk, heart and crown are the same pixels for every color that can arrive (none, the fallback violet, white, the 6 rival colors)', !r.fixed.length && r.paths.pryzmat.trim() === 'prism' && r.paths.white === 'storm #ffffff' && r.paths.aurora === 'aurora #7cffcb', JSON.stringify({ paths: r.paths, recolored: r.fixed.slice(0, 4) })));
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
    const holes = SKINS.map(x => x.id).map(s => { const h = new hr.Hole('', 300, 300, true); h.skin = s; return h; });
    ['tech', 'plasma', 'toxic', 'galaxy', 'crystal', 'sun', 'plasma', 'crystal'].forEach((st, i) => { const col = hr.BOT_COLORS[(i + 2) % 6], h = new hr.Hole('', 500, 500, false); h.skin = 'custom'; h.edgeColor = col; h.styleOverride = st; holes.push(h); });
    holes.forEach(h => { h.radius = 60; });
    let stamps = 0; const o = hr.HOLE_RASTER.stamp; hr.HOLE_RASTER.stamp = function (...a) { stamps++; return o.apply(this, a); };
    holes.forEach(h => h.draw(c, 5)); const first = stamps; stamps = 0;
    for (let k = 1; k <= 20; k++) holes.forEach(h => h.draw(c, 5 + k / 60)); const again = stamps;
    let maxN = 0, maxP = 0;
    for (let rr = 10; rr <= 320; rr *= 1.06) { holes.forEach(h => { h.radius = rr; h.draw(c, 6); }); maxN = Math.max(maxN, hr.HOLE_SPRITES.size); maxP = Math.max(maxP, hr.pixels()); }
    return { first, again, maxN, maxP, scratch: hr.HOLE_RASTER.scratch.width };
  });
  out.push(report('HR-7 the sprite cache limits are the base\'s; after the first frame 20 more frames of 18 painted vortices (10 skins + 8 rivals) paint no bitmap (stamps only); growing from 10 to 320 px stays inside the limits', JSON.stringify(L[0]) === JSON.stringify(L[1]) && r.first >= 30 && r.again === 0 && r.maxN <= L[0][0] && r.maxP <= L[0][1], JSON.stringify({ limits: L[0], ...r })));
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
      const bots = Array.from({ length: 8 }, (_, i) => { const b = new hr.Hole('', w / 2 + Math.cos(i) * w * 0.35, h / 2 + Math.sin(i) * h * 0.35, false); b.skin = 'custom'; b.edgeColor = hr.BOT_COLORS[i % 6]; b.styleOverride = ['tech', 'plasma', 'toxic', 'galaxy', 'crystal', 'sun'][i % 6]; b.edgeColor = hr.BOT_COLORS[(i + 2) % 6]; b.radius = rb; return b; });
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
  out.push(report('HR-9 the start: load time of the candidate within 150 ms of the base (median of 7, alternating, same machine); decoding all ten looks at once holds the page for <= 60 ms at a time', m(B) - m(A) <= 150 && dec.longestGap <= 60, JSON.stringify({ baseMs: m(A), candidateMs: m(B), base: A.map(x => Math.round(x.up)), cand: B.map(x => Math.round(x.up)), decode: dec })));
  return out;
}

export async function runHoleRaster1Checks(baseRoot) {
  const out = [], dir = copyRoot(ROOT, 'cand'), baseDir = copyRoot(baseRoot, 'base');
  if (want('module')) out.push(...await moduleChecks(dir, baseRoot));
  if (want('geometry')) out.push(...await geometryChecks(dir));
  if (want('arms')) out.push(...await armChecks(dir));
  if (want('fallback')) out.push(...await fallbackChecks(dir, baseDir));
  if (want('swap')) out.push(...await swapChecks(dir));
  if (want('demand')) out.push(...await demandChecks(dir));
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
