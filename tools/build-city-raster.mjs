// GG-CITY-RASTER-01 / -02: builds city-raster.js (the Core City's painted bitmaps, WebP as data: URLs) from four
// ChatGPT-generated packages -- all of them listed here, nothing else feeds the module:
//   GLITCH_GULP_Core_City_Asset_Pack_v1       --pack   (background, Core tower, 10 building types x roof / floor / base)
//   GLITCH_GULP_Nabrzeze_FINAL                --shore  (the waterfront strip, nabrzeze.png)
//   GLITCH_GULP_Core_City_Paczka_B_FINAL      --stage  (the stage elements: crane, signs, monorail track + train, sky bridges, drone)
//   GLITCH_GULP_Drugi_Brzeg_FINAL             --far    (Drugi brzeg: bridge, bridgehead gate, water, quay wall, square + fountain, Shore Tower)
// Dev-only (needs the Playwright install the qa/ suites use); not shipped.
//   node tools/build-city-raster.mjs --pack=<unpacked package dir> --shore=<nabrzeze.png> --stage=<unpacked Paczka B dir> --far=<unpacked Drugi brzeg dir> [--out=<dir for the work files>] [--check]
// What it does with the package (nothing is repainted; every step is a resample, an alpha clean-up or a crop):
//  - background (layers/background.png, 1536x1024 RGB): kept at its native width, cropped under its flat band
//    (BG_HORIZON = the row the game puts on the street line, + BG_KEEP rows); lossy WebP, no alpha.
//  - waterfront (--shore=nabrzeze.png, RGBA 2172x724, the second ChatGPT package "GLITCH_GULP_Nabrzeze_FINAL"; its alpha
//    was rebuilt from RGB by ChatGPT, so it needs three clean-ups, cleanShore()): (a) the closed transparent holes
//    inside the trees and lamps (up to HOLE_MAX px, above HOLE_ABOVE px over the pavement; the railing's gaps stay open) become opaque, in
//    the color of their neighbors; (b) the faint translucent glow around the lamps and crowns (alpha below HAZE_LOW) goes,
//    the soft edge takes the color of the solid art next to it, specks (< SPECK px) go; (c) the thin dark outline of the
//    crowns (a dark edge pixel with bright pink within PEEL_R px) is peeled off in PEEL passes. The pavement band (the
//    first row at least 95% opaque down to the last row whose mean alpha is > 100) is made opaque over the game's street
//    color; every row under it is cleared; the lamp heads (warm, bright blobs over the pavement) are located for the
//    stage-2 glow. The left and right columns match (the strip tiles sideways).
//  - Core tower (layers/core_tower.png): the same fade on its dark halo (TOWER_FALLOFF), cropped to what is left.
//  - building modules (modules/<type>/{roof,floor,base}.png): each scaled to MODULE_W px wide (the widest a slot is
//    drawn: a 2560 px desktop frame x DPR 2), heights in proportion; a set keeps one scale.
//  - stage elements (--stage, 17 RGBA PNGs; GG-CITY-RASTER-02): each cropped to its alpha box and scaled to the most the game
//    draws it at (crane head 380 px wide, signs 180 px tall / 220 px wide, drone 96 px wide, ... -- about what a 2560 px
//    desktop frame x DPR 2 / a DPR 3 phone shows, never more). The tiles (crane mast, monorail girder, sky bridge) are stored lossless so their
//    left/right (top/bottom) columns still match (the resample is periodic: seamStep, the step across the seam, stays within innerMaxStep); the mast also loses its faint cyan haze (alpha < mastClear). The scales are
//    related: the mast is stored at the head's scale so its solid width equals the head's stub, and the meta carries the anchors
//    the game needs (the stub, the apex, the jib's tip, the pillar's 3 slices).
//  - Drugi brzeg (--far, 6 PNGs; GG-CITY-RASTER-02 round 2): the bridge, the gate, the square and the Shore Tower (RGBA) cropped to
//    their alpha box and scaled to the most the game draws them at (FAR: bridge 512 px wide, gate 128, square 192, the tower at
//    its own height -- never above the package's pixels), lossy WebP with alpha; the water and the quay wall (RGB, seamless
//    sideways) resampled periodically (resampleTile) to the height the game draws at most (water 146 px = the package's, wall
//    48 px), lossy without alpha (the seam step is measured after the encode: it stays within the tile's inner step). The meta
//    carries the anchors: the bridge's deck (top / bottom row, the two ends) and its two pylon lamps, the gate's lamps, the
//    square's fountain basin (centre, water line) and lamps, the tower's lantern -- all found in the pictures, logged.
// --check re-decodes every data: URL of the written module and compares its size with the log.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { chromium } from '../qa/lib.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const arg = (n, d) => { const a = process.argv.find((x) => x.startsWith('--' + n + '=')); return a ? a.slice(n.length + 3) : d; };
const PACK = path.resolve(arg('pack', ''));
const SHORE = path.resolve(arg('shore', ''));
const STAGE = path.resolve(arg('stage', ''));
const FAR = path.resolve(arg('far', ''));
const OUT = path.resolve(arg('out', path.join(ROOT, 'qa', 'out', 'city-raster')));
const CHECK = process.argv.includes('--check');
if (!arg('pack', '') || !arg('shore', '') || !arg('stage', '') || !arg('far', '')) { console.error('usage: node tools/build-city-raster.mjs --pack=DIR --shore=nabrzeze.png --stage=DIR --far=DIR [--out=DIR] [--check]'); process.exit(2); }

