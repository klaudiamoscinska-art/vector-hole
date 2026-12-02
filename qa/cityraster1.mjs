// GG-CITY-RASTER-01 / -02: the Core City (the Centrum, and from -02 round 2 Drugi brzeg) painted from the WebP bitmaps of
// city-raster.js (tools/build-city-raster.mjs).
// Compares THIS checkout (AFTER) with a base checkout (BEFORE, --base=DIR, a git worktree of origin/main):
//  - CR-1 the module: city-raster.js is imported statically by game.js ('./city-raster.js'), <= 900 KB, holds the sky, the
//         waterfront, the Core tower and 10 building types x roof / floor / base, every one a WebP that decodes at the size its
//         meta says (one width per type, the floor tile as wide as the roof and the base); GG-CITY-RASTER-02: the 17 stage
//         bitmaps of Paczka B (crane head + mast, 5 + 5 signs, track tile, pillar, train, bridge tile, drone) decode at their meta
//         sizes; round 2: the 6 Drugi brzeg bitmaps (bridge, gate, water, quay wall, square, Shore Tower) too, and the module's
//         header names all four source packages
//  - CR-2b the stage elements of Miasto are drawn from those bitmaps (canvas.__stageArt, counted per frame): the crane while a
//         building rises (LVL 1-5, also at 99% charge), signs from LVL 3, track + pillars + train + bridges from LVL 4, drones
//         from LVL 5, nothing before its stage; the crane's top never over the headline (skyTop)
//  - CR-2 Miasto at LVL 1 / 3 / 6 (+ 99% charge at LVL 1-5) on 390x844, 375x667, 1280x720, 320x568 and a DPR 3 phone: the bitmaps arrive (canvas.__cityRaster), the stage
//         is the saved level, nothing rises over the headline, the picture is not empty, three different cities (lit share
//         LVL 1 < 3 < 6), no runtime errors
//  - CR-3 the bitmaps failing to decode: the Canvas Centrum, no runtime error (its pixels vs the base: qa/city2.mjs)
//  - CR-4 Drugi brzeg: (a) with the bitmaps failing to decode, the Canvas sector (LVL 6, 7, 9, 12) and its roadmap thumbnails are
//         pixel-identical to the base (needs --base); (b) painted (canvas.__shoreArt, per frame) LVL 6-12 and at 99% charge on
//         390x844, 375x667, 1280x720, 320x568 and a DPR 3 phone: the stage = the level, each stage's things from the bitmaps
//         (bridge + gate LVL 7, square LVL 9, fountain LVL 10, the Shore Tower rising LVL 11 / lit LVL 12, the plots as
//         SHORE_BUILT says, the crane while something rises), nothing over the headline, the water at least the sector switch's
//         floor (the switch under the quay, never over a building), a visible change at every level, no runtime errors; before
//         LVL 6 (locked) only the plan
//  - CR-5 the stage reveal plays on the painted city (also with reduced motion: the banner only), on Drugi brzeg too (LVL 7);
//         the roadmap's thumbnails (Centrum LVL 2-6, Drugi brzeg LVL 7-12) are painted
//  - CR-6 the LVL 6 Centrum and the LVL 12 Drugi brzeg frame cost, painted vs Canvas, same page (compare with the base on the same
//         machine: qa/visual1.mjs V1-8)
//  - CR-7 the painted Drugi brzeg on every frame of qa/responsive.mjs's MATRIX (portals, landscape phones, tablets, the owner's
//         devices) and on a canvas far too short for it (40 / 24 / 12 css px): painted, no hang, no runtime error
//  - CR-8 the crane over the Shore Tower (LVL 11 at 0 / 50 / 99%): a readable head, not a long thin mast, nothing over skyTop; the
//         "NOWY BUDYNEK" tag (LVL 10-11) clear of the square and its fountain, the headline and the sector switch, inside the picture
//  - CR-9 the signs (LVL 3+ / Drugi brzeg LVL 9+) each on its own building's wall and over no neighbour; the sky bridges (LVL 4-6)
//         seen between towers, never in front of a building or over a sign; Drugi brzeg LVL 7 bright enough to read
// Usage: node qa/cityraster1.mjs [--base=DIR] [--only=module,miasto,fallback,shore,frames,crane,signs,reveal,cost]
import fs from 'node:fs';
import path from 'node:path';
import { serve, openGame, veteranSave, report, ROOT, isMain, frozenDateScript, QA_RANDOM } from './lib.mjs';
import { NO_BITMAPS } from './city2.mjs';

const arg = (n, d) => { const a = process.argv.find((x) => x.startsWith('--' + n + '=')); return a ? a.slice(n.length + 3) : d; };
const READY = () => window.game && window.__qaBridge && window.__qaBridge.ready && window.game.state;
const FROZEN = '2026-11-13T10:00:00Z';
const wait = (ms) => new Promise(r => setTimeout(r, ms));

async function open(url, { w = 390, h = 844, hub = { coreLevel: 1, coreCharge: 0 }, extra = '', dsf = 1, reduced = false } = {}) {
  const g = await openGame(url, { viewport: { width: w, height: h }, mobile: w < 600, deviceScaleFactor: dsf, initScript: frozenDateScript(FROZEN) + QA_RANDOM + extra });
  if (reduced) await g.page.emulateMedia({ reducedMotion: 'reduce' });
  const s = await veteranSave(g.page, { missions: 29, coins: 1240, runsPlayed: 23 });
  s.hub = hub;
  await g.page.evaluate((v) => localStorage.setItem('vectorHoleSave_v1', JSON.stringify(v)), s);
  await g.page.reload();
  await g.page.waitForFunction(READY);
  return g;
}

/** The hub canvas drawn at a fixed time with the level set (no easing), and what it says about itself. */
const FRAME = async ({ L, c, sector, t }) => {
  const gm = window.game, cv = document.getElementById('hubCityCanvas');
  cancelAnimationFrame(gm.screenAnimRaf); gm.screenAnimRaf = -1;
  gm.save.hub.coreLevel = L; gm.save.hub.coreCharge = c; gm.hubSector = sector; gm.updateCoinDisplays();
  gm.hubCityShown = null; gm.hubCityLastT = 0; gm.hubCityReserveAt = 0; gm.hubCityReveal = null;
  gm.renderHubCity(t); gm.hubCityLastT = t; gm.renderHubCity(t);
  const pitch = document.querySelector('#hubHeroStage .hub-city-pitch');
  const d = cv.getContext('2d').getImageData(0, 0, cv.width, cv.height).data;
  let lit = 0, sum = 0, sum2 = 0, n = 0;
  for (let i = 0; i < d.length; i += 16) { const v = d[i] + d[i + 1] + d[i + 2]; if (v > 300) lit++; sum += v; sum2 += v * v; n++; }
  const swTop = document.getElementById('hubSectorSwitch').getBoundingClientRect().top - cv.getBoundingClientRect().top;
  return { shore: cv.__shoreArt || null, swTop, art: cv.__stageArt || null, skyTop: cv.__skyline && cv.__skyline.skyTop, raster: cv.__cityRaster, stage: cv.__skyline && cv.__skyline.stage, skyline: cv.__skyline && cv.__skyline.top, textBottom: pitch.offsetTop + pitch.offsetHeight - cv.offsetTop, lit: lit / n, spread: Math.sqrt(Math.max(0, sum2 / n - (sum / n) ** 2)), url: cv.toDataURL(), sil: cv.__silhouettes || null };
};

