// GG-OBJ-CONTRAST-01 evidence (round 1: the owner picks a variant), not a pass/fail suite except for its sanity checks:
// real Arena frames from the game's own renderer for the BASE checkout and every OBJECT_CONTRAST variant, with the same scene.
//   node qa/objcontrast1.mjs [--root=DIR (the BASE checkout)] [--only=phone,pc,cg] [--sectors=p,d,o,k,g,R] [--variants=delikatnie,srednio,mocno]
//                            [--tag=-x (output folder suffix)] [--nosheets] [--nomem]
// Scene (staged by QA, described here because it is not a natural round): an Arena round on seed 2024 (the same layout everywhere),
// the camera on the sector's centroid block; one object of each of the 21 kinds is MOVED by QA into rows T1..T6 from the view's
// top-left (as many rows as fit above the vortex), the other objects stay where the round put them; the player's vortex sits at the
// bottom centre of the view with radius `small` (T2) or `big` (T4) and the zoom the game would settle on for that radius. So every
// frame shows objects the vortex may eat (T1-T2 / T1-T4) and locked ones (T3+ / T5-T6). No update() runs after staging (nothing is eaten).
// Measured per frame (same method for base and variants):
//   edge contrast: object pixels = the frame minus the same frame rendered with no objects (|diff| > 24); across the outer edge of
//     each object's pixels, |L(2 px inside) - L(3 px outside, the floor)| along the edge's normal (L = Rec.709 luma, 0-255) --
//     median per object, then median of the edible / locked objects in the frame;
//   lot luma / chroma: mean luma and mean max-min channel spread of the no-object frame (the toned lots show here);
//   still repaints: CityFloor chunk paints over 60 still frames after 40 warm-up frames (must be 0);
//   render ms: mean Game.render() wall time over 30 frames (machine-dependent: compare inside one run only).
// Memory/time of the outlined copies: every kind (both copies, one build each) at 2 px and 3 px -- what the game makes once a set is decoded.
// Output: qa/out/20261204-obiekty-kontrast/zrzuty/<variant>/<frame>-<size>-<sector>.png, porownanie-<strefa>.png, metrics.json
import fs from 'node:fs';
import path from 'node:path';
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
const SHOTS = path.join(DIR, 'zrzuty');

/** A served copy of a checkout whose game.js also exports what this script reads (QA-only; the game's own export list is untouched). */
function exportedRoot(root, name) {
  const dir = path.join(DIR, '.root-' + name);
  fs.rmSync(dir, { recursive: true, force: true });
  fs.mkdirSync(dir, { recursive: true });
  for (const f of fs.readdirSync(root)) if (/\.(js|html|css)$/.test(f) && f !== 'game.js') fs.copyFileSync(path.join(root, f), path.join(dir, f));
  const src = fs.readFileSync(path.join(root, 'game.js'), 'utf8'), has = src.includes('const OBJECT_CONTRAST_VARIANTS');
  fs.writeFileSync(path.join(dir, 'game.js'), src + `\nexport { OBJECT_RASTER as __qaRaster, OBJECT_RASTER_META as __qaMeta${has ? ', OBJECT_CONTRAST_STATS as __qaStats, OBJECT_CONTRAST_NAME as __qaVariant, OBJECT_CONTRAST as __qaContrast, objectContrastCopy as __qaCopy' : ''} };\n`);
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
      edgeEdible: med(per.edible), edgeLocked: med(per.locked), nEdible: per.edible.length, nLocked: per.locked.length,
      floorLuma: +(lum / n).toFixed(1), floorChroma: +(chroma / n).toFixed(1), stillRepaints: still, renderMs: +ms.toFixed(2)
    };
  });
}

/** Every kind at 2 px and 3 px, outlined by the game's own queue (sliced timer work after each decode, the real clock): bytes of the
 *  copies, total work, the most one bitmap took and the longest single slice (= the longest the main thread is held). */