const TYPES = ['01_cyan_flat', '02_cyan_dome', '03_violet_step', '04_violet_slope', '05_pink_round', '06_pink_spire', '07_green_terrace', '08_green_dome', '09_gold_slope', '10_gold_dome'];
const MODULE_W = 160;
const BG_HORIZON = 870, BG_KEEP = 40;
const HAZE_LOW = 110, HAZE_HIGH = 235, FRINGE = 3, SPECK = 80, HOLE_ABOVE = 60, HOLE_MAX = 6000, HOLE_CHAN = 3, CLEAR = 24, EDGE = 3, PEEL = 3, PEEL_R = 5, TOWER_FALLOFF = 16;
const STREET = [7, 21, 36]; // #071524, the pavement's backing (between --nc-bg and the old street strip)
const Q = { bg: 0.8, wf: 0.85, tower: 0.88, module: 0.88, stage: 0.82, tile: 1 }; // (tile 1 = lossless: the seamless tiles keep matching edges)
// Paczka B: stored sizes (px) -- the largest each is drawn at (2560 px desktop x DPR 2, DPR 3 phone)
const SIGN_COLORS = ['cyan', 'fiolet', 'roz', 'ziel', 'zloto']; // = CITY_PALETTE order in game.js
const ST = { head: 380, signV: 180, signH: 220, trackH: 38, pillar: 64, train: 220, bridgeH: 36, drone: 96, mastClear: 30 };
const STAGE_FILES = ['dzwig-wysiegnik', 'dzwig-maszt', 'tor-kolejki', 'filar-toru', 'kolejka', 'kladka', 'dron', ...SIGN_COLORS.flatMap((c) => ['szyld-pionowy-' + c, 'szyld-poziomy-' + c])];
for (const n of STAGE_FILES) if (!fs.existsSync(path.join(STAGE, n + '.png'))) throw new Error('missing stage ' + n + '.png');
const spng = (n) => fs.readFileSync(path.join(STAGE, n + '.png')).toString('base64');
// Drugi brzeg: stored sizes (px) -- the largest each is drawn at (a 2560 px desktop frame x DPR 2 draws the hub canvas ~2000
// device px wide: the bridge spans a quarter of it, the gate ~5%, the square ~9%; the water at most ~170 device px tall, the wall ~40)
const FAR_FILES = ['most', 'brama-przyczolka', 'woda', 'mur-nabrzeza', 'plac-fontanna', 'wieza-brzegu'];
const FAR_KEYS = ['bridge', 'gate', 'water', 'wall', 'plaza', 'tower'];
const FAR_W = { bridge: 512, gate: 128, plaza: 192 }, FAR_H = { water: 146, wall: 48 }, QF = { far: 0.82, water: 0.8, wall: 0.85 };
for (const n of FAR_FILES) if (!fs.existsSync(path.join(FAR, n + '.png'))) throw new Error('missing far ' + n + '.png');
const fpng = (n) => fs.readFileSync(path.join(FAR, n + '.png')).toString('base64');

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
  // a seamless tile resampled so that it stays seamless: three copies side by side (axis 'x') or on top of each other ('y'), the
  // middle one kept after the resample (the neighbours feed its edges)
  window.resampleTile = (src, w, h, axis) => {
    const t = document.createElement('canvas'), x = axis === 'x'; t.width = x ? src.width * 3 : src.width; t.height = x ? src.height : src.height * 3;
    const g = t.getContext('2d'); for (let i = 0; i < 3; i++) g.drawImage(src, x ? i * src.width : 0, x ? 0 : i * src.height);
    const r = resample(t, x ? w * 3 : w, x ? h : h * 3), o = document.createElement('canvas'); o.width = w; o.height = h;
    o.getContext('2d').drawImage(r, x ? -w : 0, x ? 0 : -h); return o;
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
  // The waterfront strip, cleaned (see the header): rows >= top (the pavement) are left alone.
  window.cleanShore = (c, top, o) => {
    const W = c.width, H = c.height, g = c.getContext('2d'), id = g.getImageData(0, 0, W, H), d = id.data, n = W * H;
    const nb4 = [[1, 0], [-1, 0], [0, 1], [0, -1]], nb8 = [...nb4, [1, 1], [1, -1], [-1, 1], [-1, -1]];
    // (a) closed holes: the clear pixels (alpha < o.clear) that the outside cannot reach through a channel wider than
    // 2 * o.chan px, in pieces of at most o.holeMax px lying above the railing (the big gaps between branches stay open)
    const T = new Uint8Array(n); for (let i = 0; i < n; i++) T[i] = d[i * 4 + 3] < o.clear ? 1 : 0;
    const boxPass = (m, r, grow) => { // separable box dilate (grow) / erode of a mask; the picture's edge counts as transparent
      const t = new Uint8Array(n), out = new Uint8Array(n), hit = grow ? 1 : 0;
      for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { let v = grow ? 0 : 1; for (let k = -r; k <= r; k++) { const xx = x + k, b = xx < 0 || xx >= W ? (grow ? 0 : 1) : m[y * W + xx]; if (b === hit) { v = hit; break; } } t[y * W + x] = v; }
      for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { let v = grow ? 0 : 1; for (let k = -r; k <= r; k++) { const yy = y + k, b = yy < 0 || yy >= H ? (grow ? 0 : 1) : t[yy * W + x]; if (b === hit) { v = hit; break; } } out[y * W + x] = v; }
      return out; };
    const Te = boxPass(T, o.chan, false), reach = new Uint8Array(n), q0 = [];
    const seed0 = (i) => { if (Te[i] && !reach[i]) { reach[i] = 1; q0.push(i); } };
    for (let x = 0; x < W; x++) { seed0(x); seed0((H - 1) * W + x); }
    for (let y = 0; y < H; y++) { seed0(y * W); seed0(y * W + W - 1); }
    while (q0.length) { const k = q0.pop(), kx = k % W; if (kx > 0) seed0(k - 1); if (kx < W - 1) seed0(k + 1); if (k >= W) seed0(k - W); if (k < n - W) seed0(k + W); }
    const bg = boxPass(reach, o.chan, true), solid0 = new Uint8Array(n), seen = new Uint8Array(n), known = new Uint8Array(n);
    for (let i = 0; i < n; i++) { solid0[i] = T[i] && !bg[i] ? 0 : 1; known[i] = T[i] ? 0 : 1; }
    // the thin parts (slits, cracks: narrower than 2 * HOLE_CHAN + 1 px) of the enclosed clear regions are always filled, whatever the region's size
    const enclosed = new Uint8Array(n); for (let i = 0; i < n; i++) enclosed[i] = solid0[i] ? 0 : 1;
    const wide = boxPass(boxPass(enclosed, o.chan, false), o.chan, true);
    for (let i = 0; i < (top - o.holeAbove) * W; i++) if (enclosed[i] && !wide[i]) { d[i * 4 + 3] = 255; known[i] = 2; solid0[i] = 1; }
    for (let s0 = 0; s0 < n; s0++) {
      if (solid0[s0] || seen[s0]) continue;
      const comp = [s0], st = [s0]; seen[s0] = 1; let y1 = 0;
      while (st.length) {
        const k = st.pop(), kx = k % W, ky = (k - kx) / W;
        if (ky > y1) y1 = ky;
        for (const [dx, dy] of nb8) { const x = kx + dx, y = ky + dy; if (x < 0 || y < 0 || x >= W || y >= H) continue; const j = y * W + x; if (!solid0[j] && !seen[j]) { seen[j] = 1; st.push(j); comp.push(j); } }
      }
      if (y1 < top - o.holeAbove && comp.length <= o.holeMax) for (const k of comp) { d[k * 4 + 3] = 255; known[k] = 2; }
    }
    // the package took alpha from brightness: dark parts of the trunks and branches are translucent (alpha o.clear..240, their own
    // color is right). What lies deeper than o.edge px inside the art (the outside's distance, not touching it) is made opaque.
    { const dist = new Int8Array(n).fill(-1), qq = [];
      for (let i = 0; i < n; i++) if (bg[i] && T[i]) { dist[i] = 0; qq.push(i); }
      for (let h = 0; h < qq.length; h++) { const k = qq[h]; if (dist[k] >= o.edge) continue; const kx = k % W, ky = (k - kx) / W;
        for (const [dx, dy] of nb4) { const x = kx + dx, y = ky + dy; if (x < 0 || y < 0 || x >= W || y >= H) continue; const j = y * W + x; if (dist[j] < 0) { dist[j] = dist[k] + 1; qq.push(j); } } }
      // (only above the railing; the clear gaps and the warm / pink pixels -- the lamps' and crowns' glow -- stay as they are, unless the
      // art is dense round them: half of the 11 x 11 pixels at alpha >= 120, a spot inside a trunk)
      const ii = new Int32Array((W + 1) * (H + 1));
      for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) ii[(y + 1) * (W + 1) + x + 1] = ii[y * (W + 1) + x + 1] + ii[(y + 1) * (W + 1) + x] - ii[y * (W + 1) + x] + (d[(y * W + x) * 4 + 3] >= 120 ? 1 : 0);
      const dense = (x, y) => { const x0 = Math.max(0, x - 5), x1 = Math.min(W, x + 6), y0 = Math.max(0, y - 5), y1 = Math.min(H, y + 6); return (ii[y1 * (W + 1) + x1] - ii[y0 * (W + 1) + x1] - ii[y1 * (W + 1) + x0] + ii[y0 * (W + 1) + x0]) >= 0.5 * (x1 - x0) * (y1 - y0); };
      const lift = [];
      for (let i = 0; i < (top - o.holeAbove) * W; i++) { const a = d[i * 4 + 3]; if (dist[i] >= 0 || a >= 240 || known[i] === 2) continue;
        const warm = d[i * 4] - d[i * 4 + 1] >= 60;
        if (a >= o.clear && (!warm || dense(i % W, (i / W) | 0))) lift.push(i); }
      for (const i of lift) d[i * 4 + 3] = 255; }
    // a filled pixel takes the mean color of its known neighbors, ring by ring from the hole's rim inwards
    for (let pass = 0; pass < 200; pass++) {
      const todo = [];
      for (let i = 0; i < n; i++) if (known[i] === 2) {
        const x = i % W, y = (i - x) / W; let r = 0, gg = 0, b = 0, cnt = 0;
        for (const [dx, dy] of nb4) { const xx = x + dx, yy = y + dy; if (xx < 0 || yy < 0 || xx >= W || yy >= H) continue; const j = yy * W + xx; if (known[j] === 1) { r += d[j * 4]; gg += d[j * 4 + 1]; b += d[j * 4 + 2]; cnt++; } }
        if (cnt) todo.push([i, r / cnt, gg / cnt, b / cnt]);
      }
      if (!todo.length) break;
      for (const [i, r, gg, b] of todo) { d[i * 4] = Math.round(r); d[i * 4 + 1] = Math.round(gg); d[i * 4 + 2] = Math.round(b); known[i] = 1; }
    }
    // (b) the faint glow and the soft edge
    const a2 = new Uint8Array(n), solid = new Uint8Array(n);
    for (let i = 0; i < n; i++) {
      const y = (i / W) | 0, a = d[i * 4 + 3];
      if (y >= top) { a2[i] = 255; solid[i] = 1; continue; }
      const t = Math.min(1, Math.max(0, (a - o.lo) / (o.hi - o.lo))); a2[i] = Math.round(255 * t * t * (3 - 2 * t)); solid[i] = a >= 240 ? 1 : 0;
    }
    for (let y = 0; y < top; y++) for (let x = 0; x < W; x++) {
      const i = y * W + x; if (solid[i] || !a2[i]) continue;
      let r = 0, gg = 0, b = 0, cnt = 0;
      for (let yy = Math.max(0, y - o.fringe); yy <= Math.min(H - 1, y + o.fringe); yy++) for (let xx = Math.max(0, x - o.fringe); xx <= Math.min(W - 1, x + o.fringe); xx++) { const j = yy * W + xx; if (solid[j]) { r += d[j * 4]; gg += d[j * 4 + 1]; b += d[j * 4 + 2]; cnt++; } }
      if (!cnt) { a2[i] = 0; continue; }
      d[i * 4] = Math.round(r / cnt); d[i * 4 + 1] = Math.round(gg / cnt); d[i * 4 + 2] = Math.round(b / cnt);
    }
    // (c) the crowns' dark outline: a dark edge pixel with bright pink near it
    const V = (i) => Math.max(d[i * 4], d[i * 4 + 1], d[i * 4 + 2]);
    const pinkNear = (x, y) => {
      for (let yy = Math.max(0, y - o.peelR); yy <= Math.min(top - 1, y + o.peelR); yy++) for (let xx = Math.max(0, x - o.peelR); xx <= Math.min(W - 1, x + o.peelR); xx++) { const j = yy * W + xx; if (a2[j] > 200 && V(j) >= 170 && d[j * 4] > d[j * 4 + 1] + 50) return true; }
      return false;
    };
    for (let pass = 0; pass < o.peel; pass++) {
      const kill = [];
      for (let y = 1; y < top - o.holeAbove; y++) for (let x = 1; x < W - 1; x++) {
        const i = y * W + x; if (a2[i] < 200 || V(i) >= 130) continue;
        if ((a2[i - 1] === 0 || a2[i + 1] === 0 || a2[i - W] === 0 || a2[i + W] === 0) && pinkNear(x, y)) kill.push(i);
      }
      for (const i of kill) a2[i] = 0;
    }
    // specks: connected pieces (8-neighbours) of the art smaller than `speck` px (the pavement band joins the rest)
    const seen2 = new Uint8Array(n), stack = [];
    for (let s0 = 0; s0 < n; s0++) {
      if (!a2[s0] || seen2[s0]) continue;
      const comp = [s0]; seen2[s0] = 1; stack.push(s0);
      while (stack.length) {
        const k = stack.pop(), kx = k % W, ky = (k - kx) / W;
        for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const x = kx + dx, y = ky + dy; if (x < 0 || y < 0 || x >= W || y >= H) continue; const j = y * W + x; if (a2[j] && !seen2[j]) { seen2[j] = 1; stack.push(j); comp.push(j); } }
      }
      if (comp.length < o.speck) for (const k of comp) a2[k] = 0;
    }
    for (let i = 0; i < top * W; i++) d[i * 4 + 3] = a2[i];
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
  const r = await page.evaluate(async ({ b64, opt, street, q }) => {
    const c = await load(b64), W = c.width, H = c.height, g = c.getContext('2d');
    let id = g.getImageData(0, 0, W, H), d = id.data;
    const rowOpaque = (y) => { let n = 0; for (let x = 0; x < W; x++) if (d[(y * W + x) * 4 + 3] > 200) n++; return n / W; };
    const rowMean = (y) => { let s = 0; for (let x = 0; x < W; x++) s += d[(y * W + x) * 4 + 3]; return s / W; };
    // (the railing's top bar is a full row too: the pavement starts where 40 rows in a row are full)
    const full = []; for (let y = 0; y < H; y++) full.push(rowOpaque(y) >= 0.95);
    let top = 0; while (top < H - 40 && !full.slice(top, top + 40).every(Boolean)) top++;
    let bot = H - 1; while (bot > top && rowMean(bot) <= 100) bot--;
    // the pavement band: opaque over the street color; everything under it cleared
    for (let y = top; y < H; y++) for (let x = 0; x < W; x++) { const i = (y * W + x) * 4, a = d[i + 3] / 255;
      if (y > bot) { d[i + 3] = 0; continue; }
      d[i] = Math.round(d[i] * a + street[0] * (1 - a)); d[i + 1] = Math.round(d[i + 1] * a + street[1] * (1 - a)); d[i + 2] = Math.round(d[i + 2] * a + street[2] * (1 - a)); d[i + 3] = 255; }
    g.putImageData(id, 0, 0);
    cleanShore(c, top, opt);
    const box = alphaBox(c, 6); const y0 = box[1];
    const o = crop(c, [0, y0, W, bot + 1 - y0]);
    // the lamp heads: warm, bright pixels in the rows 80-230 over the pavement, grouped by x (the glass is a big blob: the crowns' few orange leaves stay under the size limit)
    const od = o.getContext('2d').getImageData(0, 0, o.width, o.height).data, cols = new Float64Array(W), rows = new Float64Array(W);
    const pTop = top - y0;
    for (let y = Math.max(0, pTop - 230); y < pTop - 80; y++) for (let x = 0; x < W; x++) { const i = (y * W + x) * 4;
      if (od[i + 3] > 200 && od[i] > 235 && od[i + 1] > 195 && od[i + 2] < 200 && od[i] - od[i + 2] > 50) { cols[x]++; rows[x] += y; } }
    const lamps = []; let run = null;
    // (a gap of up to 20 columns stays in one lamp: the glass can split in two runs)
    for (let x = 0; x <= W; x++) { if (x < W && cols[x] > 0) { if (!run) run = { x0: x, n: 0, ys: 0 }; run.n += cols[x]; run.ys += rows[x]; run.x1 = x; }
      else if (run && (x >= W || x - run.x1 > 20)) { if (run.n >= 300) lamps.push([Math.round((run.x0 + run.x1) / 2), Math.round(run.ys / run.n)]); run = null; } }
    // previews over the game's background color and over a light one (holes and dark edges show there)
    const over = (bg) => { const pv = document.createElement('canvas'); pv.width = o.width; pv.height = o.height; const pg = pv.getContext('2d'); pg.fillStyle = bg; pg.fillRect(0, 0, pv.width, pv.height); pg.drawImage(o, 0, 0); return pngOf(pv); };
    return { b64: await encode(o, q), w: o.width, h: o.height, pavementTop: pTop, pavementBottom: bot - y0, lamps, preview: over('#0a1d33'), light: over('#d9e4ee'), rawTop: top, rawBot: bot, cropY: y0 };
  }, { b64: fs.readFileSync(SHORE).toString('base64'), opt: { lo: HAZE_LOW, hi: HAZE_HIGH, fringe: FRINGE, speck: SPECK, holeAbove: HOLE_ABOVE, holeMax: HOLE_MAX, chan: HOLE_CHAN, clear: CLEAR, edge: EDGE, peel: PEEL, peelR: PEEL_R }, street: STREET, q: Q.wf });
  data.waterfront = r.b64;
  meta.waterfront = { w: r.w, h: r.h, pavementTop: r.pavementTop, pavementBottom: r.pavementBottom, lamps: r.lamps };
  previews['waterfront-on-sky.png'] = r.preview;
  previews['nabrzeze-na-jasnym.png'] = r.light;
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