async function moduleChecks() {
  const out = [];
  const file = path.join(ROOT, 'city-raster.js'), size = fs.statSync(file).size, src = fs.readFileSync(file, 'utf8');
  const game = fs.readFileSync(path.join(ROOT, 'game.js'), 'utf8');
  out.push(report('CR-1 game.js imports the city bitmaps statically from ./city-raster.js; the module is <= 900 KB', /^import \{ CITY_RASTER_META, CITY_RASTER_DATA \} from '\.\/city-raster\.js';$/m.test(game) && size <= 900 * 1024, `${(size / 1024).toFixed(1)} KB`));
  const { server, url } = await serve();
  const g = await openGame(url, { viewport: { width: 390, height: 844 } });
  const r = await g.page.evaluate(async () => {
    const { CITY_RASTER_META: M, CITY_RASTER_DATA: D } = await import('/city-raster.js');
    const size = async (u) => { const im = new Image(); im.src = u; await im.decode(); return [im.naturalWidth, im.naturalHeight, u.startsWith('data:image/webp;base64,')]; };
    const res = { bg: await size(D.bg), waterfront: await size(D.waterfront), tower: await size(D.tower), mod: {}, stage: {} };
    for (const k of ['crane', 'mast', 'track', 'pillar', 'train', 'bridge', 'drone']) res.stage[k] = await size(D.stage[k]);
    for (const k of ['signV', 'signH']) for (const c of Object.keys(D.stage[k])) res.stage[k + '/' + c] = await size(D.stage[k][c]);
    for (const id of Object.keys(D.mod)) res.mod[id] = { roof: await size(D.mod[id].roof), floor: await size(D.mod[id].floor), base: await size(D.mod[id].base) };
    res.far = {}; for (const k of Object.keys(D.far)) res.far[k] = await size(D.far[k]);
    return { res, M };
  });
  const { res, M } = r;
  const ids = Object.keys(res.mod).sort();
  const okMod = ids.join() === '01,02,03,04,05,06,07,08,09,10' && ids.every(id => ['roof', 'floor', 'base'].every(p => res.mod[id][p][2] && res.mod[id][p][0] === M.mod[id].w && res.mod[id][p][1] === M.mod[id][p]));
  const okLayers = [['bg', M.bg], ['waterfront', M.waterfront], ['tower', M.tower]].every(([k, m]) => res[k][2] && res[k][0] === m.w && res[k][1] === m.h);
  out.push(report('CR-1 every bitmap is a WebP that decodes at its meta size: sky, waterfront, tower, 10 types x roof / floor / base of one width', okMod && okLayers && M.waterfront.lamps.length >= 4, JSON.stringify({ bg: res.bg, waterfront: res.waterfront, tower: res.tower, types: ids.length, lamps: M.waterfront.lamps.length })));
  // GG-CITY-RASTER-02: the stage bitmaps
  const MS = M.stage, wantSt = { crane: MS.crane, mast: MS.mast, track: MS.track, pillar: MS.pillar, train: MS.train, bridge: MS.bridge, drone: MS.drone };
  for (const c of ['cyan', 'fiolet', 'roz', 'ziel', 'zloto']) { wantSt['signV/' + c] = MS.signV; wantSt['signH/' + c] = MS.signH; }
  const stNames = Object.keys(wantSt), okStage = stNames.length === 17 && stNames.every(k => res.stage[k] && res.stage[k][2] && res.stage[k][0] === wantSt[k].w && res.stage[k][1] === wantSt[k].h) && Object.keys(res.stage).length === 17;
  out.push(report('CR-1 the 17 stage bitmaps (Paczka B: crane head + mast, 5 vertical + 5 horizontal signs, track tile, pillar, train, bridge tile, drone) are WebP and decode at their meta sizes', okStage, JSON.stringify(Object.fromEntries(stNames.map(k => [k, res.stage[k] && res.stage[k].slice(0, 2).join('x')])))));
  // GG-CITY-RASTER-02 round 2: Drugi brzeg's bitmaps, with the anchors the game reads
  const MF = M.far || {}, farKeys = ['bridge', 'gate', 'water', 'wall', 'plaza', 'tower'];
  const okFar = Object.keys(res.far).sort().join() === farKeys.slice().sort().join() && farKeys.every(k => res.far[k][2] && MF[k] && res.far[k][0] === MF[k].w && res.far[k][1] === MF[k].h)
    && MF.bridge.deck.length === 2 && MF.bridge.span.length === 2 && MF.bridge.pylons.length === 2 && MF.gate.lamps.length === 2 && MF.plaza.bowl && MF.plaza.lamps.length === 2 && MF.tower.lantern;
  out.push(report('CR-1 the 6 Drugi brzeg bitmaps (GLITCH_GULP_Drugi_Brzeg_FINAL: bridge, gate, water, quay wall, square, Shore Tower) are WebP, decode at their meta sizes and carry their anchors', okFar, JSON.stringify(Object.fromEntries(farKeys.map(k => [k, res.far[k] && res.far[k].slice(0, 2).join('x')])))));
  const tool = fs.readFileSync(path.join(ROOT, 'tools', 'build-city-raster.mjs'), 'utf8');
  const packs = ['GLITCH_GULP_Core_City_Asset_Pack_v1', 'GLITCH_GULP_Nabrzeze_FINAL', 'GLITCH_GULP_Core_City_Paczka_B_FINAL', 'GLITCH_GULP_Drugi_Brzeg_FINAL'];
  out.push(report('CR-1 the module header and the build tool name all four source packages, and point at no local path', packs.every(n => src.slice(0, 1500).includes(n) && tool.slice(0, 1800).includes(n)) && !/koordynacja|[A-Za-z]:[\/]/.test(src.slice(0, 1500) + tool.slice(0, 3500)), packs.join(', ')));
  out.push(report('CR-1 no runtime errors', g.errors.length === 0, g.errors.slice(0, 2).join(' | ')));
  await g.browser.close(); server.close();
  return out;
}