async function memory(page) {
  return page.evaluate(async (ORDER) => {
    const m = await import(document.querySelector('script[type="module"][src]').src);
    if (!m.__qaStats) return null;
    const out = { variant: m.__qaVariant };
    const frozen = performance.now; performance.now = window.__realNow || frozen;   // the slices read the real clock
    try {
      for (const q of [2, 3]) {
        Object.assign(m.__qaStats, { builds: 0, ms: 0, maxMs: 0, maxSlice: 0, bytes: 0 });
        m.__qaRaster.setMax(0); m.__qaRaster.setMax(q); if (q === 3) m.__qaRaster.fit(9);
        const t0 = performance.now();
        for (const k of ORDER) m.__qaRaster.get(k, m.__qaMeta[k].r);
        let done = false;
        while (!done && performance.now() - t0 < 20000) {
          await new Promise(r => setTimeout(r, 100));
          done = ORDER.every(k => { const im = m.__qaRaster.imgs[q][k]; return im && m.__qaRaster.ready(im) && im.ggContrast; });
        }
        let bytes = 0, srcBytes = 0;
        for (const k of ORDER) {
          const im = m.__qaRaster.imgs[q][k];
          if (!im || !m.__qaRaster.ready(im)) continue;
          srcBytes += im.naturalWidth * im.naturalHeight * 4;
          for (const mode of ['eat', 'big']) { const c = im.ggContrast && im.ggContrast[mode]; if (c) bytes += c.cv.width * c.cv.height * 4; }
        }
        const S = m.__qaStats;
        out['q' + q] = { allOutlined: done, wallMs: Math.round(performance.now() - t0), copiesMB: +(bytes / 1048576).toFixed(2), bitmapsMB: +(srcBytes / 1048576).toFixed(2), builds: S.builds, workMsTotal: +S.ms.toFixed(1), workMsMaxBitmap: +S.maxMs.toFixed(1), longestSliceMs: +S.maxSlice.toFixed(1) };
      }
    } finally { performance.now = frozen; }
    return out;
  }, ORDER);
}

/** One sheet per sector: rows = frame x size, columns = variants (base first). */
async function sheets(variants, frames, sectors) {
  const { chromium } = await import('./lib.mjs');
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage();
    for (const sec of sectors) {
      const cells = [];
      for (const fr of frames) for (const size of Object.keys(SIZES)) cells.push({ fr, size, files: variants.map(v => path.join(SHOTS, v, `${fr}-${size}-${sec}.png`)) });
      const data = cells.map(c => ({ ...c, files: c.files.map(f => fs.existsSync(f) ? 'data:image/png;base64,' + fs.readFileSync(f).toString('base64') : null) }));
      const file = path.join(SHOTS, `porownanie-${SECTORS[sec][1]}.png`);
      const b64 = await page.evaluate(async ({ data, variants, title }) => {
        const load = (u) => new Promise((res) => { if (!u) return res(null); const im = new Image(); im.onload = () => res(im); im.onerror = () => res(null); im.src = u; });
        const COLW = 760, HEAD = 46, LAB = 30;
        const rows = [];
        for (const c of data) {
          const ims = await Promise.all(c.files.map(load)), any = ims.find(Boolean);
          if (!any) continue;
          // the phone frame below its top bar, the others whole
          const crop = c.fr === 'phone' ? [0, any.naturalHeight * 0.08, any.naturalWidth, any.naturalHeight * 0.92] : [0, 0, any.naturalWidth, any.naturalHeight];
          rows.push({ c, ims, crop, h: Math.round(COLW * crop[3] / crop[2]) });
        }
        const cv = document.createElement('canvas');
        cv.width = COLW * variants.length; cv.height = HEAD + rows.reduce((a, r) => a + r.h + LAB, 0);
        const g = cv.getContext('2d');
        g.fillStyle = '#0b0f17'; g.fillRect(0, 0, cv.width, cv.height);
        g.fillStyle = '#f2f8ff'; g.font = '700 22px sans-serif'; g.textBaseline = 'middle';
        variants.forEach((v, i) => g.fillText(`${title}: ${v === 'base' ? 'BAZA' : v}`, i * COLW + 12, HEAD / 2));
        let y = HEAD;
        for (const r of rows) {
          g.fillStyle = '#9fb2c8'; g.font = '600 16px sans-serif';
          g.fillText(`${r.c.fr} · wir ${r.c.size === 'small' ? 'mały (T2)' : 'duży (T4)'}`, 12, y + LAB / 2);
          y += LAB;
          r.ims.forEach((im, i) => { if (im) { g.imageSmoothingQuality = 'high'; g.drawImage(im, r.crop[0], r.crop[1], r.crop[2], r.crop[3], i * COLW, y, COLW, r.h); } });
          y += r.h;
        }
        return cv.toDataURL('image/png').split(',')[1];
      }, { data, variants, title: SECTORS[sec][0] });
      fs.writeFileSync(file, Buffer.from(b64, 'base64'));
      console.log('  sheet ' + path.relative(ROOT, file));
    }
  } finally { await browser.close(); }
}