// ---- stage elements (Paczka B)
const stage = { signV: {}, signH: {} };
meta.stage = { signV: {}, signH: {} };
{
  // crane head: box = alpha > 6; anchors measured on the alpha > 128 art (stub = the foot the mast enters, apex = the top ball, jib tip)
  const r = await page.evaluate(async ({ b64, W, q }) => {
    const c = await load(b64), CW = c.width, CH = c.height, d = c.getContext('2d').getImageData(0, 0, CW, CH).data, a = (x, y) => d[(y * CW + x) * 4 + 3];
    const box = alphaBox(c, 6), [bx, by, bw, bh] = box;
    let top = -1, bot = -1; for (let y = 0; y < CH && top < 0; y++) for (let x = 0; x < CW; x++) if (a(x, y) > 128) { top = y; break; }
    for (let y = CH - 1; y >= 0 && bot < 0; y--) for (let x = 0; x < CW; x++) if (a(x, y) > 128) { bot = y; break; }
    const span = (y) => { let x0 = -1, x1 = -1; for (let x = 0; x < CW; x++) if (a(x, y) > 128) { if (x0 < 0) x0 = x; x1 = x; } return [x0, x1]; };
    const stub = span(bot - 1), apex = span(top + 3);
    let tipX = 0, tipBot = 0; for (let y = 0; y < CH; y++) for (let x = Math.round(bx + bw * 0.8); x < CW; x++) if (a(x, y) > 128) { tipX = Math.max(tipX, x); tipBot = Math.max(tipBot, y); }
    const k = W / bw, h = Math.round(bh * k), o = resample(crop(c, box), W, h);
    return { b64: await encode(o, q), w: W, h, k, box, meta: { w: W, h, stubX: ((stub[0] + stub[1]) / 2 - bx) / bw, stubW: (stub[1] - stub[0] + 1) / bw, stubBot: (bot + 1 - by) / bh, apexX: ((apex[0] + apex[1]) / 2 - bx) / bw, apexY: (top - by) / bh, tipX: (tipX + 1 - bx) / bw, jibBot: (tipBot + 1 - by) / bh }, stubSrc: stub[1] - stub[0] + 1 };
  }, { b64: spng('dzwig-wysiegnik'), W: ST.head, q: Q.stage });
  stage.crane = r.b64; meta.stage.crane = r.meta;
  log.push({ part: 'stage crane head', size: [r.w, r.h], box: r.box, anchors: r.meta, quality: Q.stage });
  // mast: seamless top/bottom; stored at the head's scale so its solid width = the head's stub
  const m = await page.evaluate(async ({ b64, stubSrc, hk, clear, q }) => {
    const c = await load(b64), CW = c.width, CH = c.height, g = c.getContext('2d'), id = g.getImageData(0, 0, CW, CH), d = id.data;
    // the faint haze inside the lattice (alpha < clear) goes; the solid width is measured on the top row
    for (let i = 3; i < d.length; i += 4) if (d[i] < clear) d[i] = 0;
    g.putImageData(id, 0, 0);
    let x0 = -1, x1 = -1; for (let x = 0; x < CW; x++) if (d[x * 4 + 3] > 128) { if (x0 < 0) x0 = x; x1 = x; }
    const solid = x1 - x0 + 1, box = alphaBox(c, 6), km = stubSrc * hk / solid;
    const cc = crop(c, [box[0], 0, box[2], CH]), w = Math.round(box[2] * km), h = Math.round(CH * km), o = resampleTile(cc, w, h, 'y');
    const od = o.getContext('2d').getImageData(0, 0, w, h).data; let diff = 0, inner = 0; for (let x = 0; x < w; x++) for (let k = 0; k < 4; k++) { diff = Math.max(diff, Math.abs(od[x * 4 + k] - od[((h - 1) * w + x) * 4 + k])); for (let y = 0; y < h - 1; y++) inner = Math.max(inner, Math.abs(od[(y * w + x) * 4 + k] - od[((y + 1) * w + x) * 4 + k])); }
    return { b64: await encode(o, q), w, h, solid: solid * km, diff, inner };
  }, { b64: spng('dzwig-maszt'), stubSrc: r.stubSrc, hk: r.k, clear: ST.mastClear, q: Q.tile });
  stage.mast = m.b64; meta.stage.mast = { w: m.w, h: m.h };
  log.push({ part: 'stage crane mast', size: [m.w, m.h], solidWidth: Math.round(m.solid * 10) / 10, seamStep: m.diff, innerMaxStep: m.inner, quality: Q.tile });
}
{
  // signs: one common box per orientation (the five colors differ by a few px), then one scale
  const bundle = async (kind, H, W) => {
    const names = SIGN_COLORS.map((c) => 'szyld-' + kind + '-' + c);
    return page.evaluate(async ({ list, H, W, q }) => {
      const cs = []; for (const [n, b64] of list) cs.push([n, await load(b64)]);
      let x0 = 1e9, y0 = 1e9, x1 = -1, y1 = -1; for (const [, c] of cs) { const b = alphaBox(c, 6); x0 = Math.min(x0, b[0]); y0 = Math.min(y0, b[1]); x1 = Math.max(x1, b[0] + b[2]); y1 = Math.max(y1, b[1] + b[3]); }
      const box = [x0, y0, x1 - x0, y1 - y0], k = H ? H / box[3] : W / box[2], w = Math.round(box[2] * k), h = Math.round(box[3] * k), out = [];
      for (const [n, c] of cs) out.push(await encode(resample(crop(c, box), w, h), q));
      return { out, w, h, box };
    }, { list: names.map((n) => [n, spng(n)]), H, W, q: Q.stage });
  };
  const v = await bundle('pionowy', ST.signV, 0), hz = await bundle('poziomy', 0, ST.signH);
  SIGN_COLORS.forEach((c, i) => { stage.signV[c] = v.out[i]; stage.signH[c] = hz.out[i]; });
  meta.stage.signV = { w: v.w, h: v.h }; meta.stage.signH = { w: hz.w, h: hz.h };
  log.push({ part: 'stage signs vertical x5', size: [v.w, v.h], box: v.box, quality: Q.stage }, { part: 'stage signs horizontal x5', size: [hz.w, hz.h], box: hz.box, quality: Q.stage });
}
{
  // seamless horizontal tiles (monorail girder, sky bridge): cropped to the alpha rows, stored lossless
  const tile = async (name, H) => page.evaluate(async ({ b64, H, q }) => {
    const c = await load(b64), box = alphaBox(c, 6), CW = c.width, cr = crop(c, [0, box[1], CW, box[3]]), h = H, w = Math.round(CW * H / box[3]), o = resampleTile(cr, w, h, 'x');
    const d = o.getContext('2d').getImageData(0, 0, w, h).data; let diff = 0, inner = 0; for (let y = 0; y < h; y++) for (let k = 0; k < 4; k++) { diff = Math.max(diff, Math.abs(d[y * w * 4 + k] - d[(y * w + w - 1) * 4 + k])); for (let x = 0; x < w - 1; x++) inner = Math.max(inner, Math.abs(d[(y * w + x) * 4 + k] - d[(y * w + x + 1) * 4 + k])); }
    return { b64: await encode(o, q), w, h, diff, inner, box };
  }, { b64: spng(name), H, q: Q.tile });
  const tr = await tile('tor-kolejki', ST.trackH), br = await tile('kladka', ST.bridgeH);
  stage.track = tr.b64; meta.stage.track = { w: tr.w, h: tr.h }; stage.bridge = br.b64; meta.stage.bridge = { w: br.w, h: br.h };
  log.push({ part: 'stage track tile', size: [tr.w, tr.h], seamStep: tr.diff, innerMaxStep: tr.inner, quality: Q.tile }, { part: 'stage bridge tile', size: [br.w, br.h], seamStep: br.diff, innerMaxStep: br.inner, quality: Q.tile });
}
{
  // pillar: 3 slices (head + neck / trunk band / foot), rows in the stored picture; the trunk band stretches in the game
  const p = await page.evaluate(async ({ b64, W, q, cut }) => {
    const c = await load(b64), box = alphaBox(c, 6), k = W / box[2], h = Math.round(box[3] * k), o = resample(crop(c, box), W, h), r = (y) => Math.round((y - box[1]) * k);
    return { b64: await encode(o, q), w: W, h, headEnd: r(cut[0]), footStart: r(cut[1]), box };
  }, { b64: spng('filar-toru'), W: ST.pillar, q: Q.stage, cut: [330, 470] });
  stage.pillar = p.b64; meta.stage.pillar = { w: p.w, h: p.h, head: p.headEnd, foot: p.footStart };
  log.push({ part: 'stage pillar', size: [p.w, p.h], slices: { headEnd: p.headEnd, footStart: p.footStart }, box: p.box, quality: Q.stage });
  const one = async (name, W) => page.evaluate(async ({ b64, W, q }) => { const c = await load(b64), box = alphaBox(c, 6), h = Math.round(box[3] * W / box[2]); return { b64: await encode(resample(crop(c, box), W, h), q), w: W, h, box }; }, { b64: spng(name), W, q: Q.stage });
  const t = await one('kolejka', ST.train), dr = await one('dron', ST.drone);
  stage.train = t.b64; meta.stage.train = { w: t.w, h: t.h }; stage.drone = dr.b64; meta.stage.drone = { w: dr.w, h: dr.h };
  log.push({ part: 'stage train', size: [t.w, t.h], box: t.box, quality: Q.stage }, { part: 'stage drone', size: [dr.w, dr.h], box: dr.box, quality: Q.stage });
}

