// GG-OBJ-CONTRAST-01 evidence + checks: real Arena frames from the game's own renderer, BASE checkout vs the candidate (the owner's
// `mocno` set), the same staged scene in both.
//   node qa/objcontrast1.mjs --root=BASE_DIR [--shots=phone-small,phone-big,pc-small,cg-small] [--sectors=p,d,o,k,g,R] [--tag=-x]
//                            [--nosheets] [--nomem] [--nopopin] [--nooff] [--nobuild] [--proc (process memory: only with no other browser running)]
// Scene (staged by QA, described here because it is not a natural round): an Arena round on seed 2024 (the same layout everywhere),
// the camera on the sector's centroid block; one object of each of the 21 kinds is MOVED by QA into rows T1..T6 from the view's
// top-left (as many rows as fit above the vortex), the other objects stay where the round put them; the player's vortex sits at the
// bottom centre of the view with radius `small` (T2) or `big` (T4) and the zoom the game would settle on for that radius. So every
// frame shows objects the vortex may eat (T1-T2 / T1-T4) and locked ones (T3+ / T5-T6). No update() runs after staging (nothing is eaten).
// Measured per frame (same method for base and candidate):
//   edge contrast: object pixels = the frame minus the same frame rendered with no objects (|diff| > 24); across the outer edge of
//     each object's pixels, |L(2 px inside) - L(3 px outside, the floor)| along the edge's normal (L = Rec.709 luma, 0-255) --
//     median per object, then median of the edible / locked objects in the frame;
//   lot luma / chroma: mean luma and mean max-min channel spread of the no-object frame (the toned lots show here);
//   still repaints: CityFloor chunk paints over 60 still frames after 40 warm-up frames (must be 0);
//   render ms: mean Game.render() wall time over 30 frames (machine-dependent, informative only: perf1 --bench is the measure).
// Checks: OFF = the candidate with ?objContrast=off&lotStep=on (loopback QA switches) draws every staged PC frame pixel-identical to the
// base (nothing else changed; since GG-ROAD-CAMPAIGN-RASTER-01 also &road=base: the old road); STEP (round 7) = with ?objContrast=off alone those frames are pixel-identical to the base too -- the painted
// lots' step shadow goes only with the contrast on, so `&lotStep=on` is redundant in OFF (kept as a belt-and-braces switch);
// FLOOR (round 8) = in every candidate scene the round's lot luma AND chroma are below the base's (the toning is really on in a round);
// WELCOME (rounds 7-8) = the welcome scene's floor (SCREEN_FLOOR) hashes equal to the base with ?road=base (round 2 of GG-ROAD-CAMPAIGN-RASTER-01: by default the menu draws the even road, a separate check), and the same scene with the
// contrast forced on hashes differently (positive control: painted, decoded lots are in the frame); BUILD (round 5: the outlined copies are ready-made, objects-contrast-2.js / -3.js from tools/build-object-contrast.mjs) =
// both modules hold the 21 kinds of objects-raster-*.js with both copies, were built from the bitmap modules in the repo now (the sha256
// in their header), and every entry's w = 2 x half x q, half = the game's own (OBJECT_RASTER_META), 0.5 <= k <= 1 (the byte-for-byte
// rebuild is the tool's own --check); MEM = the decoded copies vs the bitmaps the base decodes, at 2 px / 3 px, in a round: asking each
// kind for one copy decodes only that one (21, round 6), asking for both decodes 42; no bitmap itself is decoded, net memory below 0, plus the renderer processes' private memory (Windows, informative); POP = a real phone round with
// the real clock, started as soon as the menu is up, base and candidate: time until the kinds in the first frame and all 21 kinds can be
// drawn as bitmaps / outlined copies (decode only since round 5: nothing is computed in the browser).
// Output: qa/out/20261204-obiekty-kontrast<tag>/zrzuty-final/<base|kandydat>/<frame>-<size>-<sector>.png, final-<strefa>.png (< 5 MB),
// metrics.json, summary.txt
import fs from 'node:fs';
import path from 'node:path';
import { execSync } from 'node:child_process';
import { serve, openGame, veteranSave, QA_RANDOM, OUT, ROOT, isMain, report } from './lib.mjs';

const opt = (k, d) => { const a = process.argv.find(x => x.startsWith(`--${k}=`)); return a ? a.slice(k.length + 3) : d; };
const flag = (k) => process.argv.includes(`--${k}`);
const FRAMES = { phone: { w: 390, h: 844, mobile: true, dsf: 3 }, pc: { w: 1920, h: 1080, mobile: false, dsf: 1 }, cg: { w: 800, h: 450, mobile: false, dsf: 1 } };
const SECTORS = { p: ['Plac', 'plac'], d: ['Dachy', 'dachy'], o: ['Port', 'port'], k: ['Park', 'park'], g: ['Galeria', 'galeria'], R: ['Rdzeń', 'rdzen'] };
const SIZES = { small: 1, big: 3 };   // the vortex's size tier index: T2 / T4
const ORDER = ['fragment', 'kapsula', 'lawka', 'kiosk', 'skrzynia', 'latarnia', 'drzewo', 'znacznik', 'samochod', 'wezel', 'pylon', 'pawilon', 'billboard', 'magazyn', 'landmark', 'autobus', 'tramwaj', 'ciezarowka', 'wiezowiec', 'maszt', 'kopula'];
const FROZEN_T = 600000;
const TAG = opt('tag', '');
const DIR = path.join(OUT, '20261204-obiekty-kontrast' + TAG);
const SHOTS = path.join(DIR, 'zrzuty-final');
const SHEET_MAX = 5000000;   // 5 MB in decimal bytes (the size a file browser and the coordinator report)
const SHOT_SET = ['phone-small', 'phone-big', 'pc-small', 'cg-small'];   // frame-size pairs (the owner's final set)