async function miastoChecks(url) {
  const out = [];
  // (the 5th frame is a phone at DPR 3: the misty silhouettes and the waterfront scale are in device px)
  for (const [w, h, dsf] of [[390, 844, 2], [375, 667, 2], [1280, 720, 1], [320, 568, 2], [390, 844, 3]]) {
    const g = await open(url, { w, h, dsf });
    await g.page.waitForFunction(() => document.getElementById('hubCityCanvas').__cityRaster === true, null, { timeout: 8000 }).catch(() => {});
    const L = {};
    for (const lv of [1, 3, 6]) L[lv] = await g.page.evaluate(FRAME, { L: lv, c: 30, sector: 'center', t: 7.5 });
    const rows = Object.entries(L).map(([lv, x]) => ({ lv: +lv, raster: x.raster, stage: x.stage, skyline: Math.round(x.skyline), text: x.textBottom, lit: +x.lit.toFixed(4), spread: Math.round(x.spread) }));
    const tag = `${w}x${h} DPR ${dsf}`;
    out.push(report(`CR-2 ${tag}: the painted Centrum at LVL 1 / 3 / 6 (bitmaps in, the stage = the level, a picture -- not one flat color)`, rows.every(x => x.raster === true && x.stage === x.lv && x.spread > 20), JSON.stringify(rows)));
    out.push(report(`CR-2 ${tag}: nothing rises over the headline`, rows.every(x => x.skyline >= x.text - 2), JSON.stringify(rows.map(x => [x.lv, x.skyline, x.text]))));
    // 99% charge: the building just short of its roof (and the next ones) must not climb under the headline either
    const F99 = [];
    for (const lv of [1, 2, 3, 4, 5]) F99.push(await g.page.evaluate(FRAME, { L: lv, c: 99, sector: 'center', t: 7.5 }));
    out.push(report(`CR-2 ${tag}: at 99% charge (LVL 1-5) nothing rises over the headline`, F99.every(x => x.raster === true && x.skyline >= x.textBottom - 2), JSON.stringify(F99.map(x => [x.stage, Math.round(x.skyline), x.textBottom]))));
    // the next buildings are far, misty silhouettes: at most 2 (LVL 1 shows 2), the Core tower one before LVL 6 and solid from it
    const all = [...F99, L[1], L[3]];
    out.push(report(`CR-2 ${tag}: the next buildings are at most 2 misty silhouettes, the Core tower is a silhouette before LVL 6 and solid at LVL 6`, all.every(x => x.sil && x.sil.next <= 2 && x.sil.tower === 'silhouette') && L[6].sil && L[6].sil.tower === 'solid' && L[6].sil.next === 0 && L[1].sil.next === 2, JSON.stringify([...all.map(x => [x.stage, x.sil && x.sil.next, x.sil && x.sil.tower]), [6, L[6].sil && L[6].sil.next, L[6].sil && L[6].sil.tower]])));
    // the waterfront is never drawn above its own resolution (device px per source px <= 1)
    out.push(report(`CR-2 ${tag}: the waterfront (trees, bushes) is drawn at most 1:1 with its bitmap`, [...all, L[6]].every(x => x.sil && x.sil.sw <= 1.0001), JSON.stringify([...new Set([...all, L[6]].map(x => x.sil && +x.sil.sw.toFixed(3)))])));
    if (h >= 667) out.push(report(`CR-2 ${tag}: three different cities -- lit share LVL 1 < LVL 3 < LVL 6`, L[1].lit < L[3].lit && L[3].lit < L[6].lit && new Set([L[1].url, L[3].url, L[6].url]).size === 3, JSON.stringify(rows.map(x => [x.lv, x.lit]))));
    // GG-CITY-RASTER-02: the stage elements come from the Paczka B bitmaps (counted per frame in canvas.__stageArt). A short panorama
    // (375x667, 320x568: the sky under the headline is a few dozen px) may leave out what does not fit (signs, pillars, bridges).
    const big = h >= 700, A = (x) => x.art || {}, n = (x, k) => A(x)[k] || 0;
    const exp = (x) => {
      const st = x.stage, bad = [];
      if ((st <= 5) !== (n(x, 'crane') === 1)) bad.push('crane');
      if (st >= 3 && big && n(x, 'signsH') + n(x, 'signsV') < 2) bad.push('signs');
      if (st < 3 && n(x, 'signsH') + n(x, 'signsV') > 0) bad.push('signs early');
      if (st >= 4 && !(n(x, 'train') === 1 && n(x, 'track') >= 1)) bad.push('train/track');
      if (st >= 4 && big && !(n(x, 'pillars') >= 3 && n(x, 'bridges') >= 1)) bad.push('pillars/bridges');
      if (st < 4 && (n(x, 'train') || n(x, 'track') || n(x, 'pillars') || n(x, 'bridges'))) bad.push('rail early');
      if (st >= 5 && n(x, 'drones') !== 4) bad.push('drones');
      if (st < 5 && n(x, 'drones')) bad.push('drones early');
      return bad;
    };
    const frames = [...F99, ...[1, 3, 6].map(lv => L[lv])];
    out.push(report(`CR-2b ${tag}: Miasto's stage elements are drawn from the Paczka B bitmaps (crane LVL 1-5 -- also at 99% --, signs LVL 3+, track + pillars + train + bridges LVL 4+, drones LVL 5+; none before its stage)`, frames.every(x => x.raster === true && x.art && !exp(x).length), JSON.stringify(frames.map(x => [x.stage, exp(x), x.art]))));
    out.push(report(`CR-2b ${tag}: the crane (head and all) never rises over the headline (skyTop), at 99% charge too`, F99.every(x => x.art && x.art.crane === 1 && x.skyline >= x.skyTop - 0.01), JSON.stringify(F99.map(x => [x.stage, +x.skyline.toFixed(1), x.skyTop]))));
    out.push(report(`CR-2 ${tag}: no runtime errors`, g.errors.length === 0, g.errors.slice(0, 2).join(' | ')));
    await g.browser.close();
  }
  return out;
}

async function fallbackChecks(url) {
  const out = [];
  const g = await open(url, { extra: NO_BITMAPS });
  await wait(800);
  const r = await g.page.evaluate(FRAME, { L: 3, c: 40, sector: 'center', t: 7.5 });
  out.push(report('CR-3 bitmaps failing to decode: Miasto draws the Canvas Centrum (a full picture, the stage, nothing over the headline), no runtime error', r.raster === false && r.stage === 3 && r.spread > 20 && r.skyline >= r.textBottom - 2 && g.errors.length === 0, JSON.stringify({ raster: r.raster, stage: r.stage, spread: Math.round(r.spread), errors: g.errors.slice(0, 2) })));
  await g.browser.close();
  return out;
}

async function shoreFrames(url, w, h, extra = '') {
  const g = await open(url, { w, h, hub: { coreLevel: 6, coreCharge: 0 }, extra });
  await wait(1500);
  const frames = [];
  let raster = null;
  for (const [L, c] of [[6, 0], [7, 30], [9, 50], [12, 0]]) { const f = await g.page.evaluate(FRAME, { L, c, sector: 'shore', t: 7.5 }); frames.push(`L${L}/${c}: ` + f.url); raster = f.raster; }
  const thumbs = await g.page.evaluate(async () => {
    window.game.openCoreCityRoadmap(); await new Promise(r => setTimeout(r, 150));
    return [...document.querySelectorAll('#infoSheet canvas.info-roadmap-city')].filter(cv => +cv.dataset.cityLevel > 6).map(cv => 'T' + cv.dataset.cityLevel + ': ' + cv.toDataURL());
  });
  const errors = g.errors.slice();
  await g.browser.close();
  return { frames: frames.concat(thumbs), errors, raster };
}

/** Drugi brzeg in the page: each [L, c] drawn at a fixed time, what canvas.__shoreArt says, the skyline vs the headline, the
 *  sector switch vs the water and (along the c = 0 run) the share of the picture changed visibly since the level before. */
const SHORE_RUN = (list) => {
  const gm = window.game, cv = document.getElementById('hubCityCanvas'), pitch = document.querySelector('#hubHeroStage .hub-city-pitch');
  cancelAnimationFrame(gm.screenAnimRaf); gm.screenAnimRaf = -1;
  const out = [];
  let prev = null;
  for (const [L, c] of list) {
    gm.save.hub.coreLevel = L; gm.save.hub.coreCharge = c; gm.hubSector = 'shore'; gm.updateCoinDisplays();
    gm.hubCityShown = null; gm.hubCityLastT = 0; gm.hubCityReserveAt = 0; gm.hubCityReveal = null;
    gm.renderHubCity(7.5); gm.hubCityLastT = 7.5; gm.renderHubCity(7.5);
    const d = cv.getContext('2d').getImageData(0, 0, cv.width, cv.height).data;
    let changed = 0;
    if (prev && c === 0) for (let i = 0; i < d.length; i += 4) if (Math.abs(d[i] - prev[i]) + Math.abs(d[i + 1] - prev[i + 1]) + Math.abs(d[i + 2] - prev[i + 2]) > 90) changed++;
    if (c === 0) prev = d;
    const sw = document.getElementById('hubSectorSwitch').getBoundingClientRect(), cr = cv.getBoundingClientRect();
    out.push({ L, c, raster: cv.__cityRaster, stage: cv.__skyline.stage, sector: cv.__skyline.sector, skyline: cv.__skyline.top, skyTop: cv.__skyline.skyTop,
      text: pitch.offsetTop + pitch.offsetHeight - cv.offsetTop, art: cv.__shoreArt || null, swTop: (sw.top - cr.top) * cv.clientWidth / cr.width, changed: changed / (d.length / 4) });
  }
  return out;
};

/** SHORE_BUILT (game.js): the plots standing at each level reached (index = level - 6). */
const SHORE_BUILT_QA = [0, 3, 7, 9, 11, 14, 14];