// ---- Drugi brzeg (GLITCH_GULP_Drugi_Brzeg_FINAL)
const far = {};
meta.far = {};
{
  // the pieces with alpha: cropped to the alpha box, scaled to the widest the game draws (never above the package), anchors in stored px
  const piece = async (name, W, find) => page.evaluate(async ({ b64, W, q, find }) => {
    const c = await load(b64), box = alphaBox(c, 6), k = Math.min(1, W / box[2]), w = Math.round(box[2] * k), h = Math.round(box[3] * k);
    const o = resample(crop(c, box), w, h), d = o.getContext('2d').getImageData(0, 0, w, h).data, A = (x, y) => d[(y * w + x) * 4 + 3];
    const lum = (x, y) => { const i = (y * w + x) * 4; return Math.max(d[i], d[i + 1], d[i + 2]); };
    const warm = (x, y) => { const i = (y * w + x) * 4; return d[i + 3] > 200 && d[i] > 235 && d[i + 1] > 190 && d[i + 2] < 200 && d[i] - d[i + 2] > 50; };
    // bright spots: the centroid of the pixels passing `test` in each x range of `ranges` (shares of the width) and y range [y0, y1)
    const blobs = (test, ranges, y0, y1) => ranges.map(([a, b]) => { let sx = 0, sy = 0, n = 0; for (let y = Math.round(y0 * h); y < Math.round(y1 * h); y++) for (let x = Math.round(a * w); x < Math.round(b * w); x++) if (test(x, y)) { sx += x; sy += y; n++; } return n ? [Math.round(sx / n), Math.round(sy / n)] : null; });
    const m = { w, h };
    if (find === 'bridge') {
      // the deck: the rows (in the lower 60%) at least 85% solid across; its ends: the first / last solid column of its middle row
      const rows = []; for (let y = Math.round(h * 0.4); y < h; y++) { let n = 0; for (let x = 0; x < w; x++) if (A(x, y) > 128) n++; if (n >= 0.85 * w) rows.push(y); }
      const top = rows[0], bot = rows[rows.length - 1], mid = Math.round((top + bot) / 2);
      let l = 0, r = w - 1; while (l < w && A(l, mid) <= 128) l++; while (r > 0 && A(r, mid) <= 128) r--;
      // the pylons' lamps: the topmost solid pixels of each half, their bright core under it
      const pylon = (a, b) => { let y = 0; for (; y < h; y++) { let hit = -1; for (let x = Math.round(a * w); x < Math.round(b * w); x++) if (A(x, y) > 128) { hit = x; break; } if (hit >= 0) break; } const r0 = blobs((x, yy) => A(x, yy) > 200 && lum(x, yy) > 235, [[a, b]], y / h, Math.min(1, (y + h * 0.08) / h))[0]; return r0 || [Math.round((a + b) / 2 * w), y]; };
      Object.assign(m, { deck: [top, bot + 1], span: [l, r + 1], pylons: [pylon(0, 0.5), pylon(0.5, 1)] });
    } else if (find === 'gate') {
      Object.assign(m, { lamps: blobs(warm, [[0, 0.5], [0.5, 1]], 0, 0.45) });
    } else if (find === 'plaza') {
      // the basin: its top rim's middle (the first solid row of the central fifth) and the water line under it (the first row
      // below the rim at mid-width that is darker again -- the water's surface inside the bowl)
      let rim = 0; for (; rim < h; rim++) { let hit = false; for (let x = Math.round(w * 0.4); x < Math.round(w * 0.6); x++) if (A(x, rim) > 200) { hit = true; break; } if (hit) break; }
      let water = rim + 1; const cx = Math.round(w / 2); while (water < h * 0.7 && lum(cx, water) > 120) water++;
      Object.assign(m, { bowl: [cx, water], rim, lamps: blobs(warm, [[0, 0.4], [0.6, 1]], 0, 0.5) });
    } else if (find === 'tower') {
      // the lantern: the brightest blob in the top 15%
      Object.assign(m, { lantern: blobs((x, y) => A(x, y) > 200 && lum(x, y) > 245, [[0, 1]], 0, 0.15)[0] });
    }
    const pv = document.createElement('canvas'); pv.width = w; pv.height = h; const pg = pv.getContext('2d'); pg.fillStyle = '#0d2a40'; pg.fillRect(0, 0, w, h); pg.drawImage(o, 0, 0);
    pg.fillStyle = '#ff0'; const dot = (p) => p && pg.fillRect(p[0] - 2, p[1] - 2, 4, 4);
    (m.pylons || []).forEach(dot); (m.lamps || []).forEach(dot); dot(m.bowl); dot(m.lantern);
    if (m.deck) { pg.fillStyle = 'rgba(255,0,0,0.7)'; pg.fillRect(m.span[0], m.deck[0], m.span[1] - m.span[0], 1); pg.fillRect(m.span[0], m.deck[1] - 1, m.span[1] - m.span[0], 1); }
    return { b64: await encode(o, q), meta: m, box, k, preview: pngOf(pv) };
  }, { b64: fpng(name), W, q: QF.far, find });
  for (const [key, name, W] of [['bridge', 'most', FAR_W.bridge], ['gate', 'brama-przyczolka', FAR_W.gate], ['plaza', 'plac-fontanna', FAR_W.plaza], ['tower', 'wieza-brzegu', 4096]]) {
    const r = await piece(name, W, key);
    far[key] = r.b64; meta.far[key] = r.meta; previews['far-' + key + '.png'] = r.preview;
    log.push({ part: 'far ' + key, size: [r.meta.w, r.meta.h], packageBox: r.box, scale: Math.round(r.k * 1000) / 1000, anchors: r.meta, quality: QF.far });
  }
  // the seamless strips: resampled periodically, lossy, no alpha; the seam checked on the decoded WebP
  const strip = async (name, H, q) => page.evaluate(async ({ b64, H, q }) => {
    const c = await load(b64), w = Math.round(c.width * H / c.height), o = resampleTile(c, w, H, 'x'), b = await encode(o, q);
    const im = new Image(); im.src = 'data:image/webp;base64,' + b; await im.decode();
    const t = document.createElement('canvas'); t.width = w; t.height = H; t.getContext('2d').drawImage(im, 0, 0);
    const d = t.getContext('2d').getImageData(0, 0, w, H).data; let diff = 0, inner = 0, sum = 0;
    for (let y = 0; y < H; y++) for (let k = 0; k < 3; k++) { diff = Math.max(diff, Math.abs(d[y * w * 4 + k] - d[(y * w + w - 1) * 4 + k])); for (let x = 0; x < w - 1; x++) { const s = Math.abs(d[(y * w + x) * 4 + k] - d[(y * w + x + 1) * 4 + k]); inner = Math.max(inner, s); sum += s; } }
    return { b64: b, w, h: H, diff, inner, mean: Math.round(sum / (H * 3 * (w - 1)) * 10) / 10 };
  }, { b64: fpng(name), H, q });
  for (const [key, name, H, q] of [['water', 'woda', FAR_H.water, QF.water], ['wall', 'mur-nabrzeza', FAR_H.wall, QF.wall]]) {
    const r = await strip(name, H, q);
    far[key] = r.b64; meta.far[key] = { w: r.w, h: r.h };
    log.push({ part: 'far ' + key + ' tile', size: [r.w, r.h], seamStep: r.diff, innerMaxStep: r.inner, innerMeanStep: r.mean, quality: q });
  }
}