/** A served copy of a checkout whose game.js also exports what this script reads (QA-only; the game's own export list is untouched). */
export function exportedRoot(root, name) {
  const dir = path.join(DIR, '.root-' + name);
  fs.rmSync(dir, { recursive: true, force: true });
  fs.mkdirSync(dir, { recursive: true });
  for (const f of fs.readdirSync(root)) if (/\.(js|html|css)$/.test(f) && f !== 'game.js') fs.copyFileSync(path.join(root, f), path.join(dir, f));
  const src = fs.readFileSync(path.join(root, 'game.js'), 'utf8');
  fs.writeFileSync(path.join(dir, 'game.js'), src + `\nexport { OBJECT_RASTER as __qaRaster, OBJECT_RASTER_META as __qaMeta };\n`);
  return dir;
}

async function session(url, frame, query) {
  const f = FRAMES[frame];
  const g = await openGame(url, { viewport: { width: f.w, height: f.h }, mobile: f.mobile, deviceScaleFactor: f.dsf, initScript: QA_RANDOM, query });
  const s = await veteranSave(g.page, { missions: 29, coins: 800, runsPlayed: 12 });
  await g.page.evaluate((v) => localStorage.setItem('vectorHoleSave_v1', JSON.stringify(v)), s);
  await g.page.reload();
  await g.page.waitForFunction(() => window.game && window.__qaBridge && window.__qaBridge.ready && window.game.state);
  return g;
}

async function stage(page, sector, tierIdx) {
  return page.evaluate(({ sector, tierIdx, ORDER, FROZEN_T }) => {
    const g = window.game;
    const real = window.__realNow || (window.__realNow = performance.now.bind(performance));
    window.__qaSeedRandom(2024);
    g.applyGfx(2);
    g.startRound({ seed: 2024 });
    if (g.rafId) cancelAnimationFrame(g.rafId);
    g.running = false;
    performance.now = () => FROZEN_T;
    for (let k = 0; k < 4; k++) g.update(1 / 60);
    const rows = ['pppkkkkk', 'ppppkkkk', 'ppppkkkd', 'oopRRkdd', 'oooRRddd', 'ooogggdd', 'oogggggd', 'oogggggg'];
    let sx = 0, sy = 0, n = 0;
    rows.forEach((row, j) => [...row].forEach((c, i) => { if (c === sector) { sx += i; sy += j; n++; } }));
    const cx = (sx / n + 0.5) * 375, cy = (sy / n + 0.5) * 375;
    const p = g.player, T = CONFIG.sizeTiers;
    p.radius = T[tierIdx].minRadius + 2;
    const zc = CONFIG.juice.zoom, growT = Math.max(0, Math.min(1, (p.radius - zc.startRadius) / (zc.endRadius - zc.startRadius)));
    let zoom = (zc.max + (zc.min - zc.max) * Math.sqrt(growT)) * g.viewScale;
    zoom = Math.min(zoom, zc.holeScreenFrac * Math.min(g.width, g.height) / p.radius);
    zoom = Math.max(zoom, zc.floor, g.width / WORLD_W, g.height / WORLD_H);
    // the rows stay clear of the HUD (top bar, leaderboard on the right, minimap bottom-left)
    const vw = g.width / zoom, vh = g.height / zoom, left = cx - vw / 2 + vw * 0.04, top = cy - vh / 2 + vh * 0.13, right = cx + vw / 2 - vw * (g.width > g.height ? 0.2 : 0.04);
    // the vortex at the bottom centre; rows T1.. from the top-left down to just above it
    p.x = cx; p.y = cy + vh / 2 - p.radius * 1.25 - 12;
    const floorY = p.y - p.radius * 1.3 - 10;
    const pick = {};
    for (const o of g.objects) if (!pick[o.subtype] && !o.eating) pick[o.subtype] = o;
    const facts = { sector, tierIdx, radius: p.radius, zoom: +zoom.toFixed(3), placed: [], left: [] };
    let x = left, y = top, rowH = 0;
    for (const k of ORDER) {
      const o = pick[k];
      if (!o) continue;
      const w = o.radius * 2 * 1.3 + 6, h = o.radius * 2 * 1.25 + 6;
      if (x + w > right) { x = left; y += rowH; rowH = 0; }
      if (y + h > floorY) { facts.left.push(k); continue; }
      o.x = x + w / 2; o.y = y + h / 2; x += w; rowH = Math.max(rowH, h);
      facts.placed.push(k);
    }
    g.zoom = zoom;
    g.camera.x = cx; g.camera.y = cy;
    g.lastSizeTierId = T[tierIdx].id;
    if (g.updateHUD) g.updateHUD();   // the tier chip shows the staged vortex
    g.banner = null; g.bannerQueue = [];
    g.particles = []; g.ripples = []; g.floatTexts = []; g.shake = 0; g.flashAlpha = 0;
    facts.edible = facts.placed.filter(k => g.holeCanEat(p, g.objects.find(o => o === pick[k])));
    facts.dpr = g.dpr;
    return facts;
  }, { sector, tierIdx, ORDER, FROZEN_T });
}