async function shorePaintedChecks(url) {
  const out = [];
  for (const [w, h, dsf] of [[390, 844, 2], [375, 667, 2], [1280, 720, 1], [320, 568, 2], [390, 844, 3]]) {
    const g = await open(url, { w, h, dsf, hub: { coreLevel: 6, coreCharge: 0 } });
    await g.page.waitForFunction(() => document.getElementById('hubCityCanvas').__cityRaster === true, null, { timeout: 8000 }).catch(() => {});
    const levels = [6, 7, 8, 9, 10, 11, 12];
    const run = await g.page.evaluate(SHORE_RUN, [...levels.map(L => [L, 0]), ...levels.slice(0, 6).map(L => [L, 99])]);
    const F0 = run.filter(x => x.c === 0), F99 = run.filter(x => x.c === 99), tag = `${w}x${h} DPR ${dsf}`, big = h >= 700;
    // what each stage must have drawn from the bitmaps
    const exp = (x) => {
      const a = x.art || {}, L = x.L, bad = [];
      if (!(a.water >= 1 && a.wall >= 2 && a.edge === 3 && a.waterfront >= 1 && a.coreTower === 'solid')) bad.push('base');
      if (a.bridge !== (L >= 7 ? 'solid' : 'silhouette') || a.gate !== a.bridge) bad.push('bridge/gate');
      if (a.plaza !== (L >= 9 ? 'solid' : L === 8 ? 'silhouette' : 'none')) bad.push('plaza');
      if (a.fountain !== (L >= 10 ? 1 : 0)) bad.push('fountain');
      if (a.tower !== (L >= 12 ? 'solid' : L === 11 ? 'rising' : 'silhouette') || a.lantern !== (L >= 12 ? 1 : 0)) bad.push('tower');
      if (a.crane !== (L <= 11 ? 1 : 0)) bad.push('crane');
      const want = SHORE_BUILT_QA[L - 6] + (L <= 10 ? 1 : 0);
      if (x.c === 0 ? a.plots !== want : a.plots < want) bad.push('plots ' + a.plots);
      if (!(a.ghosts <= 2) || (L >= 11 && a.ghosts)) bad.push('ghosts');
      if (L < 9 && a.signs) bad.push('signs early');
      if (big && L >= 10 && !(a.signs >= 1)) bad.push('signs');
      return bad;
    };
    out.push(report(`CR-4 ${tag}: the painted Drugi brzeg LVL 6-12 and at 99% (bitmaps in, the stage = the level, each stage's things drawn from the bitmaps)`,
      run.every(x => x.raster === true && x.sector === 'shore' && x.stage === x.L && !exp(x).length), JSON.stringify(run.map(x => [x.L, x.c, x.stage, exp(x), x.art && [x.art.plots, x.art.ghosts, x.art.bridge, x.art.plaza, x.art.tower, x.art.crane, x.art.signs]]))));
    // (a frame with no room for the city between the headline and the sector switch -- 320x568: the canvas is 94 px, the
    // headline reaches 63, the switch's floor is cut to 40% of the canvas and the switch itself reaches higher -- keeps the
    // Canvas sector's frame there, which is the base's: the city a strip from skyTop (clamped to the quay - 10 px) down, the
    // switch over the quay; there the check is only that nothing rises over skyTop)
    const roomy = (x) => x.art && x.art.h - x.text - x.art.floor - 10 >= 10;
    out.push(report(`CR-4 ${tag}: nothing over the headline (the crane, the Shore Tower, its lantern; at 99% too)${run.some(x => !roomy(x)) ? ' -- no room under the headline here: nothing over skyTop' : ''}`, run.every(x => x.skyline >= x.skyTop - 0.01 && (!roomy(x) || x.skyline >= x.text - 2)), JSON.stringify(run.map(x => [x.L, x.c, +x.skyline.toFixed(1), x.skyTop, x.text]))));
    out.push(report(`CR-4 ${tag}: the water is at least as tall as the sector switch's floor -- the switch sits on the water, under the quay and every building${run.some(x => !roomy(x)) ? ' (no room here: the water >= the floor only)' : ''}`,
      run.every(x => x.art && x.art.waterH >= x.art.floor - 0.5 && Math.abs(x.art.h - x.art.waterY - x.art.waterH) < 0.01 && (!roomy(x) || x.swTop >= x.art.waterY - 1)), JSON.stringify([...new Set(run.map(x => x.art && [x.art.waterY, x.art.waterH, +x.art.floor.toFixed(1), Math.round(x.swTop)].join('/')))])));
    // every level a visible change (a short panorama -- 320x568: the city is a strip under the headline -- changes less of its picture)
    const minChange = h >= 667 ? 0.01 : 0.002;
    out.push(report(`CR-4 ${tag}: every level 6 -> 12 changes the picture visibly (>= ${minChange * 100}% of it)`, F0.every((x, i) => !i || x.changed >= minChange), JSON.stringify(F0.map(x => [x.L, x.changed.toFixed(4)]))));
    out.push(report(`CR-4 ${tag}: no runtime errors`, g.errors.length === 0, g.errors.slice(0, 2).join(' | ')));
    if (w === 390 && dsf === 2) {
      // before LVL 6 (locked): only the plan -- the next plots, the bridge, the tower misty, nothing rising, the Centrum's tower not lit yet
      const lk = (await g.page.evaluate(SHORE_RUN, [[3, 40]]))[0], a = lk.art || {};
      out.push(report('CR-4 locked (LVL 3, Drugi brzeg shown before LVL 6): only the plan -- misty next plots, bridge and tower, no crane, nothing built, the Core tower a silhouette',
        lk.raster === true && lk.stage === 6 && a.plots === 0 && a.crane === 0 && a.ghosts === 2 && a.bridge === 'silhouette' && a.tower === 'silhouette' && a.plaza === 'none' && a.coreTower === 'silhouette', JSON.stringify(lk.art)));
      // the LVL 7 reveal plays on the painted sector
      const rv = await g.page.evaluate(() => {
        const gm = window.game, cv = document.getElementById('hubCityCanvas'), shots = [];
        for (const age of [0.3, 1.5]) {
          gm.save.hub.coreLevel = 7; gm.save.hub.coreCharge = 0; gm.hubSector = 'shore';
          gm.hubCityShown = null; gm.hubCityLastT = 0; gm.hubCityReveal = null; gm.renderHubCity(10); gm.hubCityStageSeen = 7;
          gm.hubCityReveal = { level: 7, t0: 10 - age }; gm.hubCityLastT = 10; gm.renderHubCity(10);
          shots.push({ age, reveal: cv.__reveal, raster: cv.__cityRaster, bridge: cv.__shoreArt && cv.__shoreArt.bridge });
        }
        return shots;
      });
      out.push(report('CR-5 the LVL 7 stage reveal plays on the painted Drugi brzeg (the bridge fading in)', rv.every(x => x.reveal === 7 && x.raster === true && x.bridge === 'solid') && g.errors.length === 0, JSON.stringify(rv)));
    }
    await g.browser.close();
  }
  return out;
}

async function shoreChecks(url, baseDir) {
  const out = [];
  if (!baseDir) console.log('  (CR-4 (a) skipped: no --base=DIR -- NOT RUN)');
  else {
    // (a) the Canvas sector -- the bitmaps failing to decode -- against the base (which always drew Drugi brzeg in Canvas)
    const base = await serve({ root: path.resolve(baseDir) });
    for (const [w, h] of [[390, 844], [1280, 720]]) {
      const a = await shoreFrames(base.url, w, h), b = await shoreFrames(url, w, h, NO_BITMAPS);
      const diff = a.frames.map((f, i) => (f === b.frames[i] ? null : f.split(':')[0])).filter(Boolean);
      out.push(report(`CR-4 Drugi brzeg ${w}x${h} (the Canvas sector, bitmaps failing): LVL 6 / 7 / 9 / 12 and the LVL 7-12 roadmap thumbnails are pixel-identical to the base`, a.frames.length === 10 && b.frames.length === 10 && b.raster === false && !diff.length && !b.errors.length, diff.join(', ') || `${b.frames.length} frames`));
    }
    base.server.close();
  }
  out.push(...await shorePaintedChecks(url));
  return out;
}