// ---- the module
const url = (b64) => 'data:image/webp;base64,' + b64;
const bytesOf = (b64) => Buffer.from(b64, 'base64');
const lines = [
  '// GG-CITY-RASTER-01 / -02: the Core City\'s painted bitmaps (background, waterfront, Core tower, 10 building types x',
  '// roof / floor / base, the stage elements: crane, signs, monorail track + train, sky bridge, drone; Drugi brzeg: bridge,',
  '// bridgehead gate, water, quay wall, square + fountain, Shore Tower), WebP as data: URLs (release graph = JS/CSS only).',
  '// Built by tools/build-city-raster.mjs from four packages generated in ChatGPT: GLITCH_GULP_Core_City_Asset_Pack_v1,',
  '// GLITCH_GULP_Nabrzeze_FINAL, GLITCH_GULP_Core_City_Paczka_B_FINAL, GLITCH_GULP_Drugi_Brzeg_FINAL;',
  '// drawn by drawCityRasterScene() (the Centrum) and drawShoreRasterScene() (Drugi brzeg) in game.js.',
  'export const CITY_RASTER_META = ' + JSON.stringify(meta) + ';',
  'export const CITY_RASTER_DATA = {',
  `  bg: '${url(data.bg)}',`,
  `  waterfront: '${url(data.waterfront)}',`,
  `  tower: '${url(data.tower)}',`,
  '  mod: {',
  ...TYPES.map((t, i) => { const id = t.slice(0, 2), m = data.mod[id]; return `    '${id}': { roof: '${url(m.roof)}', floor: '${url(m.floor)}', base: '${url(m.base)}' }${i < TYPES.length - 1 ? ',' : ''}`; }),
  '  },',
  '  stage: {',
  `    crane: '${url(stage.crane)}', mast: '${url(stage.mast)}', track: '${url(stage.track)}', pillar: '${url(stage.pillar)}',`,
  `    train: '${url(stage.train)}', bridge: '${url(stage.bridge)}', drone: '${url(stage.drone)}',`,
  `    signV: { ${SIGN_COLORS.map((c) => `${c}: '${url(stage.signV[c])}'`).join(', ')} },`,
  `    signH: { ${SIGN_COLORS.map((c) => `${c}: '${url(stage.signH[c])}'`).join(', ')} }`,
  '  },',
  '  far: {',
  ...FAR_KEYS.map((k, i) => `    ${k}: '${url(far[k])}'${i < FAR_KEYS.length - 1 ? ',' : ''}`),
  '  }',
  '};',
  ''
];
const file = path.join(ROOT, 'city-raster.js');
fs.writeFileSync(file, lines.join('\n'));
const stageParts = [['crane', stage.crane], ['mast', stage.mast], ['track', stage.track], ['pillar', stage.pillar], ['train', stage.train], ['bridge', stage.bridge], ['drone', stage.drone], ...SIGN_COLORS.flatMap((c) => [['signV/' + c, stage.signV[c]], ['signH/' + c, stage.signH[c]]])].map(([n, b]) => ['stage/' + n, b]);
const parts = [['bg', data.bg], ['waterfront', data.waterfront], ['tower', data.tower], ...TYPES.flatMap((t) => ['roof', 'floor', 'base'].map((m) => [t + '/' + m, data.mod[t.slice(0, 2)][m]])), ...stageParts, ...FAR_KEYS.map((k) => ['far/' + k, far[k]])];
const sums = parts.map(([n, b]) => ({ n, bytes: bytesOf(b).length, sha256: crypto.createHash('sha256').update(bytesOf(b)).digest('hex') }));
for (const [n, b] of Object.entries(previews)) fs.writeFileSync(path.join(OUT, n), Buffer.from(b, 'base64'));
if (CHECK) {
  const got = await page.evaluate(async (list) => { const out = []; for (const [n, b] of list) { const img = new Image(); img.src = 'data:image/webp;base64,' + b; await img.decode(); out.push([n, img.naturalWidth, img.naturalHeight]); } return out; }, parts);
  const want = { bg: [meta.bg.w, meta.bg.h], waterfront: [meta.waterfront.w, meta.waterfront.h], tower: [meta.tower.w, meta.tower.h] };
  for (const t of TYPES) for (const m of ['roof', 'floor', 'base']) want[t + '/' + m] = [MODULE_W, meta.mod[t.slice(0, 2)][m]];
  const MS = meta.stage;
  Object.assign(want, { 'stage/crane': [MS.crane.w, MS.crane.h], 'stage/mast': [MS.mast.w, MS.mast.h], 'stage/track': [MS.track.w, MS.track.h], 'stage/pillar': [MS.pillar.w, MS.pillar.h], 'stage/train': [MS.train.w, MS.train.h], 'stage/bridge': [MS.bridge.w, MS.bridge.h], 'stage/drone': [MS.drone.w, MS.drone.h] });
  for (const c of SIGN_COLORS) { want['stage/signV/' + c] = [MS.signV.w, MS.signV.h]; want['stage/signH/' + c] = [MS.signH.w, MS.signH.h]; }
  for (const k of FAR_KEYS) want['far/' + k] = [meta.far[k].w, meta.far[k].h];
  const bad = got.filter(([n, w, h]) => want[n][0] !== w || want[n][1] !== h);
  console.log(bad.length ? 'CHECK FAIL ' + JSON.stringify(bad) : `CHECK PASS: ${got.length} bitmaps decode at their logged sizes`);
  if (bad.length) process.exitCode = 1;
}
await browser.close();
fs.writeFileSync(path.join(OUT, 'export-log.json'), JSON.stringify({ log, meta, files: sums, moduleBytes: fs.statSync(file).size }, null, 2));
for (const e of log) console.log(e.part.padEnd(26), JSON.stringify(e.size), e.lamps != null ? 'lamps ' + e.lamps : '', e.core ? 'core ' + e.core : '');
console.log('city-raster.js', fs.statSync(file).size, 'bytes; images', sums.reduce((a, s) => a + s.bytes, 0), 'bytes');