async function paintAfterDecode(page, waitMs) {
  const draw = () => page.evaluate(() => { for (let k = 0; k < 6; k++) window.game.render(window.performance.now() / 1000); });
  await draw();
  await page.waitForTimeout(waitMs);
  await draw();
}

/** Edge contrast, lot luma/chroma, still repaints and render time of the staged frame (see the header). */
async function measure(page) {
  return page.evaluate(() => {
    const g = window.game, ctx = g.ctx, cv = ctx.canvas, W = cv.width, H = cv.height, real = window.__realNow;
    const grab = () => { ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); const d = ctx.getImageData(0, 0, W, H).data; ctx.restore(); return d; };
    const t = window.performance.now() / 1000;
    g.render(t); const A = grab();
    let hash = 2166136261; for (let i = 0; i < A.length; i += 1) hash = Math.imul(hash ^ A[i], 16777619) >>> 0;
    const keep = g.objects; g.objects = [];
    g.render(t); const B = grab();
    g.objects = keep; g.render(t);
    const N = W * H, M = new Uint8Array(N);
    for (let i = 0; i < N; i++) { const p = i * 4; if (Math.abs(A[p] - B[p]) + Math.abs(A[p + 1] - B[p + 1]) + Math.abs(A[p + 2] - B[p + 2]) > 24) M[i] = 1; }
    const L = (d, i) => 0.2126 * d[i * 4] + 0.7152 * d[i * 4 + 1] + 0.0722 * d[i * 4 + 2];
    const med = (a) => { if (!a.length) return null; const s = a.slice().sort((x, y) => x - y); return +s[s.length >> 1].toFixed(1); };
    const z = g.zoom * g.dpr, ox = W / 2 - g.camera.x * z, oy = H / 2 - g.camera.y * z;
    const per = { edible: [], locked: [] };
    for (const o of g.objects) {
      if (o.eating) continue;
      const sx = ox + o.x * z, sy = oy + o.y * z, rr = o.radius * 1.45 * z;
      if (sx + rr < 0 || sy + rr < 0 || sx - rr >= W || sy - rr >= H || rr < 4) continue;
      const x0 = Math.max(1, Math.floor(sx - rr)), x1 = Math.min(W - 2, Math.ceil(sx + rr)), y0 = Math.max(1, Math.floor(sy - rr)), y1 = Math.min(H - 2, Math.ceil(sy + rr));
      // across the edge: 2 device px inside the object's pixels vs 2 px outside on the floor, along the edge's normal
      const diffs = [], st = Math.max(2, Math.round(g.dpr));
      for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
        const i = y * W + x;
        if (!M[i]) continue;
        for (const [dx, dy] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) {
          if (M[i + dy * W + dx]) continue;
          const xi = x - dx * st, yi = y - dy * st, xo = x + dx * (st + 1), yo = y + dy * (st + 1);
          if (xi < 0 || yi < 0 || xo < 0 || yo < 0 || xi >= W || xo >= W || yi >= H || yo >= H) break;
          const ii = yi * W + xi, io = yo * W + xo;
          if (M[ii] && !M[io]) diffs.push(Math.abs(L(A, ii) - L(A, io)));
          break;
        }
      }
      if (diffs.length < 8) continue;
      per[g.holeCanEat(g.player, o) ? 'edible' : 'locked'].push(med(diffs));
    }
    let lum = 0, chroma = 0, n = 0;
    for (let i = 0; i < N; i += 7) { const p = i * 4; lum += L(B, i); chroma += Math.max(B[p], B[p + 1], B[p + 2]) - Math.min(B[p], B[p + 1], B[p + 2]); n++; }
    for (let k = 0; k < 40; k++) g.render(t);
    const r0 = g.cityFloor.renders;
    for (let k = 0; k < 60; k++) g.render(t);
    const still = g.cityFloor.renders - r0;
    const s0 = real();
    for (let k = 0; k < 30; k++) g.render(t);
    const ms = (real() - s0) / 30;
    return {
      hash: hash.toString(16), edgeEdible: med(per.edible), edgeLocked: med(per.locked), nEdible: per.edible.length, nLocked: per.locked.length,
      floorLuma: +(lum / n).toFixed(1), floorChroma: +(chroma / n).toFixed(1), stillRepaints: still, renderMs: +ms.toFixed(2)
    };
  });
}

/** Rounds 7-8: the welcome scene's floor (SCREEN_FLOOR, the menu / first-run hub) is not a round's floor -- its lots stay the base look
 *  (GG-ROAD-CAMPAIGN-RASTER-01 round 2: its road is the round's even road; `query` '?road=base' draws the old road for the pixel compare).
 *  Draws a 640x400 view of it over an Arena district (world 1600, 1600: painted lots), the chunks repainted every 150 ms (at least 12 times) until
 *  three draws in a row agree (the lot textures decoded), and returns the FNV-1a hash of the pixels ('unstable:<hash>' if they never agree,
 *  'blank:<hash>' if the floor does not cover >= 95 % of the frame -- round 8: r7's hash was of an empty canvas).
 *  `contrast` true = the positive control: the same scene with SCREEN_FLOOR.contrast forced on (the round's toning) -- on the candidate it
 *  must differ from the base, which proves the frame holds painted, decoded lots (the base has no such flag: there it changes nothing). */