/** GG-CITY-RASTER-02 fix 1: the painted Drugi brzeg on every frame of the responsive matrix (portals, phones on their side,
 *  tablets, the owner's devices) -- LVL 6 / 7 / 9 / 12 and 99% at LVL 11: painted, the stage = the level, nothing over skyTop
 *  (over the headline where there is room for the city), the water at least the switch's floor and the switch on it, no error;
 *  and a very short Drugi brzeg canvas (40 / 24 / 12 css px) draws without hanging and without an error. */
async function shoreFrameChecks(url) {
  const out = [];
  const { MATRIX } = await import('./responsive.mjs');
  const rows = [];
  for (const [w, h, kind] of MATRIX) {
    const dsf = kind === 'desk' ? 1 : (kind === 'tablet' ? 2 : 3);
    const g = await open(url, { w, h, dsf, hub: { coreLevel: 6, coreCharge: 0 } });
    await g.page.waitForFunction(() => document.getElementById('hubCityCanvas').__cityRaster === true, null, { timeout: 8000 }).catch(() => {});
    const run = await g.page.evaluate(SHORE_RUN, [[6, 0], [7, 0], [9, 0], [12, 0], [11, 99]]);
    const roomy = (x) => x.art && x.art.h - x.text - x.art.floor - 10 >= 10;
    const bad = run.filter(x => !(x.raster === true && x.sector === 'shore' && x.stage === x.L && x.art && x.art.water >= 1 && x.skyline >= x.skyTop - 0.01 && (!roomy(x) || x.skyline >= x.text - 2)
      && x.art.waterH >= x.art.floor - 0.5 && (!roomy(x) || x.swTop >= x.art.waterY - 1))).map(x => x.L + '/' + x.c);
    rows.push({ frame: `${w}x${h}@${dsf}`, bad, roomy: run.every(roomy), errors: g.errors.slice(0, 2) });
    await g.browser.close();
  }
  out.push(report(`CR-7 the painted Drugi brzeg on all ${MATRIX.length} responsive frames (LVL 6 / 7 / 9 / 12, 99% at LVL 11): painted, the stage, nothing over the headline (over skyTop where the city has no room under it), the switch on the water, no runtime errors`,
    rows.length === MATRIX.length && rows.every(r => !r.bad.length && !r.errors.length), JSON.stringify(rows.map(r => [r.frame, r.bad.join(' ') || 'ok', r.roomy ? 'room' : 'no room', ...r.errors]))));
  // a canvas far shorter than any frame gives (the hub canvas forced to 40 / 24 / 12 css px): no hang, no error, still painted
  const g = await open(url, { hub: { coreLevel: 9, coreCharge: 50 } });
  await g.page.waitForFunction(() => document.getElementById('hubCityCanvas').__cityRaster === true, null, { timeout: 8000 }).catch(() => {});
  const tiny = [];
  for (const px of [40, 24, 12]) {
    const r = await Promise.race([
      g.page.evaluate((px) => {
        const gm = window.game, cv = document.getElementById('hubCityCanvas');
        cancelAnimationFrame(gm.screenAnimRaf); gm.screenAnimRaf = -1;
        for (const k of ['height', 'minHeight', 'maxHeight']) cv.style[k] = px + 'px';
        gm.hubSector = 'shore'; gm.hubCityShown = null; gm.hubCityLastT = 0; gm.hubCityReserveAt = 0; gm.hubCityReveal = null;
        const t0 = performance.now();
        for (const L of [6, 7, 9, 11, 12]) { gm.save.hub.coreLevel = L; gm.save.hub.coreCharge = 50; gm.hubCityShown = null; gm.renderHubCity(7.5); gm.hubCityLastT = 7.5; gm.renderHubCity(7.5); }
        return { px, h: cv.clientHeight, raster: cv.__cityRaster, stage: cv.__skyline && cv.__skyline.stage, ms: Math.round(performance.now() - t0) };
      }, px),
      wait(10000).then(() => ({ px, hung: true }))
    ]);
    tiny.push(r);
    if (r.hung) break;
  }
  out.push(report('CR-7 a very short Drugi brzeg canvas (40 / 24 / 12 css px, LVL 6-12) stays painted (no exception into the Canvas fallback), quick, without a runtime error', tiny.length === 3 && tiny.every(r => !r.hung && r.raster === true && r.h === r.px && r.stage === 12 && r.ms < 2000) && g.errors.length === 0, JSON.stringify({ tiny, errors: g.errors.slice(0, 2) })));
  await g.browser.close();
  return out;
}

/** GG-CITY-RASTER-02 round 3 (the owner's LVL 11 notes): the crane over the Shore Tower and its "NOWY BUDYNEK" tag, measured from
 *  what reaches the hub canvas (drawImage calls: the crane's head = the 380:134 sprite, its mast = the narrow strip at the head's
 *  scale) and canvas.__siteLabel. The square's and the fountain's place is worked out here from the layout's shares. */
const CRANE_RUN = async (list) => {
  const { CITY_RASTER_META: M } = await import('/city-raster.js');
  const gm = window.game, cv = document.getElementById('hubCityCanvas'), pitch = document.querySelector('#hubHeroStage .hub-city-pitch');
  cancelAnimationFrame(gm.screenAnimRaf); gm.screenAnimRaf = -1;
  const proto = CanvasRenderingContext2D.prototype, real = proto.drawImage, C = M.stage.crane, MS = M.stage.mast, P = M.far.plaza, out = [];
  let calls = null;
  proto.drawImage = function (im, ...a) { if (calls && this.canvas === cv && a.length === 4 && im.width < cv.width) calls.push(a); return real.call(this, im, ...a); };
  try {
    for (const [L, c, t] of list) {
      gm.save.hub.coreLevel = L; gm.save.hub.coreCharge = c; gm.hubSector = 'shore'; gm.updateCoinDisplays();
      gm.hubCityShown = null; gm.hubCityLastT = 0; gm.hubCityReserveAt = 0; gm.hubCityReveal = null;
      gm.renderHubCity(t); gm.hubCityLastT = t; calls = []; gm.renderHubCity(t);
      const k = cv.clientWidth / cv.getBoundingClientRect().width, cr = cv.getBoundingClientRect(), sw = document.getElementById('hubSectorSwitch').getBoundingClientRect();
      const w = cv.clientWidth, ground = cv.__shoreArt.ground, heads = calls.filter(([, , dw, dh]) => dw >= 8 && Math.abs(dw / dh - C.w / C.h) < 0.25);
      const head = heads.length ? heads.sort((a, b) => b[2] - a[2])[0] : null;
      const mast = head && calls.find(([x, y, dw, dh]) => Math.abs(dw - head[2] * MS.w / C.w) < 1 && dh > 0 && Math.abs(x + dw / 2 - (head[0] + C.stubX * head[2])) < 1.5 && y > head[1] - 1);
      // the square (shares of the width: SHORE_GEO.plazaL / plazaR and the 0.4% on each side) up to the tip of the fountain's jet
      const pw = 0.083 * w, ph = pw * P.h / P.w, pTop = ground + 2 - ph;
      const fountain = { x: 0.696 * w, y: Math.min(pTop, pTop + ph * P.bowl[1] / P.h - pw * 0.42), r: 0.779 * w, b: ground + 2 };
      const lab = cv.__siteLabel, tag = lab && { x: lab.x, y: lab.y, r: lab.x + lab.w, b: lab.y + lab.h };
      const hit = (a, b) => !!a && Math.min(a.r, b.r) - Math.max(a.x, b.x) > 0.5 && Math.min(a.b, b.b) - Math.max(a.y, b.y) > 0.5;
      out.push({ L, c, raster: cv.__cityRaster, skyTop: cv.__skyline.skyTop, skyline: cv.__skyline.top, text: pitch.offsetTop + pitch.offsetHeight - cv.offsetTop,
        tag: !!tag, onFountain: hit(tag, fountain), onSwitch: hit(tag, { x: (sw.left - cr.left) * k, y: (sw.top - cr.top) * k, r: (sw.right - cr.left) * k, b: (sw.bottom - cr.top) * k }),
        inside: !!tag && tag.x >= 0 && tag.r <= w && tag.y >= 0 && tag.b <= cv.clientHeight, tagTop: tag && tag.y,
        headW: head ? head[2] / w : 0, headTop: head ? head[1] : null, tall: head ? (Math.max(head[1] + head[3], mast ? mast[1] + mast[3] : 0) - head[1]) / head[3] : null });
    }
  } finally { proto.drawImage = real; }
  return out;
};
/** The crane's head at LVL 11: at least this share of the picture's width (LVL 8's is 9.1%, LVL 9's 6.3%), and the whole crane at
 *  most this many heads tall -- a limit for the four frames measured here only (LVL 11 is 1.5-5.9 heads there; LVL 8-9 cranes are
 *  3.4-11.5 at 390x844). Other frames differ with their shape: 768x1024, 1024x768 and 2560x1440 show 8.6-9.5 at LVL 11, still less
 *  than their own LVL 8 crane (10-12), so compare with LVL 8 on the same frame before adding one. */