export async function run({ base = null, only = Object.keys(FRAMES), sectors = Object.keys(SECTORS), variants = ['delikatnie', 'srednio', 'mocno'], doSheets = true, doMem = true } = {}) {
  fs.mkdirSync(SHOTS, { recursive: true });
  const runs = [...(base ? [['base', path.resolve(base), '']] : []), ...variants.map(v => [v, ROOT, `?objContrast=${v}`])];
  const roots = {};
  const metrics = { scenes: {}, memory: {}, errors: {} };
  for (const [name, root, query] of runs) {
    const served = roots[root] || (roots[root] = exportedRoot(root, root === ROOT ? 'candidate' : 'base'));
    const srv = await serve({ root: served });
    const dir = path.join(SHOTS, name);
    fs.mkdirSync(dir, { recursive: true });
    metrics.errors[name] = [];
    try {
      for (const frame of only) {
        const g = await session(srv.url, frame, query);
        try {
          if (name !== 'base') {
            const got = await g.page.evaluate(async () => (await import(document.querySelector('script[type="module"][src]').src)).__qaVariant);
            if (got !== name) throw new Error(`variant ${name} asked, the page runs ${got}`);
          }
          let first = true;
          for (const sec of sectors) for (const [size, tierIdx] of Object.entries(SIZES)) {
            const facts = await stage(g.page, sec, tierIdx);
            await paintAfterDecode(g.page, first ? 2000 : 300);
            first = false;
            const file = path.join(dir, `${frame}-${size}-${sec}.png`);
            await g.page.screenshot({ path: file });
            const m = await measure(g.page);
            metrics.scenes[`${name}|${frame}|${size}|${sec}`] = { ...facts, ...m };
          }
          if (doMem && frame === only[0]) metrics.memory[name] = await memory(g.page);
          metrics.errors[name].push(...g.errors);
        } finally { await g.browser.close(); }
      }
    } finally { srv.server.close(); }
    console.log(`  ${name}: done (${metrics.errors[name].length} errors) -> ${path.relative(ROOT, dir)}`);
  }
  fs.writeFileSync(path.join(DIR, 'metrics.json'), JSON.stringify(metrics, null, 1));
  if (doSheets) await sheets(runs.map(r => r[0]), only, sectors);
  // a summary table: per variant x frame x size, the medians over the sectors
  const names = runs.map(r => r[0]), rowsOut = [];
  const medOf = (a) => { const s = a.filter(v => v != null).sort((x, y) => x - y); return s.length ? s[s.length >> 1] : null; };
  for (const n of names) for (const fr of only) for (const size of Object.keys(SIZES)) {
    const sc = sectors.map(s => metrics.scenes[`${n}|${fr}|${size}|${s}`]).filter(Boolean);
    rowsOut.push(`${n.padEnd(10)} ${fr.padEnd(5)} ${size.padEnd(5)} edge jadalne ${String(medOf(sc.map(x => x.edgeEdible))).padStart(5)}  edge za duże ${String(medOf(sc.map(x => x.edgeLocked))).padStart(5)}  luma podłogi ${String(medOf(sc.map(x => x.floorLuma))).padStart(5)}  chroma ${String(medOf(sc.map(x => x.floorChroma))).padStart(5)}  przemalowania ${sc.reduce((a, x) => a + x.stillRepaints, 0)}  render ${String(medOf(sc.map(x => x.renderMs))).padStart(5)} ms`);
  }
  fs.writeFileSync(path.join(DIR, 'summary.txt'), rowsOut.join('\n') + '\n\nmemory: ' + JSON.stringify(metrics.memory, null, 1) + '\n');
  console.log(rowsOut.join('\n'));
  console.log('memory: ' + JSON.stringify(metrics.memory));
  const results = [];
  const all = Object.entries(metrics.scenes);
  results.push(report('objcontrast1: 0 chunk repaints over still frames (every variant, frame, sector)', all.every(([, s]) => s.stillRepaints === 0), all.filter(([, s]) => s.stillRepaints).map(([k, s]) => `${k}: ${s.stillRepaints}`).join('; ') || 'all 0'));
  results.push(report('objcontrast1: no runtime errors', Object.values(metrics.errors).every(e => !e.length), JSON.stringify(metrics.errors).slice(0, 400)));
  results.push(report('objcontrast1: every staged frame shows edible and locked objects', all.every(([, s]) => s.nEdible > 0 && s.nLocked > 0), all.filter(([, s]) => !(s.nEdible > 0 && s.nLocked > 0)).map(([k]) => k).join('; ') || 'all'));
  for (const v of variants) {
    const cand = all.filter(([k]) => k.startsWith(v + '|')), b = all.filter(([k]) => k.startsWith('base|'));
    if (!b.length) continue;
    const mE = medOf(cand.map(([, s]) => s.edgeEdible)), bE = medOf(b.map(([, s]) => s.edgeEdible));
    results.push(report(`objcontrast1: ${v} edible edge contrast above the base (median ${mE} vs ${bE})`, mE > bE, `${mE} vs ${bE}`));
  }
  return results;
}

if (isMain(import.meta.url)) {
  const list = (k, d) => { const v = opt(k, null); return v ? v.split(',') : d; };
  run({ base: opt('root', null), only: list('only', undefined), sectors: list('sectors', undefined), variants: list('variants', undefined), doSheets: !flag('nosheets'), doMem: !flag('nomem') })
    .then((r) => process.exit(r.every(x => x.ok !== false && x !== false) ? 0 : 1), (e) => { console.error(e); process.exit(1); });
}