async function welcomeFloorHash(url, contrast = false, query = '') {
  const g = await session(url, 'pc', query);
  try {
    return await g.page.evaluate(async (contrast) => {
      const m = await import(document.querySelector('script[type="module"][src]').src);
      const F = m.SCREEN_FLOOR, cv = document.createElement('canvas'); cv.width = 640; cv.height = 400;
      const was = F.contrast;
      if (contrast) F.contrast = true;
      const c = cv.getContext('2d'), hash = () => { const d = c.getImageData(0, 0, 640, 400).data; let a = 0x811c9dc5; for (let i = 0; i < d.length; i++) a = Math.imul(a ^ d[i], 16777619); return (a >>> 0).toString(16); };
      let prev = '', cur = '', same = 0;
      for (let i = 0; i < 40 && (same < 3 || i < 12); i++) {   // at least 12 draws (~1.8 s: the lot textures decode first)
        await new Promise(res => setTimeout(res, 150));
        // draw() paints in world coordinates: the canvas is moved onto the view (r7 drew with no transform -- the chunks landed
        // outside the canvas and the hash was of an empty frame; round 8)
        F.clearChunks(); c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, 640, 400); c.setTransform(1, 0, 0, 1, 320 - 1600, 200 - 1600);
        F.draw(c, { cx: 1600, cy: 1600, hw: 320, hh: 200, zoom: 1, dpr: 1, gfx: 1 }, null);
        c.setTransform(1, 0, 0, 1, 0, 0);
        cur = hash(); same = cur === prev ? same + 1 : 0; prev = cur;
      }
      F.contrast = was; F.clearChunks();
      const d = c.getImageData(0, 0, 640, 400).data; let opaque = 0;
      for (let i = 3; i < d.length; i += 4) if (d[i] === 255) opaque++;
      if (opaque < 640 * 400 * 0.95) return 'blank:' + cur;   // the floor must cover the frame
      return same >= 3 ? cur : 'unstable:' + cur;
    }, contrast);
  } finally { await g.browser.close(); }
}

/** The pictures a round decodes at 2 px and 3 px (real clock): the candidate's outlined copies -- first one per kind (the locked `big`
 *  copy only: round 6 decodes only the copy drawn), then both -- against the bitmaps the base decodes (each its whole sprite canvas, RGBA); how many plain bitmaps the candidate decoded (0 with the outlines on), whether every
 *  copy's half size is the game's own. */
async function memory(page) {
  return page.evaluate(async (ORDER) => {
    const m = await import(document.querySelector('script[type="module"][src]').src);
    const R = m.__qaRaster, out = {};
    const frozen = performance.now; performance.now = window.__realNow || frozen;
    try {
      for (const q of [2, 3]) {
        R.setMax(0); R.setMax(q); if (q === 3) R.fit(9);
        const t0 = performance.now(), sizes = {};
        for (const k of ORDER) { const w = 2 * m.__qaMeta[k].half * q; sizes[k] = w * w * 4; }   // the sprite canvas of each bitmap (decoded RGBA)
        const settle = async () => {
          let ok = false;
          while (!ok && performance.now() - t0 < 20000) {
            await new Promise(r => setTimeout(r, 25));
            ok = ORDER.every(k => R.imgs[q][k] && R.ready(R.imgs[q][k]));
          }
          return ok;
        };
        const count = () => ORDER.reduce((a, k) => { const e = R.imgs[q][k]; return a + (e && !(e instanceof Image) ? ['eat', 'big'].filter(md => e[md] && e[md].naturalWidth).length : 0); }, 0);
        for (const k of ORDER) R.get(k, m.__qaMeta[k].r);
        const oneReady = await settle(), oneCopies = count(), oneEat = ORDER.filter(k => R.imgs[q][k] && R.imgs[q][k].eat).length;
        for (const k of ORDER) R.get(k, m.__qaMeta[k].r, true);
        const done = await settle();
        let bytes = 0, plain = 0, copies = 0, halfOk = true;
        for (const k of ORDER) {
          const e = R.imgs[q][k];
          if (!e) continue;
          if (e instanceof Image) { plain++; bytes += e.naturalWidth * e.naturalHeight * 4; continue; }
          for (const mode of ['eat', 'big']) { const im = e[mode]; if (im && im.naturalWidth) { copies++; bytes += im.naturalWidth * im.naturalHeight * 4; } }
          for (const ed of [true, false]) { const b = R.get(k, m.__qaMeta[k].r, ed); if (!b || !b.c || b.half !== m.__qaMeta[k].half || b.c.w !== 2 * m.__qaMeta[k].half * q) halfOk = false; }
        }
        const srcMB = Object.values(sizes).reduce((a, b) => a + b, 0) / 1048576;
        out['q' + q] = { oneReady, oneCopies, oneEat, allReady: done, wallMs: Math.round(performance.now() - t0), bitmapsMB: +srcMB.toFixed(2), decodedMB: +(bytes / 1048576).toFixed(2), copies, plainBitmaps: plain, netMB: +(bytes / 1048576 - srcMB).toFixed(2), halfOk };
      }
    } finally { performance.now = frozen; }
    return out;
  }, ORDER);
}