const CRANE_HEAD_MIN = 0.08, CRANE_TALL_MAX = 8;

async function craneChecks(url) {
  const out = [];
  for (const [w, h, dsf] of [[390, 844, 2], [375, 667, 2], [1280, 720, 1], [390, 844, 3]]) {
    const g = await open(url, { w, h, dsf, hub: { coreLevel: 11, coreCharge: 0 } });
    await g.page.waitForFunction(() => document.getElementById('hubCityCanvas').__cityRaster === true, null, { timeout: 8000 }).catch(() => {});
    await wait(400);
    // (two times: the tag bobs up and down)
    const run = await g.page.evaluate(CRANE_RUN, [[11, 0, 7.5], [11, 0, 8.6], [11, 50, 7.5], [11, 50, 8.6], [11, 99, 7.5], [11, 99, 8.6], [10, 50, 7.5], [10, 85, 7.5], [10, 99, 7.5]]);
    const L11 = run.filter(x => x.L === 11), tag = `${w}x${h} DPR ${dsf}`, n1 = (v) => v == null ? v : +v.toFixed(3);
    out.push(report(`CR-8 ${tag}: LVL 11 at 0 / 50 / 99% (and LVL 10 at 50 / 85 / 99%): the "NOWY BUDYNEK" tag is clear of the square and its fountain, the headline and the sector switch, whole inside the picture`,
      run.every(x => x.raster === true && x.tag && !x.onFountain && !x.onSwitch && x.inside && x.tagTop >= x.text - 1), JSON.stringify(run.map(x => [x.L, x.c, x.onFountain ? 'FOUNTAIN' : '', x.onSwitch ? 'SWITCH' : '', x.inside ? '' : 'OUT', Math.round(x.tagTop), x.text]))));
    out.push(report(`CR-8 ${tag}: LVL 11 at 0 / 50 / 99%: the crane over the Shore Tower has a readable head (>= ${CRANE_HEAD_MIN * 100}% of the width), is at most ${CRANE_TALL_MAX} heads tall, nothing over skyTop`,
      L11.every(x => x.raster === true && x.headW >= CRANE_HEAD_MIN && x.tall <= CRANE_TALL_MAX && x.headTop >= x.skyTop - 0.01 && x.skyline >= x.skyTop - 0.01), JSON.stringify(L11.map(x => [x.c, n1(x.headW), n1(x.tall), n1(x.headTop), x.skyTop]))));
    out.push(report(`CR-8 ${tag}: no runtime errors`, g.errors.length === 0, g.errors.slice(0, 2).join(' | ')));
    await g.browser.close();
  }
  return out;
}

/** GG-CITY-RASTER-02 round 4 (the owner's first look): where the signs, the sky bridges and the buildings really land, read from the
 *  drawImage calls of a freshly composed frame -- the buildings' modules drawn on the scene-sized layer (their walls measured in the
 *  bitmaps: the columns at least 80% solid), the sign sprites and the bridge strips. Boxes in css px. */