/** BUILD: the ready-made copies match the bitmap modules in the repo now (see the header). */
export async function buildCheck(root = ROOT) {
  const { pathToFileURL } = await import('node:url');
  const crypto = await import('node:crypto');
  const out = {};
  for (const q of [2, 3]) {
    const cf = path.join(root, `objects-contrast-${q}.js`), rf = path.join(root, `objects-raster-${q}.js`);
    if (!fs.existsSync(cf)) { out['q' + q] = { missing: true }; continue; }
    const head = fs.readFileSync(cf, 'utf8').slice(0, 2000), sha = crypto.createHash('sha256').update(fs.readFileSync(rf)).digest('hex');
    const C = (await import(pathToFileURL(cf).href))[`OBJECT_CONTRAST_${q}PX`], Rm = (await import(pathToFileURL(rf).href))[`OBJECT_RASTER_${q}PX`];
    const kinds = Object.keys(Rm), bad = [];
    for (const k of kinds) {
      const e = C[k];
      if (!e || e.w !== 2 * e.half * q || !['eat', 'big'].every(md => e[md] && /^data:image\/webp;base64,/.test(e[md].src) && e[md].k >= 0.5 && e[md].k <= 1 && Number.isFinite(e[md].x) && Number.isFinite(e[md].y))) bad.push(k);
    }
    const ks = kinds.map(k => C[k] ? [+C[k].eat.k.toFixed(3), +C[k].big.k.toFixed(3)] : null);
    out['q' + q] = { kinds: kinds.length, sameKinds: Object.keys(C).length === kinds.length && kinds.every(k => C[k]), builtFromRepoBitmaps: head.includes(`sha256 ${sha}`), bad, moduleBytes: fs.statSync(cf).size, kEatMin: Math.min(...ks.filter(Boolean).map(x => x[0])), kEatMax: Math.max(...ks.filter(Boolean).map(x => x[0])), kBigMin: Math.min(...ks.filter(Boolean).map(x => x[1])), kBigMax: Math.max(...ks.filter(Boolean).map(x => x[1])) };
  }
  return out;
}

/** Private bytes of every headless Chromium process now (Windows; one browser at a time). Informative only. */
function procMB() {
  try {
    const out = execSync('powershell -NoProfile -Command "(Get-Process -ErrorAction SilentlyContinue chrome-headless-shell,chrome | Where-Object { $_.Path -like \'*ms-playwright*\' } | Measure-Object PrivateMemorySize64 -Sum).Sum"', { encoding: 'utf8' });
    return +(Number(out.trim()) / 1048576).toFixed(1);
  } catch (e) { return null; }
}

/** A phone round at 3 px with the real clock and the game's own loop, as soon as the menu is up: when can the kinds of the first frame and
 *  all 21 kinds be drawn as their picture (base: the bitmap decoded; candidate: both outlined copies decoded). */
export async function popin(url) {
  const g = await session(url, 'phone', '');
  try {
    return await g.page.evaluate(async (ORDER) => {
      const m = await import(document.querySelector('script[type="module"][src]').src);
      const gm = window.game;
      window.__qaSeedRandom(2024);
      gm.applyGfx(2);
      const t0 = performance.now();
      gm.startRound({ seed: 2024 });
      const firstKinds = new Set(), res = { firstKinds: 0, firstMs: null, allMs: null };
      for (let i = 0; i < 800; i++) {
        await new Promise(r => setTimeout(r, 25));
        const q = m.__qaRaster.q;
        if (!q) continue;
        if (!firstKinds.size) for (const o of gm.objects) if (m.__qaMeta[o.subtype] && gm.isInView(o.x, o.y, o.radius * 2)) firstKinds.add(o.subtype);
        const ready = (k) => { const e = m.__qaRaster.imgs[q][k]; return !!(e && m.__qaRaster.ready(e)); };
        if (res.firstMs == null && firstKinds.size && [...firstKinds].every(ready)) res.firstMs = Math.round(performance.now() - t0);
        if (ORDER.every(ready)) { res.allMs = Math.round(performance.now() - t0); break; }
      }
      res.firstKinds = firstKinds.size; res.q = m.__qaRaster.q;
      return res;
    }, ORDER);
  } finally { await g.browser.close(); }
}

/** One sheet per sector: rows = frame x size, columns base | kandydat, scaled down until the PNG is under 5 MB. */
async function sheets(shots, sectors) {
  const { chromium } = await import('./lib.mjs');
  const browser = await chromium.launch();
  const out = {};
  try {
    const page = await browser.newPage();
    for (const sec of sectors) {
      const cells = [];
      for (const [fr, size] of shots.map(x => x.split('-'))) cells.push({ fr, size, files: ['base', 'kandydat'].map(v => path.join(SHOTS, v, `${fr}-${size}-${sec}.png`)) });
      const data = cells.map(c => ({ ...c, files: c.files.map(f => fs.existsSync(f) ? 'data:image/png;base64,' + fs.readFileSync(f).toString('base64') : null) }));
      const file = path.join(SHOTS, `final-${SECTORS[sec][1]}.png`);
      let colw = 900, b64 = '';
      for (let tries = 0; tries < 8; tries++) {
        b64 = await page.evaluate(async ({ data, title, COLW }) => {
          const load = (u) => new Promise((res) => { if (!u) return res(null); const im = new Image(); im.onload = () => res(im); im.onerror = () => res(null); im.src = u; });
          const HEAD = 40, LAB = 26, cols = ['BAZA', 'KANDYDAT (mocno)'];
          const rows = [];
          for (const c of data) {
            const ims = await Promise.all(c.files.map(load)), any = ims.find(Boolean);
            if (!any) continue;
            const crop = c.fr === 'phone' ? [0, any.naturalHeight * 0.08, any.naturalWidth, any.naturalHeight * 0.92] : [0, 0, any.naturalWidth, any.naturalHeight];
            rows.push({ c, ims, crop, h: Math.round(COLW * crop[3] / crop[2]) });
          }
          const cv = document.createElement('canvas');
          cv.width = COLW * 2; cv.height = HEAD + rows.reduce((a, r) => a + r.h + LAB, 0);
          const g = cv.getContext('2d');
          g.fillStyle = '#0b0f17'; g.fillRect(0, 0, cv.width, cv.height);
          g.fillStyle = '#f2f8ff'; g.font = '700 20px sans-serif'; g.textBaseline = 'middle';
          cols.forEach((v, i) => g.fillText(`${title}: ${v}`, i * COLW + 12, HEAD / 2));
          let y = HEAD;
          for (const r of rows) {
            g.fillStyle = '#9fb2c8'; g.font = '600 15px sans-serif';
            g.fillText(`${r.c.fr} · wir ${r.c.size === 'small' ? 'mały (T2)' : 'duży (T4)'}`, 12, y + LAB / 2);
            y += LAB;
            r.ims.forEach((im, i) => { if (im) { g.imageSmoothingQuality = 'high'; g.drawImage(im, r.crop[0], r.crop[1], r.crop[2], r.crop[3], i * COLW, y, COLW, r.h); } });
            y += r.h;
          }
          return cv.toDataURL('image/png').split(',')[1];
        }, { data, title: SECTORS[sec][0], COLW: colw });
        if (b64.length * 0.75 < SHEET_MAX) break;
        colw = Math.floor(colw * 0.85);
      }
      fs.writeFileSync(file, Buffer.from(b64, 'base64'));
      const bytes = fs.statSync(file).size;
      out[sec] = { file: path.relative(ROOT, file), bytes, MB: +(bytes / 1e6).toFixed(2), under5MB: bytes < SHEET_MAX, colw };
      console.log(`  sheet ${out[sec].file} (${bytes} B = ${out[sec].MB} MB, ${colw} px per column)`);
    }
  } finally { await browser.close(); }
  return out;
}

async function shoot(url, name, query, shots, sectors, metrics) {
  const dir = path.join(SHOTS, name);
  fs.mkdirSync(dir, { recursive: true });
  metrics.errors[name] = [];
  const frames = [...new Set(shots.map(x => x.split('-')[0]))];
  for (const frame of frames) {
    const g = await session(url, frame, query);
    const sizes = shots.filter(x => x.startsWith(frame + '-')).map(x => x.split('-')[1]);
    try {
      let first = true;
      for (const sec of sectors) for (const size of sizes) {
        const facts = await stage(g.page, sec, SIZES[size]);
        await paintAfterDecode(g.page, first ? 2500 : 300);
        first = false;
        if (name !== 'off') await g.page.screenshot({ path: path.join(dir, `${frame}-${size}-${sec}.png`) });
        metrics.scenes[`${name}|${frame}|${size}|${sec}`] = { ...facts, ...(await measure(g.page)) };
      }
      metrics.errors[name].push(...g.errors);
    } finally { await g.browser.close(); }
  }
  if (name === 'off' || name === 'bezcienia') fs.rmSync(dir, { recursive: true, force: true });   // hashes only (no sheet reads them)
  console.log(`  ${name}: done (${metrics.errors[name].length} errors)`);
}