const SIGN_RUN = async (list) => {
  const { CITY_RASTER_META: M, CITY_RASTER_DATA: D } = await import('/city-raster.js');
  const gm = window.game, cv = document.getElementById('hubCityCanvas'), proto = CanvasRenderingContext2D.prototype, real = proto.drawImage, out = [];
  cancelAnimationFrame(gm.screenAnimRaf); gm.screenAnimRaf = -1;
  const walls = {}, byUrl = {};
  for (const id of Object.keys(D.mod)) {
    const im = new Image(); im.src = D.mod[id].floor; await im.decode();
    const c = document.createElement('canvas'); c.width = im.naturalWidth; c.height = im.naturalHeight;
    const x = c.getContext('2d'); x.drawImage(im, 0, 0);
    const d = x.getImageData(0, 0, c.width, c.height).data; let l = -1, r = -1;
    for (let i = 0; i < c.width; i++) { let n = 0; for (let y = 0; y < c.height; y++) if (d[(y * c.width + i) * 4 + 3] >= 235) n++; if (n >= 0.8 * c.height) { if (l < 0) l = i; r = i; } }
    walls[id] = [l / c.width, (r + 1) / c.width];
    for (const p of ['roof', 'floor', 'base']) byUrl[D.mod[id][p]] = id;
  }
  // (the window facade a horizontal sign is centred on, share of the bitmap's width: the whole wall, but for the four types with a pillar or a slab on the left)
  const front = { '01': [52, 146], '03': [42, 148], '04': [38, 131], '09': [40, 137] };
  const strips = new WeakSet(), near = (a, b, e) => Math.abs(a - b) < e;
  let log = null, n = 0;
  proto.drawImage = function (im, ...a) {
    if (im.src === D.stage.bridge) strips.add(this.canvas);
    if (log) {
      const front = this.canvas !== cv && this.canvas.width === cv.width && this.canvas.height === cv.height, [x, y, w, h] = a.length === 8 ? a.slice(4) : a.length === 2 ? [...a, im.width, im.height] : a, k = this.canvas === cv ? 1 : cv.clientWidth / cv.width;
      const box = { l: x * k, t: y * k, r: (x + (w || 0)) * k, b: (y + (h || 0)) * k, n: n++, over: this.canvas === cv };
      if (front && im.src && byUrl[im.src]) log.seg.push({ ...box, id: byUrl[im.src] });
      else if (this.canvas === cv && im.getContext && a.length === 4 && near(w / h, M.stage.signV.w / M.stage.signV.h, 0.04) && w >= 2 && im.width !== 64) log.v.push(box);
      else if (this.canvas === cv && im.getContext && a.length === 4 && near(w / h, M.stage.signH.w / M.stage.signH.h, 0.25) && w >= 5) log.h.push(box);
      else if ((front || this.canvas === cv) && strips.has(im)) log.bridge.push(box);
    }
    return real.call(this, im, ...a);
  };
  try {
    for (const [L, c, sector] of list) {
      gm.save.hub.coreLevel = L; gm.save.hub.coreCharge = c; gm.hubSector = sector; gm.updateCoinDisplays();
      gm.hubCityShown = null; gm.hubCityLastT = 0; gm.hubCityReserveAt = 0; gm.hubCityReveal = null;
      // (another size first: the still layers are composed again for the logged frame)
      cv.style.paddingLeft = '1px'; gm.hubCityReserveAt = 0; gm.hubCityShown = null;
      gm.save.hub.coreLevel = L === 1 ? 2 : 1; gm.renderHubCity(7.5);
      cv.style.paddingLeft = ''; gm.save.hub.coreLevel = L; gm.hubCityShown = null; gm.hubCityReserveAt = 0; gm.renderHubCity(7.5);
      gm.hubCityShown = null; log = { seg: [], v: [], h: [], bridge: [] }; n = 0;
      gm.save.hub.coreLevel = L === 1 ? 2 : 1; gm.hubCityShown = null; const keep = log; log = null; gm.renderHubCity(7.5);
      log = keep; gm.save.hub.coreLevel = L; gm.hubCityShown = null; gm.hubCityReserveAt = 0; gm.renderHubCity(7.5);
      const f = log; log = null;
      // the buildings: module draws sharing a column (one type, one x), bottom up
      const map = new Map();
      f.seg.forEach(s => { const key = s.id + '|' + s.l.toFixed(2) + '|' + s.r.toFixed(2); const b = map.get(key) || { id: s.id, l: s.l + walls[s.id][0] * (s.r - s.l), r: s.l + walls[s.id][1] * (s.r - s.l), fl: s.l + (front[s.id] ? front[s.id][0] / 160 : walls[s.id][0]) * (s.r - s.l), fr: s.l + (front[s.id] ? front[s.id][1] / 160 : walls[s.id][1]) * (s.r - s.l), t: 1e9, b: -1e9, n: s.n }; b.t = Math.min(b.t, s.t); b.b = Math.max(b.b, s.b); b.n = Math.max(b.n, s.n); map.set(key, b); });
      const B = [...map.values()], cross = (a, b, e = 0.75) => Math.min(a.r, b.r) - Math.max(a.l, b.l) > e && Math.min(a.b, b.b) - Math.max(a.t, b.t) > e;
      const bad = [], solid = [];
      f.v.forEach(s => {
        // (the sprite: brackets from 3/94 on, the pill up to 77/94 -- mirrored on a left wall)
        const w = s.r - s.l, R = { l: s.l + w * 3 / 94, r: s.l + w * 77 / 94, t: s.t, b: s.b }, Lf = { l: s.l + w * 17 / 94, r: s.l + w * 91 / 94, t: s.t, b: s.b };
        const own = B.map(b => (near(R.l, b.r, 2.2) && s.t >= b.t - 1 && s.b <= b.b ? [b, R] : near(Lf.r, b.l, 2.2) && s.t >= b.t - 1 && s.b <= b.b ? [b, Lf] : null)).filter(Boolean);
        const ok = own.find(([b, r]) => !B.some(o => o !== b && cross(o, r)));
        solid.push(ok ? ok[1] : R);
        if (!own.length) bad.push('V not on a wall @' + s.l.toFixed(0)); else if (!ok) bad.push('V over a neighbour @' + s.l.toFixed(0));
      });
      f.h.forEach(s => {
        const w = s.r - s.l, r = { l: s.l + w * 12 / 220, r: s.l + w * 206 / 220, t: s.t + (s.b - s.t) * 0.15, b: s.b - (s.b - s.t) * 0.15 };
        const own = B.find(b => r.l >= b.l - 0.75 && r.r <= b.r + 0.75 && r.t >= b.t && r.b <= b.b && near((r.l + r.r) / 2, (b.fl + b.fr) / 2, 1.5) && !B.some(o => o !== b && o.n > b.n && cross(o, r)));
        solid.push(r);
        if (!own) bad.push('H not centred on its own visible facade @' + s.l.toFixed(0));
      });
      // the bridges: what of each is seen (not behind a building drawn later), and what it runs in front of
      let seen = 0; const bridges = [], shown = new Set();
      f.bridge.forEach(s => {
        B.forEach(b => { if ((s.over || s.n > b.n) && cross(b, s, 1)) bad.push('bridge in front of a building @' + s.l.toFixed(0)); });
        const my = (s.t + s.b) / 2; let best = [0, 0], x0 = null;
        for (let x = s.l; x <= s.r + 0.5; x += 0.5) { const hid = x > s.r || B.some(b => x > b.l && x < b.r && my > b.t && my < b.b); if (!hid) { if (x0 == null) x0 = x; } else if (x0 != null) { if (x - x0 > best[1] - best[0]) best = [x0, x]; x0 = null; } }
        const vis = { l: best[0], r: best[1], t: s.t, b: s.b };
        // (seen = at least 12 px of it in the open and glowing: a fifth of those pixels bright, r + g + b > 300 -- fog over it would dim it)
        let glow = 0;
        if (best[1] - best[0] >= 12) {
          const K = cv.width / cv.clientWidth, d = cv.getContext('2d').getImageData(Math.round(vis.l * K), Math.round(s.t * K), Math.round((vis.r - vis.l) * K), Math.max(1, Math.round((s.b - s.t) * K))).data;
          for (let i = 0; i < d.length; i += 4) if (d[i] + d[i + 1] + d[i + 2] > 300) glow++;
          glow /= d.length / 4;
        }
        const key = s.l.toFixed(1) + '|' + s.t.toFixed(1);
        if (glow >= 0.2 && !shown.has(key)) { shown.add(key); seen++; }
        bridges.push([Math.round(best[0]), Math.round(best[1]), Math.round(s.t), +glow.toFixed(2)]);
        if (solid.some(q => cross(q, vis))) bad.push('bridge over a sign @' + s.l.toFixed(0));
      });
      out.push({ L, c, sector, raster: cv.__cityRaster, buildings: B.length, v: f.v.length, h: f.h.length, seen, bridges, bad });
    }
  } finally { proto.drawImage = real; }
  return out;
};
/** Drugi brzeg at LVL 7: how bright the first three standing plots are -- the lit share (r + g + b > 300) and the mean of the box over
 *  their walls (x 0.404 .. 0.561 of the width, 0.13 of the room over the quay). */
const SHORE7_RUN = () => {
  const gm = window.game, cv = document.getElementById('hubCityCanvas'); cancelAnimationFrame(gm.screenAnimRaf); gm.screenAnimRaf = -1;
  gm.save.hub.coreLevel = 7; gm.save.hub.coreCharge = 0; gm.hubSector = 'shore'; gm.updateCoinDisplays();
  gm.hubCityShown = null; gm.hubCityLastT = 0; gm.hubCityReserveAt = 0; gm.hubCityReveal = null; gm.renderHubCity(7.5); gm.hubCityLastT = 7.5; gm.renderHubCity(7.5);
  const D = cv.width / cv.clientWidth, g = cv.__shoreArt.ground, room = Math.max(g - cv.__skyline.skyTop - 12, (g - cv.__skyline.skyTop) * 0.8);
  const x = Math.round(0.404 * cv.width), w = Math.round(0.157 * cv.width), y = Math.round((g - 0.13 * room) * D), h = Math.max(1, Math.round((g - 1) * D) - y);
  const d = cv.getContext('2d').getImageData(x, y, w, h).data; let lit = 0, sum = 0;
  for (let i = 0; i < d.length; i += 4) { const v = d[i] + d[i + 1] + d[i + 2]; if (v > 300) lit++; sum += v / 3; }
  return { lit: lit / (d.length / 4), mean: sum / (d.length / 4), raster: cv.__cityRaster };
};
/** The least LVL 7 may show in that box (measured: 6ee90df 3-5% lit, mean 56; round 4 29-33%, mean 89-91). */
const SHORE7_LIT = 0.22, SHORE7_MEAN = 78;

async function signChecks(url) {
  const out = [];
  for (const [w, h, dsf] of [[390, 844, 2], [375, 667, 2], [1280, 720, 1], [390, 844, 3]]) {
    const g = await open(url, { w, h, dsf, hub: { coreLevel: 2, coreCharge: 0 } });
    await g.page.waitForFunction(() => document.getElementById('hubCityCanvas').__cityRaster === true, null, { timeout: 8000 }).catch(() => {});
    await wait(400);
    const list = [];
    for (const L of [3, 4, 5, 6]) for (const c of L === 6 ? [0] : [0, 30, 50, 75, 99]) list.push([L, c, 'center']);
    const C = await g.page.evaluate(SIGN_RUN, list);
    const S = await g.page.evaluate(SIGN_RUN, [[9, 0, 'shore'], [9, 60, 'shore'], [10, 0, 'shore'], [11, 0, 'shore'], [12, 0, 'shore']]);
    const tag = `${w}x${h} DPR ${dsf}`, big = h >= 700, brief = (r) => JSON.stringify(r.map(x => [x.sector[0] + x.L + '/' + x.c, 'b' + x.buildings, 'v' + x.v, 'h' + x.h, 'br' + x.seen, ...new Set(x.bad)]));
    const all = [...C, ...S], signBad = (x) => x.bad.filter(m => /^[VH] /.test(m)).length, brBad = (x) => x.bad.filter(m => /^bridge/.test(m)).length;
    out.push(report(`CR-9 ${tag}: every sign belongs to one building (Centrum LVL 3-6, Drugi brzeg LVL 9-12): a vertical one's brackets touch its own wall and it lies on no neighbour, a horizontal one is centred on its own visible facade (its windows)`,
      all.every(x => x.raster === true && x.buildings >= 3 && !signBad(x)) && (!big || C.every(x => x.v + x.h >= 2)), brief(all)));
    out.push(report(`CR-9 ${tag}: the sky bridges never run in front of a building or over a sign${big ? ', and at least one is clearly seen (>= 12 px, glowing) at LVL 4, 5 and 6' : ''}; none at LVL 3`,
      C.every(x => !brBad(x) && (x.L >= 4 || !x.bridges.length) && (!big || x.L < 4 || x.seen >= 1)), JSON.stringify(C.map(x => [x.L + '/' + x.c, x.seen, x.bridges.slice(0, 4), ...new Set(x.bad.filter(m => /^bridge/.test(m)))]))));
    const b7 = await g.page.evaluate(SHORE7_RUN);
    if (h >= 700) out.push(report(`CR-9 ${tag}: Drugi brzeg LVL 7 is bright enough to read: the standing buildings' box is at least ${SHORE7_LIT * 100}% lit, mean >= ${SHORE7_MEAN}`, b7.raster === true && b7.lit >= SHORE7_LIT && b7.mean >= SHORE7_MEAN, JSON.stringify({ lit: +b7.lit.toFixed(4), mean: +b7.mean.toFixed(1) })));
    out.push(report(`CR-9 ${tag}: no runtime errors`, g.errors.length === 0, g.errors.slice(0, 2).join(' | ')));
    await g.browser.close();
  }
  return out;
}

async function revealChecks(url) {
  const out = [];
  for (const reduced of [false, true]) {
    const g = await open(url, { hub: { coreLevel: 3, coreCharge: 10 }, reduced });
    await g.page.waitForFunction(() => document.getElementById('hubCityCanvas').__cityRaster === true, null, { timeout: 8000 }).catch(() => {});
    const r = await g.page.evaluate(() => {
      const gm = window.game, cv = document.getElementById('hubCityCanvas');
      cancelAnimationFrame(gm.screenAnimRaf); gm.screenAnimRaf = -1; gm.hubSector = 'center';
      const shots = [];
      for (const age of [0.2, 0.6, 1.5, 2.8]) {
        gm.hubCityShown = null; gm.hubCityLastT = 0; gm.hubCityReveal = null; gm.renderHubCity(10); gm.hubCityStageSeen = 3;
        gm.hubCityReveal = { level: 3, t0: 10 - age }; gm.hubCityLastT = 10; gm.renderHubCity(10);
        shots.push({ age, reveal: cv.__reveal, raster: cv.__cityRaster, url: cv.toDataURL().length });
      }
      return shots;
    });
    out.push(report(`CR-5 ${reduced ? 'reduced motion' : 'reveal'}: the LVL 3 stage reveal plays on the painted city${reduced ? ' (banner only)' : ''}`, r.every(x => x.reveal === 3 && x.raster === true) && g.errors.length === 0, JSON.stringify(r)));
    await g.browser.close();
  }
  const g = await open(url, { hub: { coreLevel: 4, coreCharge: 20 } });
  await g.page.waitForFunction(() => document.getElementById('hubCityCanvas').__cityRaster === true, null, { timeout: 8000 }).catch(() => {});
  const th = await g.page.evaluate(async () => {
    window.game.openCoreCityRoadmap(); await new Promise(r => setTimeout(r, 150));
    return [...document.querySelectorAll('#infoSheet canvas.info-roadmap-city')].map(cv => ({ lv: +cv.dataset.cityLevel, raster: cv.__cityRaster, stage: cv.__skyline && cv.__skyline.stage }));
  });
  out.push(report('CR-5 the roadmap: LVL 2-6 thumbnails are the painted Centrum, LVL 7-12 the painted Drugi brzeg, each at its stage', th.length === 11 && th.every(x => x.raster === true && x.stage === x.lv), JSON.stringify(th)));
  out.push(report('CR-5 roadmap: no runtime errors', g.errors.length === 0, g.errors.slice(0, 2).join(' | ')));
  await g.browser.close();
  return out;
}

async function costChecks(url) {
  const out = [];
  // the LVL 6 Centrum and (GG-CITY-RASTER-02 round 2) the LVL 12 Drugi brzeg, painted vs Canvas
  for (const [sector, L, label] of [['center', 6, 'LVL 6 Centrum'], ['shore', 12, 'LVL 12 Drugi brzeg']]) {
    const ms = {};
    for (const [name, extra] of [['painted', ''], ['canvas', NO_BITMAPS]]) {
      const g = await open(url, { hub: { coreLevel: L, coreCharge: 30 }, extra, dsf: 2 });
      // (the sector in view asks for the bitmaps with its first frame; let them arrive)
      await g.page.evaluate((v) => { window.game.hubSector = v; }, sector);
      await wait(1500);
      ms[name] = await g.page.evaluate((v) => {
        const gm = window.game; cancelAnimationFrame(gm.screenAnimRaf); gm.screenAnimRaf = null; gm.hubSector = v;
        gm.renderHubCity(10); gm.renderHubCity(10.01);
        const t0 = performance.now();
        for (let i = 0; i < 240; i++) gm.renderHubCity(10 + i / 60);
        return { ms: (performance.now() - t0) / 240, raster: document.getElementById('hubCityCanvas').__cityRaster };
      }, sector);
      await g.browser.close();
    }
    console.log(`  (${label}, phone 390x844 DPR 2: painted ${ms.painted.ms.toFixed(2)} ms, Canvas ${ms.canvas.ms.toFixed(2)} ms per frame)`);
    out.push(report(`CR-6 the painted ${label} draws in under 8 ms a frame and no slower than the Canvas one + 1 ms (same machine, same page)`, ms.painted.raster === true && ms.canvas.raster === false && ms.painted.ms < 8 && ms.painted.ms <= ms.canvas.ms + 1, JSON.stringify(ms)));
  }
  return out;
}

export async function runCityRaster1Checks(url, { baseDir = null, only = null } = {}) {
  const parts = { module: () => moduleChecks(), miasto: () => miastoChecks(url), fallback: () => fallbackChecks(url), shore: () => shoreChecks(url, baseDir), frames: () => shoreFrameChecks(url), crane: () => craneChecks(url), signs: () => signChecks(url), reveal: () => revealChecks(url), cost: () => costChecks(url) };
  const out = [];
  for (const [k, fn] of Object.entries(parts)) if (!only || only.includes(k)) out.push(...await fn());
  return out;
}

if (isMain(import.meta.url)) {
  const { server, url } = await serve();
  const only = arg('only', '') ? arg('only').split(',') : null;
  const res = await runCityRaster1Checks(url, { baseDir: arg('base', null), only });
  server.close();
  const failed = res.filter(r => !r.ok);
  console.log(`\n${res.length - failed.length}/${res.length} GG-CITY-RASTER-01 checks passed`);
  process.exit(failed.length || !res.length ? 1 : 0);
}