export async function run({ base, shots = SHOT_SET, sectors = Object.keys(SECTORS), doSheets = true, doMem = true, doPop = true, doOff = true, doBuild = true } = {}) {
  if (!base) throw new Error('--root=BASE_DIR is required (the base checkout)');
  fs.mkdirSync(SHOTS, { recursive: true });
  const baseRoot = exportedRoot(path.resolve(base), 'base'), candRoot = exportedRoot(ROOT, 'candidate');
  const bs = await serve({ root: baseRoot }), cs = await serve({ root: candRoot });
  const metrics = { scenes: {}, memory: {}, proc: {}, popin: null, popinBase: null, build: null, sheets: null, errors: {} };
  if (doBuild) metrics.build = await buildCheck();
  const results = [];
  try {
    await shoot(bs.url, 'base', '', shots, sectors, metrics);
    await shoot(cs.url, 'kandydat', '', shots, sectors, metrics);
    metrics.welcome = { base: await welcomeFloorHash(bs.url), cand: await welcomeFloorHash(cs.url, false, '?road=base'), candRoad: await welcomeFloorHash(cs.url), candContrast: await welcomeFloorHash(cs.url, true, '?road=base') };   // rounds 7-8
    if (doOff) {
      // GG-ROAD-CAMPAIGN-RASTER-01: &road=base (loopback QA switch) draws the old road, so OFF / STEP still compare the contrast alone
      await shoot(cs.url, 'off', '?objContrast=off&lotStep=on&road=base', ['pc-small'], sectors, metrics);
      await shoot(cs.url, 'bezcienia', '?objContrast=off&road=base', ['pc-small'], sectors, metrics);   // round 6: the painted lots' step shadow gone
    }
    if (doMem) {
      for (const [name, url, q] of [['base', bs.url, ''], ['kandydat', cs.url, '']]) {
        const g = await session(url, 'phone', q);
        try {
          await stage(g.page, 'g', 1); await paintAfterDecode(g.page, 2500);
          if (name !== 'base') metrics.memory[name] = await memory(g.page);
          await stage(g.page, 'g', 1); await paintAfterDecode(g.page, 3500);
          const samples = (flag('proc') ? [procMB(), procMB(), procMB()] : []).filter(v => v != null).sort((a, b) => a - b);
          metrics.proc[name] = samples.length ? samples[samples.length >> 1] : null;
        } finally { await g.browser.close(); }
      }
    }
    if (doPop) { metrics.popinBase = await popin(bs.url); metrics.popin = await popin(cs.url); }
  } finally { bs.server.close(); cs.server.close(); }
  if (doSheets) metrics.sheets = await sheets(shots, sectors);
  fs.writeFileSync(path.join(DIR, 'metrics.json'), JSON.stringify(metrics, null, 1));
  const medOf = (a) => { const s = a.filter(v => v != null).sort((x, y) => x - y); return s.length ? s[s.length >> 1] : null; };
  const rowsOut = [];
  for (const n of ['base', 'kandydat']) for (const [fr, size] of shots.map(x => x.split('-'))) {
    const sc = sectors.map(s => metrics.scenes[`${n}|${fr}|${size}|${s}`]).filter(Boolean);
    rowsOut.push(`${n.padEnd(9)} ${fr.padEnd(5)} ${size.padEnd(5)} edge jadalne ${String(medOf(sc.map(x => x.edgeEdible))).padStart(5)}  edge za duże ${String(medOf(sc.map(x => x.edgeLocked))).padStart(5)}  luma podłogi ${String(medOf(sc.map(x => x.floorLuma))).padStart(5)}  chroma ${String(medOf(sc.map(x => x.floorChroma))).padStart(5)}  przemalowania ${sc.reduce((a, x) => a + x.stillRepaints, 0)}  render ${String(medOf(sc.map(x => x.renderMs))).padStart(5)} ms`);
  }
  const extra = '\n\nmemory: ' + JSON.stringify(metrics.memory, null, 1) + '\nproc private MB (phone, Galeria, 3 px): ' + JSON.stringify(metrics.proc) + '\nbuild: ' + JSON.stringify(metrics.build) + '\npop-in base: ' + JSON.stringify(metrics.popinBase) + '\npop-in: ' + JSON.stringify(metrics.popin) + '\nsheets: ' + JSON.stringify(metrics.sheets) + '\n';
  fs.writeFileSync(path.join(DIR, 'summary.txt'), rowsOut.join('\n') + extra);
  console.log(rowsOut.join('\n') + extra);
  const all = Object.entries(metrics.scenes);
  results.push(report('objcontrast1: 0 chunk repaints over still frames (base, candidate, every frame and sector)', all.every(([, s]) => s.stillRepaints === 0), all.filter(([, s]) => s.stillRepaints).map(([k, s]) => `${k}: ${s.stillRepaints}`).join('; ') || 'all 0'));
  results.push(report('objcontrast1: no runtime errors', Object.values(metrics.errors).every(e => !e.length), JSON.stringify(metrics.errors).slice(0, 400)));
  results.push(report('objcontrast1: every staged frame shows edible and locked objects', all.every(([, s]) => s.nEdible > 0 && s.nLocked > 0), all.filter(([, s]) => !(s.nEdible > 0 && s.nLocked > 0)).map(([k]) => k).join('; ') || 'all'));
  const cand = all.filter(([k]) => k.startsWith('kandydat|')), bas = all.filter(([k]) => k.startsWith('base|'));
  const mE = medOf(cand.map(([, s]) => s.edgeEdible)), bE = medOf(bas.map(([, s]) => s.edgeEdible));
  results.push(report(`objcontrast1: candidate edible edge contrast above the base (median ${mE} vs ${bE})`, mE > bE, `${mE} vs ${bE}`));
  {
    // round 8: the round's floor is really toned -- every candidate scene darker and less saturated than the same base scene
    const pairs = cand.map(([k, s]) => [k, s, metrics.scenes[k.replace(/^kandydat/, 'base')]]);
    const notBelow = pairs.filter(([, s, b]) => !b || !(s.floorLuma < b.floorLuma && s.floorChroma < b.floorChroma));
    results.push(report(`objcontrast1 FLOOR (round 8): the round's lot luma and chroma below the base in every candidate scene (${pairs.length})`, pairs.length > 0 && !notBelow.length,
      notBelow.map(([k, s, b]) => `${k}: ${s.floorLuma}/${s.floorChroma} vs ${b ? b.floorLuma + '/' + b.floorChroma : 'no base'}`).join('; ') || `luma median ${medOf(pairs.map(([, s]) => s.floorLuma))} vs ${medOf(pairs.map(([, , b]) => b.floorLuma))}, chroma ${medOf(pairs.map(([, s]) => s.floorChroma))} vs ${medOf(pairs.map(([, , b]) => b.floorChroma))}`));
  }
  {
    const wb = metrics.welcome.base, wc = metrics.welcome.cand, wr = metrics.welcome.candRoad, wx = metrics.welcome.candContrast, stable = (h) => !/^(unstable|blank):/.test(h);
    // GG-ROAD-CAMPAIGN-RASTER-01 round 2: the menu got the round's even road (the owner's decision) -- with ?road=base (the old road) the
    // floor is still pixel-identical to the base, so the contrast's toning stays off the menu; by default only the road differs.
    results.push(report('objcontrast1 WELCOME (round 7): the welcome scene / menu floor (SCREEN_FLOOR) with ?road=base is pixel-identical to the base -- the contrast touches only the round\'s floor', stable(wb) && stable(wc) && wb === wc, `base ${wb} · candidate ?road=base ${wc}`));
    results.push(report('objcontrast1 WELCOME road (GG-ROAD-CAMPAIGN-RASTER-01 r2): the menu floor by default draws the even road (differs from the base)', stable(wb) && stable(wr) && wr !== wb, `base ${wb} · candidate ${wr}`));
    results.push(report('objcontrast1 WELCOME+ (round 8, positive control): the same scene with the contrast forced on differs from the base (painted, decoded lots are in the frame)', stable(wb) && stable(wx) && wx !== wb, `base ${wb} · candidate with contrast ${wx}`));
  }
  if (doOff) {
    const offs = all.filter(([k]) => k.startsWith('off|')), bad = offs.filter(([k, s]) => { const b = metrics.scenes[k.replace(/^off/, 'base')]; return !b || b.hash !== s.hash; });
    results.push(report('objcontrast1 OFF: with ?objContrast=off&lotStep=on the candidate draws every staged PC frame pixel-identical to the base (nothing but the contrast and the painted lots\' step shadow changed)', offs.length > 0 && !bad.length, bad.map(([k]) => k).join('; ') || `${offs.length} frames equal`));
    const st = all.filter(([k]) => k.startsWith('bezcienia|'));
    results.push(report('objcontrast1 STEP (round 7): with ?objContrast=off alone the candidate draws every staged PC frame pixel-identical to the base too (the lots\' step shadow went with the contrast, so ?lotStep=on is redundant)', st.length > 0 && !st.filter(([k, s]) => { const b = metrics.scenes[k.replace(/^bezcienia/, 'base')]; return !b || b.hash !== s.hash; }).length, `${st.length} frames`));
  } else results.push(notRun('objcontrast1 OFF + STEP', '--nooff'));
  if (doMem) {
    const k = metrics.memory.kandydat || {}, ok = ['q2', 'q3'].every(q => k[q] && k[q].oneReady && k[q].oneCopies === 21 && k[q].oneEat === 0 && k[q].allReady && k[q].copies === 42 && k[q].plainBitmaps === 0 && k[q].netMB < 0 && k[q].halfOk);
    results.push(report('objcontrast1 MEM: at 2 px and 3 px one copy asked per kind decodes only that one (21), both asked = all 42 outlined copies, no bitmap itself decoded, every copy at the game\'s half size, net memory (decoded copies - the base\'s bitmaps) below 0', ok, JSON.stringify({ q2: k.q2, q3: k.q3 })));
  } else results.push(notRun('objcontrast1 MEM', '--nomem'));
  if (doPop) {
    const p = metrics.popin || {}, pb = metrics.popinBase || {};
    results.push(report('objcontrast1 POP: a real phone round started from the menu can draw the kinds of its first frame and then all 21 as outlined copies (base: bitmaps, reported)', p.firstMs != null && p.allMs != null, `candidate ${JSON.stringify(p)} · base ${JSON.stringify(pb)}`));
  } else results.push(notRun('objcontrast1 POP', '--nopopin'));
  if (doBuild) {
    const b = metrics.build || {}, ok = ['q2', 'q3'].every(q => b[q] && b[q].kinds === 21 && b[q].sameKinds && b[q].builtFromRepoBitmaps && !b[q].bad.length);
    results.push(report('objcontrast1 BUILD: objects-contrast-2.js / -3.js hold both copies of the 21 kinds, built from the objects-raster-*.js in the repo now, w = 2 x half x q, 0.5 <= k <= 1', ok, JSON.stringify(b)));
  } else results.push(notRun('objcontrast1 BUILD', '--nobuild'));
  if (metrics.sheets) {
    const sh = Object.entries(metrics.sheets);
    results.push(report('objcontrast1 SHEETS: every final-<strefa>.png under 5 MB (5,000,000 bytes)', sh.length > 0 && sh.every(([, s]) => s.under5MB), sh.map(([k, s]) => `${k} ${s.bytes} B`).join('; ')));
  } else results.push(notRun('objcontrast1 SHEETS', '--nosheets'));
  const tally = { PASS: results.filter(r => r.ok && !r.notRun).length, FAIL: results.filter(r => !r.ok).length, 'NOT RUN': results.filter(r => r.notRun).length };
  console.log(`objcontrast1 total: ${tally.PASS} PASS / ${tally.FAIL} FAIL / ${tally['NOT RUN']} NOT RUN`);
  return results;
}

/** A check this run did not execute (its switch was given): printed and counted as NOT RUN, never as PASS (it does not fail the exit code). */
function notRun(name, why) {
  console.log(`NOT RUN  ${name}  — ${why}`);
  return { name, ok: true, notRun: true, details: 'NOT RUN: ' + why };
}

if (isMain(import.meta.url)) {
  const list = (k, d) => { const v = opt(k, null); return v ? v.split(',') : d; };
  run({ base: opt('root', null), shots: list('shots', undefined), sectors: list('sectors', undefined), doSheets: !flag('nosheets'), doMem: !flag('nomem'), doPop: !flag('nopopin'), doOff: !flag('nooff'), doBuild: !flag('nobuild') })
    .then((r) => process.exit(r.every(x => x.ok) ? 0 : 1), (e) => { console.error(e); process.exit(1); });
}
