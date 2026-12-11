// GG-ROAD-CAMPAIGN-RASTER-01: an even road between the lots (no black blocks under the junction plates, no dark band along the quarters)
// and the finished Arena look in Campaign (painted lots of the district's floor, the 21 object bitmaps with their outlined copies,
// the floor contrast). A stage test: THIS checkout (the candidate) vs a base checkout (--base=DIR, a worktree of the base commit).
//   node qa/roadcamp1.mjs --base=DIR [--only=road,floor,objects,contrast,daily,still,shots,perf] [--reps=3]
// Checks (the same method on base and candidate; the base numbers are printed as the positive control):
//   RC-ROAD    every road pixel of a round's floor (Game.cityFloor: contrast on) -- the 64 Arena blocks at gfx 2 and gfx 0 and a 4x4
//              Campaign board of each of the 12 districts -- is the carriageway, not darker: "dark" = Rec.709 luma more than 4 below the
//              carriageway's own tone, the mode of the measured street pixels (round 2: the road is one darker tone, ROAD_TONE; the base's
//              carriageway #0e1622 = 20.6, its gutter #080d15 = 12.5, the cast shadow below that); road pixels = the street bands of the
//              non-edge grid lines, 1 px off each curb. Candidate: <= 0.5 % dark in every block; base: printed (the reported defect).
//              Plus the real frame at the owner's spot (Arena, the junction east of the PORT SYNTEZ sign block, the vertical street
//              between (1,5) and (2,5), objects removed), gfx 2 and gfx 0: the street strip from the plate to the next crossing.
//   RC-ONLY    the road is the only Arena floor change: candidate chunks differ from the base only inside the street bands and the
//              RAD squares under the quarters' rounded corners (+-2 px; the world-edge band counts as street: the old shadow lay there too), and with the QA switch ?road=base every Arena chunk is
//              byte-identical to the base (gfx 2, gfx 0); round 2: the welcome scene's floor (contrast off) gets the even road too -- with
//              ?road=base it is byte-identical to the base, by default it changes only in the street bands / corner squares and has no dark road.
//   RC-FLOOR   Campaign: every block of the board (and its ring) of each of the 12 districts draws a painted texture of the district's
//              floor set (Rozdział II -> DISTRICT_FLOOR), the variant (i + 2j + district index) mod n, no equal side neighbours; 768 px at
//              gfx 2, 512 at gfx 0; undecodable textures -> every Campaign chunk byte-identical to the base (?road=base: the vector lots);
//              a real mission at gfx 0 on a fresh page paints the vector fallback first and, once the set decodes, its chunks are dropped
//              and repainted with the texture (CityFloor.watch for Campaign).
//   RC-OBJ     Campaign entities: each of the 20 kinds a Campaign entity can be (the 21 minus `landmark`, see VECTOR_SPECS) draws its bitmap's outlined copy (`eat` when the tier may eat it, `big` otherwise),
//              its perceived size P (geometric mean of the opaque bbox half side and the area-equivalent radius, alpha > 140, 3 px per
//              unit, the 2 px set on a DPR 1 desktop and the 3 px set on a DPR 3 phone) within +-4 % of the base's vector look, its radius = the base's (--derive prints CAMPAIGN_RASTER_FIT for game.js); bosses (landmark entities), the convoy, Mostek,
//              Lustro, mission glyphs and the golden byte draw no bitmap and are pixel-identical to the base.
//   RC-CONTRAST Campaign (a real mission, gfx 2): the painted lots are toned (lot luma and chroma below ?objContrast=off) and the objects
//              draw the outlined copies; with ?objContrast=off the textures and the plain bitmaps stay (no copies, no toning).
//   RC-DAILY   Wyzwanie dnia: its floor at the owner's spot is byte-identical to an Arena round's (no objects), and its objects draw bitmaps.
//   RC-STILL   0 chunk repaints over 60 still frames after the decode (Arena and Campaign, gfx 2 and gfx 0).
//   RC-SHOTS   frames base / candidate (phone 375x667 DPR 2, desktop 1280x800): the main menu (round 2), the junction (zoomed, gfx 2 / gfx 0), an Arena view at gfx 0,
//              Wyzwanie dnia, one mission per floor (6, + 2 of Rozdział II), a boss mission (camera on the boss) ->
//              qa/out/20261211-droga-kampania-raster/zrzuty/<base|kandydat>/
//   RC-PERF    informative: Campaign render ms (M48, the most objects in view, gfx 2, desktop) base vs candidate, alternately, N reps
//              (perf1 --bench is the measure).
import fs from 'node:fs';
import path from 'node:path';
import { serve, openGame, veteranSave, report, QA_RANDOM, OUT, isMain } from './lib.mjs';

const opt = (k, d) => { const a = process.argv.find(x => x.startsWith(`--${k}=`)); return a ? a.slice(k.length + 3) : d; };
const ONLY = opt('only', 'road,floor,objects,contrast,daily,still,shots,perf').split(',');
const REPS = +opt('reps', 3);
const DIR = path.join(OUT, '20261211-droga-kampania-raster');
const SHOTS = path.join(DIR, 'zrzuty');
const FRAMES = { phone: { w: 375, h: 667, mobile: true, dsf: 2 }, pc: { w: 1280, h: 800, mobile: false, dsf: 1 } };
const DENSE = { w: 390, h: 844, mobile: true, dsf: 3 };   // RC-OBJ at DPR 3: the 3 px bitmaps / copies
const THEMES = ['plac', 'park', 'port', 'galeria', 'dachy', 'rdzen', 'metro', 'bazar', 'fabryka', 'zatoka', 'ogrody', 'chmura'];
const READY = () => window.game && window.__qaBridge && window.__qaBridge.ready && window.game.state;
const FROZEN_T = 600000;

async function session(url, frame = 'pc', { query = '', initScript = '' } = {}) {
  const f = frame === 'dense' ? DENSE : FRAMES[frame];
  const g = await openGame(url, { viewport: { width: f.w, height: f.h }, mobile: f.mobile, deviceScaleFactor: f.dsf, initScript: QA_RANDOM + initScript, query });
  const s = await veteranSave(g.page, { missions: 240, coins: 800, runsPlayed: 12 });
  await g.page.evaluate((v) => localStorage.setItem('vectorHoleSave_v1', JSON.stringify(v)), s);
  await g.page.reload();
  await g.page.waitForFunction(READY);
  return g;
}

/** In-page helpers (installed as an init script): hashing, luma, the street mask, the texture / bitmap source tables. */
const HELPERS = `(() => {
  const P = 375, R = 64, B = 2, RAD = 22;
  window.__rc = {
    hash(d) { let a = 2166136261; for (let i = 0; i < d.length; i++) a = Math.imul(a ^ d[i], 16777619); return (a >>> 0).toString(16); },
    luma(d, p) { return 0.2126 * d[p] + 0.7152 * d[p + 1] + 0.0722 * d[p + 2]; },
    // round 2: "dark" is relative to the carriageway's own tone (the road got darker on purpose): the mode of the street pixels' luma
    // (1-luma bins) is the carriageway, a pixel more than DARK_STEP below it is a dark block (the old gutter sat 8 below, the shadow more)
    darkOf(L) {
      const h = new Map(); for (const v of L) { const b = Math.round(v); h.set(b, (h.get(b) || 0) + 1); }
      let mode = 0, best = -1; for (const [b, c] of h) if (c > best) { best = c; mode = b; }
      let dark = 0; for (const v of L) if (v < mode - 4) dark++;
      return { n: L.length, dark, frac: L.length ? dark / L.length : 0, road: mode };
    },
    edge(L, theme) { return !theme && (L <= 0 || L >= 8); },
    // world point (wx, wy) in a street band of a non-edge grid line, m world units off each curb (m < 0 widens the band);
    // theme 'any' = the world-edge bands too (the road's dark border: the old cast shadow lay on it as well)
    inStreet(wx, wy, theme, m) {
      const Lx = Math.round(wx / P), Ly = Math.round(wy / P);
      return (!this.edge(Lx, theme) && Math.abs(wx - Lx * P) <= R / 2 - m) || (!this.edge(Ly, theme) && Math.abs(wy - Ly * P) <= R / 2 - m);
    },
    inCornerSquare(wx, wy, m) {
      const i = Math.floor(wx / P), j = Math.floor(wy / P), bx = i * P + R / 2, by = j * P + R / 2, bs = P - R;
      const lx = wx - bx, ly = wy - by;
      return (lx >= -m && lx <= RAD + m || lx >= bs - RAD - m && lx <= bs + m) && (ly >= -m && ly <= RAD + m || ly >= bs - RAD - m && ly <= bs + m);
    },
    /** dark share of the street pixels of chunk (i, j) drawn at scale s (device px per world unit) */
    chunkDark(cv, i, j, s, theme) {
      const d = cv.getContext('2d').getImageData(0, 0, cv.width, cv.height).data, W = cv.width;
      const L = [];
      for (let y = 0; y < cv.height; y++) for (let x = 0; x < W; x++) {
        const wx = i * P - B + (x + 0.5) / s, wy = j * P - B + (y + 0.5) / s;
        if (!this.inStreet(wx, wy, theme, 1)) continue;
        L.push(this.luma(d, (y * W + x) * 4));
      }
      return this.darkOf(L);
    },
    async tables() {
      if (this.src) return this.src;
      const sets = { plac: 'pm', dachy: 'tg', port: 'ps', park: 'pi', galeria: 'gg', rdzen: 'rm' }, src = {};
      for (const [floor, p] of Object.entries(sets)) for (const size of [768, 512]) {
        const m = await import('./' + p + '-tex-' + size + '.js');
        m[p.toUpperCase() + '_TEX_' + size].forEach((u, v) => { src[u] = { floor, v, size }; });
      }
      for (const q of [2, 3]) {
        const r = await import('./objects-raster-' + q + '.js'), c = await import('./objects-contrast-' + q + '.js');
        for (const [k, u] of Object.entries(r['OBJECT_RASTER_' + q + 'PX'])) src[u] = { kind: k, copy: 'bitmap', q };
        for (const [k, e] of Object.entries(c['OBJECT_CONTRAST_' + q + 'PX'])) for (const mode of ['eat', 'big']) src[e[mode].src] = { kind: k, copy: mode, q };
      }
      return (this.src = src);
    }
  };
  // drawImage hook: what was drawn while __rc.cur names a block / an entity
  const o = CanvasRenderingContext2D.prototype.drawImage;
  window.__rcSeen = {};
  CanvasRenderingContext2D.prototype.drawImage = function (im) {
    if (im instanceof HTMLImageElement && window.__rcCur) (window.__rcSeen[window.__rcCur] || (window.__rcSeen[window.__rcCur] = [])).push(im.src);
    return o.apply(this, arguments);
  };
})();`;

const BREAK = `(() => { const d = Object.getOwnPropertyDescriptor(HTMLImageElement.prototype, 'src'); Object.defineProperty(HTMLImageElement.prototype, 'src', { set(v) { d.set.call(this, /tex|webp|png/.test(String(v).slice(0, 40)) ? 'data:image/webp;base64,AAAA' : v); }, get() { return d.get.call(this); } }); })();`;

/** Every chunk of the Arena (theme null) or of a Campaign board (blocks 1..6) on a fresh CityFloor, painted twice around the decode. */
const CHUNKS = `(async ({ gfx, contrast, themes, dark, wait }) => {
  const gm = window.game, rc = window.__rc, sleep = (ms) => new Promise(r => setTimeout(r, ms));
  gm.applyGfx(gfx);
  const out = {};
  for (const theme of themes) {
    const fl = new gm.cityFloor.constructor();
    fl.rich = gfx > 0; fl.contrast = contrast;
    const blocks = [];
    for (let j = 0; j < 8; j++) for (let i = 0; i < 8; i++) if (!theme || (i >= 1 && i <= 6 && j >= 1 && j <= 6)) blocks.push([i, j]);
    for (let k = 0; k < 2; k++) {
      window.__rcSeen = {};
      for (const [i, j] of blocks) { window.__rcCur = (theme || '*') + '|' + i + '|' + j; fl.render(i, j, 1, theme, fl.cache.get((theme || '*') + '|' + i + '|' + j) || null); }
      window.__rcCur = null;
      if (k === 0) await sleep(wait);
    }
    for (const [i, j] of blocks) {
      const key = (theme || '*') + '|' + i + '|' + j, e = fl.cache.get(key), cv = e.canvas;
      const r = { hash: rc.hash(cv.getContext('2d').getImageData(0, 0, cv.width, cv.height).data), seen: window.__rcSeen[key] || [] };
      if (dark && (!theme || (i >= 2 && i <= 5 && j >= 2 && j <= 5))) r.dark = rc.chunkDark(cv, i, j, 1, theme);
      out[key] = r;
    }
  }
  return out;
})`;

async function chunks(url, args, { query = '', initScript = '' } = {}) {
  const g = await session(url, 'pc', { query, initScript: HELPERS + initScript });
  const r = await g.page.evaluate(`${CHUNKS}(${JSON.stringify({ wait: 1500, dark: false, ...args })})`);
  await g.browser.close();
  return r;
}

/** The 64 Arena chunks of a round's floor (contrast on), painted around the decode: `urls` = PNG data URLs (lossless) or, given
 *  `against` (the base's data URLs), the candidate's comparison done in the page: changed pixels and those outside the street bands /
 *  corner squares (+-2 px). */
const ARENA_PIXELS = `(async ({ gfx, against, contrast }) => {
  const gm = window.game, rc = window.__rc, sleep = (ms) => new Promise(r => setTimeout(r, ms));
  gm.applyGfx(gfx);
  const fl = new gm.cityFloor.constructor();
  fl.rich = gfx > 0; fl.contrast = contrast !== false;   // false = the welcome scene's floor (SCREEN_FLOOR)
  for (let k = 0; k < 2; k++) { for (let j = 0; j < 8; j++) for (let i = 0; i < 8; i++) fl.render(i, j, 1, null, fl.cache.get('*|' + i + '|' + j) || null); if (!k) await sleep(1500); }
  if (!against) {
    const urls = {};
    for (let j = 0; j < 8; j++) for (let i = 0; i < 8; i++) urls[i + ',' + j] = fl.cache.get('*|' + i + '|' + j).canvas.toDataURL('image/png');
    return urls;
  }
  let changed = 0, outside = 0;
  const P = 375, B = 2, where = {};
  for (let j = 0; j < 8; j++) for (let i = 0; i < 8; i++) {
    const cv = fl.cache.get('*|' + i + '|' + j).canvas, W = cv.width;
    const A = cv.getContext('2d').getImageData(0, 0, W, W).data;
    const im = new Image(); im.src = against[i + ',' + j]; await im.decode();
    const t = document.createElement('canvas'); t.width = t.height = W;
    const tc = t.getContext('2d'); tc.drawImage(im, 0, 0);
    const Bd = tc.getImageData(0, 0, W, W).data;
    for (let p = 0; p < A.length; p += 4) {
      if (A[p] === Bd[p] && A[p + 1] === Bd[p + 1] && A[p + 2] === Bd[p + 2] && A[p + 3] === Bd[p + 3]) continue;
      changed++;
      const x = (p / 4) % W, y = Math.floor(p / 4 / W), wx = i * P - B + x + 0.5, wy = j * P - B + y + 0.5;
      if (!rc.inStreet(wx, wy, 'any', -2) && !rc.inCornerSquare(wx, wy, 2)) { outside++; const c = Math.round(wx - Math.floor(wx / P) * P) + ',' + Math.round(wy - Math.floor(wy / P) * P); if (Object.keys(where).length < 12 || where[c]) where[c] = (where[c] || 0) + 1; }
    }
  }
  return { changed, outside, where: Object.entries(where).sort((a, b) => b[1] - a[1]).slice(0, 12) };
})`;

export async function arenaPixels(url, gfx, against = null, contrast = true) {
  const g = await session(url, 'pc', { initScript: HELPERS });
  const r = await g.page.evaluate(`${ARENA_PIXELS}(${JSON.stringify({ gfx, against, contrast })})`);
  await g.browser.close();
  return r;
}

/** Stages an Arena round (seed 2024) or Wyzwanie dnia with the camera on the owner's spot; objects removed unless `objects`. */
const STAGE_ARENA = `(({ gfx, daily, zoom, cx, cy, objects }) => {
  const g = window.game;
  performance.now = () => ${FROZEN_T};
  window.__qaSeedRandom(2024);
  g.applyGfx(gfx);
  if (daily) g.startDailyChallenge(); else g.startRound({ seed: 2024 });
  if (g.rafId) cancelAnimationFrame(g.rafId);
  g.running = false;
  for (let k = 0; k < 4; k++) g.update(1 / 60);
  if (!objects) { g.objects = []; g.bots = []; g.player.x = -900; g.player.y = -900; }
  else { g.player.x = cx; g.player.y = cy + 120; }
  if (zoom) g.zoom = zoom;
  g.camera.x = cx; g.camera.y = cy;
  g.particles = []; g.ripples = []; g.floatTexts = []; g.shake = 0; g.banner = null; g.bannerQueue = [];
  for (let k = 0; k < 4; k++) g.render(1);
  return { daily: !!g.isDailyRun, objects: g.objects.length };
})`;

/** A Campaign mission frozen just after START (camera on the player, or on its boss with `boss`). */
const STAGE_MISSION = `(({ id, gfx, boss }) => {
  const g = window.game;
  performance.now = () => ${FROZEN_T};
  window.__qaSeedRandom(7);
  g.applyGfx(gfx);
  g.startCampaignMission(id);
  if (g.introPending) g.beginMissionPlay();
  if (g.rafId) cancelAnimationFrame(g.rafId);
  g.running = false;
  for (let k = 0; k < 3; k++) g.update(1 / 60);
  const lm = g.campaignEntities.find(e => e.type === 'landmark');
  if (boss && lm) { g.camera.x = lm.x; g.camera.y = lm.y + 60; }
  g.particles = []; g.ripples = []; g.floatTexts = []; g.shake = 0; g.banner = null; g.bannerQueue = [];
  for (let k = 0; k < 4; k++) g.renderCampaign(1);
  return { theme: g.campaignTheme(), n: g.campaignEntities.length, boss: lm ? lm.artKind() : null };
})`;

const FRAME_DARK = `(({ x0, x1, y0, y1 }) => {
  // dark share of a world rect (the street strip) in the game canvas
  const g = window.game, ctx = g.ctx, cv = ctx.canvas, z = g.zoom * g.dpr, rc = window.__rc;
  const X0 = Math.round(cv.width / 2 + (x0 - g.camera.x) * z), X1 = Math.round(cv.width / 2 + (x1 - g.camera.x) * z);
  const Y0 = Math.round(cv.height / 2 + (y0 - g.camera.y) * z), Y1 = Math.round(cv.height / 2 + (y1 - g.camera.y) * z);
  const d = ctx.getImageData(X0, Y0, X1 - X0, Y1 - Y0).data;
  const L = []; for (let p = 0; p < d.length; p += 4) L.push(rc.luma(d, p));
  const r = rc.darkOf(L);
  return { n: r.n, dark: r.dark, frac: +r.frac.toFixed(4), road: r.road };
})`;

const FRAME_HASH = `(() => { const ctx = window.game.ctx, cv = ctx.canvas; return window.__rc.hash(ctx.getImageData(0, 0, cv.width, cv.height).data); })`;

async function settle(page, campaign) {
  const draw = campaign ? 'renderCampaign' : 'render';
  await page.evaluate((d) => { for (let k = 0; k < 4; k++) window.game[d](1); }, draw);
  await page.waitForTimeout(1800);
  await page.evaluate((d) => { for (let k = 0; k < 6; k++) window.game[d](1); }, draw);
}

/* -------------------------------- RC-ROAD / RC-ONLY -------------------------------- */
async function road(cur, base, results) {
  const out = {};
  for (const gfx of [2, 0]) {
    const C = await chunks(cur, { gfx, contrast: true, themes: [null], dark: true });
    const Bs = await chunks(base, { gfx, contrast: true, themes: [null], dark: true });
    const worst = (m) => Object.entries(m).filter(([, r]) => r.dark).reduce((w, [k, r]) => (r.dark.frac > w.frac ? { key: k, frac: +r.dark.frac.toFixed(4) } : w), { frac: 0 });
    const mean = (m) => { const v = Object.values(m).filter(r => r.dark); return +(v.reduce((s, r) => s + r.dark.frac, 0) / v.length).toFixed(4); };
    out['arena' + gfx] = { cand: { mean: mean(C), worst: worst(C) }, base: { mean: mean(Bs), worst: worst(Bs) } };
    results.push(report(`RC-ROAD Arena gfx ${gfx}: no dark road pixels in any of the 64 blocks (round floor)`, worst(C).frac <= 0.005, JSON.stringify(out['arena' + gfx])));
  }
  const CC = await chunks(cur, { gfx: 2, contrast: true, themes: THEMES, dark: true });
  const BC = await chunks(base, { gfx: 2, contrast: true, themes: THEMES, dark: true });
  const perTheme = (m) => Object.fromEntries(THEMES.map(t => [t, +Math.max(...Object.entries(m).filter(([k, r]) => k.startsWith(t + '|') && r.dark).map(([, r]) => r.dark.frac)).toFixed(4)]));
  const ct = perTheme(CC), bt = perTheme(BC);
  results.push(report('RC-ROAD Campaign: no dark road pixels on the board of any of the 12 districts', Object.values(ct).every(v => v <= 0.005), JSON.stringify({ cand: ct, base: bt })));

  // the owner's spot: the vertical street x = 750 between blocks (1,5) and (2,5), from below the plate down to the next crossing
  const strip = { x0: 750 - 31, x1: 750 + 31, y0: 1875 + 34, y1: 1875 + 290 };
  for (const gfx of [2, 0]) {
    const res = {};
    for (const [name, url] of [['cand', cur], ['base', base]]) {
      const g = await session(url, 'pc', { initScript: HELPERS });
      await g.page.evaluate(`${STAGE_ARENA}(${JSON.stringify({ gfx, zoom: 2.2, cx: 750, cy: 1875 + 150 })})`);
      await settle(g.page, false);
      res[name] = await g.page.evaluate(`${FRAME_DARK}(${JSON.stringify(strip)})`);
      await g.browser.close();
    }
    results.push(report(`RC-ROAD the owner's spot (Arena, street east of PORT SYNTEZ, real frame) gfx ${gfx}: no dark blocks`, res.cand.frac <= 0.005, JSON.stringify(res)));
    out['spot' + gfx] = res;
  }

  for (const gfx of [2, 0]) {
    const v = await arenaPixels(cur, gfx, await arenaPixels(base, gfx));
    results.push(report(`RC-ONLY gfx ${gfx}: every changed Arena floor pixel is in a street band / under a quarter's rounded corner`, v.changed > 0 && v.outside === 0, JSON.stringify(v)));
    const old = await chunks(cur, { gfx, contrast: true, themes: [null] }, { query: '?road=base' });
    const bh = await chunks(base, { gfx, contrast: true, themes: [null] });
    const diff = Object.keys(bh).filter(k => bh[k].hash !== old[k].hash);
    results.push(report(`RC-ONLY gfx ${gfx}: with ?road=base all 64 Arena chunks are byte-identical to the base`, diff.length === 0 && Object.keys(bh).length === 64, `differ ${diff.length}: ${diff.slice(0, 8).join(' ')}`));
  }
  // round 2 (the owner's decision): the welcome scene / menu floor (contrast off) gets the even road too -- only the road: with ?road=base
  // its 64 chunks are the base's byte for byte (lots, toning, step shadow untouched), by default its road has no dark blocks either
  const wo = await chunks(cur, { gfx: 1, contrast: false, themes: [null] }, { query: '?road=base' });
  const wb = await chunks(base, { gfx: 1, contrast: false, themes: [null], dark: true });
  const wd = Object.keys(wb).filter(k => wb[k].hash !== wo[k].hash);
  results.push(report('RC-ONLY the welcome scene floor (contrast off, gfx 1) with ?road=base: all 64 Arena chunks byte-identical to the base', wd.length === 0 && Object.keys(wb).length === 64, `differ ${wd.length}`));
  const wc = await chunks(cur, { gfx: 1, contrast: false, themes: [null], dark: true });
  const wcw = Object.entries(wc).filter(([, r]) => r.dark).reduce((w, [k, r]) => (r.dark.frac > w.frac ? { key: k, frac: +r.dark.frac.toFixed(4) } : w), { frac: 0 });
  const wbw = Object.entries(wb).filter(([, r]) => r.dark).reduce((w, [k, r]) => (r.dark.frac > w.frac ? { key: k, frac: +r.dark.frac.toFixed(4) } : w), { frac: 0 });
  results.push(report('RC-ROAD the welcome scene / menu floor (contrast off, gfx 1): the even road, no dark road pixels in any block', wcw.frac <= 0.005 && Object.keys(wc).some(k => wc[k].hash !== wb[k].hash), JSON.stringify({ cand: wcw, base: wbw })));
  const wv = await arenaPixels(cur, 1, await arenaPixels(base, 1, null, false), false);
  results.push(report('RC-ONLY the welcome scene floor: every changed pixel is in a street band / under a quarter\'s rounded corner', wv.changed > 0 && wv.outside === 0, JSON.stringify(wv)));
  return out;
}

/* -------------------------------- RC-FLOOR -------------------------------- */
async function floor(cur, base, results) {
  const facts = {};
  for (const gfx of [2, 0]) {
    const g = await session(cur, 'pc', { initScript: HELPERS });
    const r = await g.page.evaluate(async ({ gfx, THEMES, CHUNKS }) => {
      const src = await window.__rc.tables();
      const m = await (0, eval)(CHUNKS)({ gfx, contrast: true, themes: THEMES, dark: false, wait: 1800 });
      const res = {};
      for (const theme of THEMES) {
        const k = DISTRICTS.findIndex(q => q.id === theme);
        const grid = {}, bad = [];
        let sizes = new Set();
        for (let j = 1; j <= 6; j++) for (let i = 1; i <= 6; i++) {
          const seen = m[theme + '|' + i + '|' + j].seen.map(u => src[u]).filter(x => x && x.floor);
          const t = seen[seen.length - 1];
          if (!t) { bad.push(i + ',' + j + ':none'); continue; }
          sizes.add(t.size);
          grid[i + ',' + j] = t.v;
          const fl = { metro: 'rdzen', bazar: 'plac', fabryka: 'port', zatoka: 'galeria', ogrody: 'park', chmura: 'dachy' }[theme] || theme;
          const n = fl === 'rdzen' ? 4 : 6;
          if (t.floor !== fl) bad.push(i + ',' + j + ':' + t.floor);
          else if (t.v !== (i + 2 * j + k) % n) bad.push(i + ',' + j + ':v' + t.v);
        }
        let sideEq = 0;
        for (let j = 1; j <= 6; j++) for (let i = 1; i <= 6; i++) { if (grid[(i + 1) + ',' + j] === grid[i + ',' + j]) sideEq++; if (grid[i + ',' + (j + 1)] === grid[i + ',' + j]) sideEq++; }
        res[theme] = { bad, sideEq, sizes: [...sizes], floor: { metro: 'rdzen', bazar: 'plac', fabryka: 'port', zatoka: 'galeria', ogrody: 'park', chmura: 'dachy' }[theme] || theme };
      }
      return res;
    }, { gfx, THEMES, CHUNKS });
    await g.browser.close();
    const want = gfx > 0 ? 768 : 512;
    const ok = THEMES.every(t => r[t].bad.length === 0 && r[t].sideEq === 0 && r[t].sizes.length === 1 && r[t].sizes[0] === want);
    results.push(report(`RC-FLOOR gfx ${gfx}: all 36 blocks of each of the 12 Campaign boards draw their floor's texture (${want} px), mapped, no equal side neighbours`, ok, JSON.stringify(Object.fromEntries(THEMES.map(t => [t, { floor: r[t].floor, bad: r[t].bad.slice(0, 4), sideEq: r[t].sideEq, sizes: r[t].sizes }])))));
    facts['map' + gfx] = r;
  }
  // undecodable textures: the vector lots, byte for byte the base's (candidate with ?road=base: the base road)
  const cb = await chunks(cur, { gfx: 2, contrast: true, themes: THEMES }, { query: '?road=base', initScript: BREAK });
  const bb = await chunks(base, { gfx: 2, contrast: true, themes: THEMES }, { initScript: BREAK });
  const d = Object.keys(bb).filter(k => bb[k].hash !== cb[k].hash);
  results.push(report('RC-FLOOR undecodable textures -> every Campaign chunk of the 12 districts == the base (vector fallback)', d.length === 0 && Object.keys(bb).length === 12 * 36, `chunks ${Object.keys(bb).length}, differ ${d.length}: ${d.slice(0, 6).join(' ')}`));

  // a real mission at gfx 0 (the 512 set: the welcome scene decodes only 768): vector first, repainted once the set decodes
  const g = await session(cur, 'pc', { initScript: HELPERS });
  const rp = await g.page.evaluate(async (STAGE) => {
    const src = await window.__rc.tables(), sleep = (ms) => new Promise(r => setTimeout(r, ms));
    const gm = window.game;
    window.__rcSeen = {}; window.__rcCur = 'first';
    const info = (0, eval)(STAGE)({ id: 'M68', gfx: 0 });
    window.__rcCur = null;
    const first = (window.__rcSeen.first || []).map(u => src[u]).filter(x => x && x.floor);
    const keys = [...gm.cityFloor.cache.keys()].filter(k => k.startsWith(info.theme + '|')), refs = keys.map(k => gm.cityFloor.cache.get(k));
    await sleep(2000);
    const dropped = keys.filter((k, n) => gm.cityFloor.cache.get(k) !== refs[n]).length;
    window.__rcSeen = {}; window.__rcCur = 'after';
    for (let k = 0; k < 6; k++) gm.renderCampaign(1);
    window.__rcCur = null;
    const after = (window.__rcSeen.after || []).map(u => src[u]).filter(x => x && x.floor);
    return { theme: info.theme, firstTextures: first.length, chunks: keys.length, dropped, afterTextures: after.length, afterFloors: [...new Set(after.map(x => x.floor + '/' + x.size))] };
  }, STAGE_MISSION);
  await g.browser.close();
  results.push(report('RC-FLOOR a real mission (M68 Tunele Metra -> Rdzeń floor, gfx 0, fresh page): vector fallback first, chunks dropped and repainted with the texture after the decode',
    rp.firstTextures === 0 && rp.chunks > 0 && rp.dropped === rp.chunks && rp.afterTextures > 0 && rp.afterFloors.join() === 'rdzen/512', JSON.stringify(rp)));
  facts.repaint = rp;
  return facts;
}

/* -------------------------------- RC-OBJ -------------------------------- */
const SPECS = [
  ['fragment', 'fragment'], ['kapsula', 'capsule'], ['samochod', 'vehicle'],
  ['lawka', 'prop', 'lawka'], ['kiosk', 'prop', 'kiosk'], ['skrzynia', 'prop', 'skrzynia'], ['latarnia', 'prop', 'latarnia'], ['drzewo', 'prop', 'drzewo'],
  ['znacznik', 'marker'], ['wezel', 'node'], ['pylon', 'pylon'],
  ['pawilon', 'structure', 'pawilon'], ['billboard', 'structure', 'billboard'], ['magazyn', 'structure', 'magazyn'],
  ['autobus', 'heavy', 'autobus'], ['tramwaj', 'heavy', 'tramwaj'], ['ciezarowka', 'heavy', 'ciezarowka'],
  ['wiezowiec', 'tower', 'wiezowiec'], ['maszt', 'tower', 'maszt'], ['kopula', 'tower', 'kopula']
];
const VECTOR_SPECS = [
  ['boss lm_stacja', 'landmark', null, { landmarkId: 'stacja' }], ['boss lm_kino', 'landmark', null, { landmarkId: 'kino' }],
  // the 21st kind, `landmark`, is in Campaign only a landmark entity (the mission's landmark / boss: vector by decision); as a structure glyph
  // it would sit at the structure radius 54, not its bitmap's 52 (OBJECT_RASTER.get() -> vector) -- no mission uses it
  ['landmark (structure glyph)', 'structure', 'landmark'], ['landmark entity', 'landmark', null, { landmarkId: 'nieznany' }],
  ['konwoj', 'heavy', 'konwoj'], ['mostek', 'node', 'mostek'], ['zasilacz', 'node', 'zasilacz'], ['lustro', 'pylon', 'lustro'],
  ['emiter', 'prop', 'emiter'], ['witryna', 'prop', 'witryna'], ['bajt', 'runner']
];

const DRAW_ENTITIES = `(async ({ specs, edible, dense }) => {
  const gm = window.game, rc = window.__rc, sleep = (ms) => new Promise(r => setTimeout(r, ms));
  performance.now = () => ${FROZEN_T};
  gm.applyGfx(2);
  if (dense) { gm.startRound({ seed: 1 }); if (gm.rafId) cancelAnimationFrame(gm.rafId); gm.running = false; gm.zoom = 2; gm.render(1); }   // density >= 2.1 (DPR 3): OBJECT_RASTER.fit() -> the 3 px set
  const src = await rc.tables();
  const S = 3, out = {};
  const draw = (sp) => {
    const [name, type, glyph, extra] = sp;
    const e = new CampaignEntity(type, 0, 0, Object.assign(glyph ? { glyph } : {}, extra || {}));
    const half = Math.ceil(e.radius * 2.2 + 16), cv = document.createElement('canvas');
    cv.width = cv.height = half * 2 * S;
    const c = cv.getContext('2d');
    c.setTransform(S, 0, 0, S, half * S, half * S);
    window.__rcSeen = {}; window.__rcCur = name;
    e.draw(c, false, edible);
    window.__rcCur = null;
    const d = c.getImageData(0, 0, cv.width, cv.height).data, W = cv.width;
    let n = 0, x0 = 1e9, x1 = -1, y0 = 1e9, y1 = -1;
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) if (d[(y * W + x) * 4 + 3] > 140) { n++; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
    const E = Math.max(x1 - x0 + 1, y1 - y0 + 1) / 2 / S, A = Math.sqrt(n / Math.PI) / S;
    const seen = (window.__rcSeen[name] || []).map(u => src[u]).filter(Boolean);
    return { radius: e.radius, raster: e.usesRaster === undefined ? null : e.usesRaster, P: +Math.sqrt(E * A).toFixed(2), hash: rc.hash(d), bmp: seen.map(x => x.kind + ':' + x.copy), q: seen.length ? seen[0].q : 0 };
  };
  for (const sp of specs) draw(sp);   // the first request decodes
  await sleep(2200);
  for (const sp of specs) out[sp[0]] = draw(sp);
  return out;
})`;

async function entities(url, specs, edible, dense = false) {
  const g = await session(url, dense ? 'dense' : 'pc', { initScript: HELPERS });
  const r = await g.page.evaluate(`${DRAW_ENTITIES}(${JSON.stringify({ specs, edible, dense })})`);
  await g.browser.close();
  return r;
}

async function objects(cur, base, results) {
  const facts = {};
  for (const dense of [false, true]) for (const edible of [false, true]) {
    const c = await entities(cur, SPECS, edible, dense), b = await entities(base, SPECS, edible, dense);
    const rows = SPECS.map(([k]) => ({ k, ratio: +(c[k].P / b[k].P).toFixed(3), r: c[k].radius === b[k].radius, bmp: c[k].bmp.join('|'), q: c[k].q }));
    const want = edible ? 'eat' : 'big', q = dense ? 3 : 2, tag = `${edible ? 'edible' : 'locked'}, ${q} px set`;
    const okBmp = rows.every(x => x.bmp === `${x.k}:${want}` && x.q === q);
    const okSize = rows.every(x => x.ratio >= 0.96 && x.ratio <= 1.04 && x.r);
    results.push(report(`RC-OBJ ${tag}: the 20 kinds draw their bitmap's outlined copy (${want}) in Campaign`, okBmp, JSON.stringify(rows.filter(x => x.bmp !== `${x.k}:${want}` || x.q !== q))));
    results.push(report(`RC-OBJ ${tag}: perceived size within +-4 % of the base's vector look, radius unchanged`, okSize, JSON.stringify(rows.map(x => x.k + ' ' + x.ratio + (x.r ? '' : ' R!')).join(', '))));
    if (!dense) facts[edible ? 'edible' : 'locked'] = rows; else facts[edible ? 'edible3' : 'locked3'] = rows;
  }
  if (process.argv.includes('--derive')) {
    // the fit that makes each copy's P equal the base's: the table in game.js now / the measured ratio
    const src = fs.readFileSync(new URL('../game.js', import.meta.url), 'utf8'), m = /const CAMPAIGN_RASTER_FIT = (\{[\s\S]*?\});/.exec(src);
    const now = m ? Function('return ' + m[1])() : {};
    const fit = {};
    for (const [n, x] of facts.edible.entries()) {
      const k = x.k, y = facts.locked[n], f = now[k] || [1, 1];
      fit[k] = [+(f[0] / x.ratio).toFixed(2), +(f[1] / y.ratio).toFixed(2)];
    }
    console.log('CAMPAIGN_RASTER_FIT = ' + JSON.stringify(fit).replace(/"/g, '').replace(/],/g, '], '));
  }
  const cv = await entities(cur, VECTOR_SPECS, true), bv = await entities(base, VECTOR_SPECS, true);
  const vrows = VECTOR_SPECS.map(([k]) => ({ k, same: cv[k].hash === bv[k].hash, bmp: cv[k].bmp.length, r: cv[k].radius === bv[k].radius }));
  results.push(report('RC-OBJ bosses, the convoy, Mostek, Zasilacz, Lustro, mission glyphs and the golden byte stay vector: no bitmap, pixel-identical to the base', vrows.every(x => x.same && !x.bmp && x.r), JSON.stringify(vrows)));
  facts.vector = vrows;
  return facts;
}

/* -------------------------------- RC-CONTRAST -------------------------------- */
async function contrast(cur, results) {
  const res = {};
  for (const [name, query] of [['on', ''], ['off', '?objContrast=off']]) {
    const g = await session(cur, 'pc', { query, initScript: HELPERS });
    res[name] = await g.page.evaluate(async (STAGE) => {
      const src = await window.__rc.tables(), sleep = (ms) => new Promise(r => setTimeout(r, ms)), gm = window.game;
      (0, eval)(STAGE)({ id: 'M48', gfx: 2 });
      for (let k = 0; k < 4; k++) gm.renderCampaign(1);
      await sleep(2200);
      window.__rcSeen = {}; window.__rcCur = 'f';
      for (let k = 0; k < 4; k++) gm.renderCampaign(1);
      window.__rcCur = null;
      const seen = (window.__rcSeen.f || []).map(u => src[u]).filter(Boolean);
      const keep = gm.campaignEntities; gm.campaignEntities = [];
      gm.renderCampaign(1);
      const ctx = gm.ctx, cv = ctx.canvas, d = ctx.getImageData(0, 0, cv.width, cv.height).data;
      gm.campaignEntities = keep;
      // lot pixels only: inside a lot (world), the frame's own view
      const z = gm.zoom * gm.dpr, P = 375, R = 64;
      let lum = 0, chroma = 0, n = 0;
      for (let y = 0; y < cv.height; y += 3) for (let x = 0; x < cv.width; x += 3) {
        const wx = gm.camera.x + (x - cv.width / 2) / z, wy = gm.camera.y + (y - cv.height / 2) / z;
        const lx = wx - Math.floor(wx / P) * P, ly = wy - Math.floor(wy / P) * P;
        if (lx < R / 2 + 30 || lx > P - R / 2 - 30 || ly < R / 2 + 30 || ly > P - R / 2 - 30) continue;
        const p = (y * cv.width + x) * 4;
        lum += 0.2126 * d[p] + 0.7152 * d[p + 1] + 0.0722 * d[p + 2]; chroma += Math.max(d[p], d[p + 1], d[p + 2]) - Math.min(d[p], d[p + 1], d[p + 2]); n++;
      }
      return { textures: seen.filter(x => x.floor).length, copies: seen.filter(x => x.copy === 'eat' || x.copy === 'big').length, bitmaps: seen.filter(x => x.copy === 'bitmap').length, lotLuma: +(lum / n).toFixed(1), lotChroma: +(chroma / n).toFixed(1) };
    }, STAGE_MISSION);
    await g.browser.close();
  }
  results.push(report('RC-CONTRAST Campaign (M48): the painted lots are toned (luma and chroma below ?objContrast=off) and the objects draw outlined copies',
    res.on.textures > 0 && res.on.copies > 0 && res.on.bitmaps === 0 && res.on.lotLuma < res.off.lotLuma && res.on.lotChroma < res.off.lotChroma, JSON.stringify(res.on)));
  results.push(report('RC-CONTRAST ?objContrast=off in Campaign: textures and plain bitmaps stay, no outlined copies, no toning',
    res.off.textures > 0 && res.off.bitmaps > 0 && res.off.copies === 0, JSON.stringify(res.off)));
  return res;
}

/* -------------------------------- RC-DAILY -------------------------------- */
async function daily(cur, results) {
  const g = await session(cur, 'pc', { initScript: HELPERS });
  const r = {};
  for (const d of [false, true]) {
    await g.page.evaluate(`${STAGE_ARENA}(${JSON.stringify({ gfx: 2, daily: d, zoom: 1, cx: 750, cy: 1875 + 150 })})`);
    await settle(g.page, false);
    r[d ? 'daily' : 'arena'] = { hash: await g.page.evaluate(`${FRAME_HASH}()`), isDaily: await g.page.evaluate(() => !!window.game.isDailyRun) };
  }
  const objs = await g.page.evaluate(async (STAGE) => {
    const src = await window.__rc.tables(), gm = window.game, sleep = (ms) => new Promise(r => setTimeout(r, ms));
    (0, eval)(STAGE)({ gfx: 2, daily: true, cx: 1500, cy: 1500, objects: true });
    for (let k = 0; k < 4; k++) gm.render(1);
    await sleep(2200);
    window.__rcSeen = {}; window.__rcCur = 'd';
    for (let k = 0; k < 3; k++) gm.render(1);
    window.__rcCur = null;
    const seen = (window.__rcSeen.d || []).map(u => src[u]).filter(Boolean);
    return { isDaily: !!gm.isDailyRun, objectCopies: seen.filter(x => x.kind).length, textures: seen.filter(x => x.floor).length };
  }, STAGE_ARENA);
  await g.browser.close();
  results.push(report('RC-DAILY Wyzwanie dnia: the floor at the owner\'s spot is byte-identical to an Arena round\'s (no objects); its objects draw bitmaps',
    r.daily.isDaily && !r.arena.isDaily && r.daily.hash === r.arena.hash && objs.objectCopies > 0, JSON.stringify({ ...r, objs })));
  return { ...r, objs };
}

/* -------------------------------- RC-STILL -------------------------------- */
async function still(cur, results) {
  const res = {};
  for (const gfx of [2, 0]) {
    const g = await session(cur, 'pc', { initScript: HELPERS });
    await g.page.evaluate(`${STAGE_ARENA}(${JSON.stringify({ gfx, cx: 750, cy: 2025, objects: true })})`);
    await settle(g.page, false);
    res['arena' + gfx] = await g.page.evaluate(() => { const g = window.game; for (let k = 0; k < 40; k++) g.render(1); const r0 = g.cityFloor.renders; for (let k = 0; k < 60; k++) g.render(1); return g.cityFloor.renders - r0; });
    await g.page.evaluate(`${STAGE_MISSION}(${JSON.stringify({ id: 'M48', gfx })})`);
    await settle(g.page, true);
    res['campaign' + gfx] = await g.page.evaluate(() => { const g = window.game; for (let k = 0; k < 40; k++) g.renderCampaign(1); const r0 = g.cityFloor.renders; for (let k = 0; k < 60; k++) g.renderCampaign(1); return g.cityFloor.renders - r0; });
    await g.browser.close();
  }
  results.push(report('RC-STILL 0 chunk repaints over 60 still frames (Arena + Campaign M48, gfx 2 and gfx 0)', Object.values(res).every(v => v === 0), JSON.stringify(res)));
  return res;
}

/* -------------------------------- RC-SHOTS -------------------------------- */
const MISSIONS = [['M02', 'plac'], ['M32', 'park'], ['M38', 'port'], ['M45', 'galeria'], ['M52', 'dachy'], ['M22', 'rdzen'], ['M68', 'metro-rdzen'], ['M150', 'fabryka-port']];
async function shots(cur, base, results) {
  const files = [];
  let errors = 0;
  for (const [who, url] of [['kandydat', cur], ['base', base]]) {
    const dir = path.join(SHOTS, who);
    fs.mkdirSync(dir, { recursive: true });
    for (const frame of Object.keys(FRAMES)) {
      const g = await session(url, frame, { initScript: HELPERS });
      const shot = async (name) => { const f = path.join(dir, `${name}-${frame}.png`); await g.page.screenshot({ path: f }); files.push(f); };
      {
        // round 2: the first-run welcome screen (the menu over SCREEN_FLOOR, the city in view: the even road there too) on a fresh page
        // with no save, after the lot textures decode
        const f = FRAMES[frame], w = await openGame(url, { viewport: { width: f.w, height: f.h }, mobile: f.mobile, deviceScaleFactor: f.dsf, initScript: QA_RANDOM });
        await w.page.waitForFunction(READY); await w.page.waitForTimeout(3000);
        const file = path.join(dir, `00-menu-powitalne-${frame}.png`); await w.page.screenshot({ path: file }); files.push(file);
        errors += w.errors.length; await w.browser.close();
      }
      for (const [name, args] of [['01-skrzyzowanie-gfx2', { gfx: 2, zoom: 2.4 }], ['02-skrzyzowanie-gfx0', { gfx: 0, zoom: 2.4 }]]) {
        await g.page.evaluate(`${STAGE_ARENA}(${JSON.stringify({ ...args, cx: 750, cy: 1875 + 90 })})`);
        await settle(g.page, false); await shot(name);
      }
      await g.page.evaluate(`${STAGE_ARENA}(${JSON.stringify({ gfx: 0, cx: 750, cy: 1875, objects: true })})`);
      await settle(g.page, false); await shot('03-arena-gfx0');
      await g.page.evaluate(`${STAGE_ARENA}(${JSON.stringify({ gfx: 2, cx: 750, cy: 1875, objects: true })})`);
      await settle(g.page, false); await shot('04-arena-gfx2');
      await g.page.evaluate(`${STAGE_ARENA}(${JSON.stringify({ gfx: 2, daily: true, cx: 750, cy: 1875, objects: true })})`);
      await settle(g.page, false); await shot('05-wyzwanie-dnia');
      let k = 6;
      for (const [id, label] of MISSIONS) {
        await g.page.evaluate(`${STAGE_MISSION}(${JSON.stringify({ id, gfx: 2 })})`);
        await settle(g.page, true); await shot(`${String(k++).padStart(2, '0')}-misja-${id}-${label}`);
      }
      await g.page.evaluate(`${STAGE_MISSION}(${JSON.stringify({ id: 'M12', gfx: 2, boss: true })})`);
      await settle(g.page, true); await shot(`${String(k++).padStart(2, '0')}-boss-M12-port`);
      errors += g.errors.length;
      if (g.errors.length) console.log('  errors', who, frame, g.errors.slice(0, 3));
      await g.browser.close();
    }
  }
  results.push(report('RC-SHOTS frames base / candidate written, no JS errors', files.length === 2 * 2 * 15 && errors === 0, `${files.length} files in ${SHOTS}, errors ${errors}`));
  return files;
}

/* -------------------------------- RC-PERF -------------------------------- */
async function perf(cur, base, results) {
  const res = { cand: [], base: [] };
  for (let r = 0; r < REPS; r++) {
    for (const [who, url] of [['base', base], ['cand', cur]]) {
      const g = await session(url, 'pc', { initScript: HELPERS });
      await g.page.evaluate(`${STAGE_MISSION}(${JSON.stringify({ id: 'M48', gfx: 2 })})`);
      await settle(g.page, true);
      const ms = await g.page.evaluate(() => {
        const gm = window.game, ctx = gm.ctx, real = performance.constructor.prototype.now.bind(performance);
        for (let k = 0; k < 30; k++) gm.renderCampaign(1);
        const t = [];
        for (let k = 0; k < 120; k++) { const s = real(); gm.renderCampaign(1 + k / 60); ctx.getImageData(0, 0, 1, 1); t.push(real() - s); }
        t.sort((a, b) => a - b);
        return { median: +t[60].toFixed(2), p95: +t[114].toFixed(2) };
      });
      res[who].push(ms);
      await g.browser.close();
    }
  }
  const med = (a, k) => +(a.map(x => x[k]).sort((x, y) => x - y)[a.length >> 1]).toFixed(2);
  const sum = { base: { median: med(res.base, 'median'), p95: med(res.base, 'p95') }, cand: { median: med(res.cand, 'median'), p95: med(res.cand, 'p95') }, runs: res };
  results.push(report('RC-PERF (informative) Campaign M48 render ms per frame, desktop gfx 2, base vs candidate', true, JSON.stringify(sum)));
  return sum;
}

export async function runRoadCamp(cur, base) {
  const results = [], facts = {};
  if (ONLY.includes('road')) facts.road = await road(cur, base, results);
  if (ONLY.includes('floor')) facts.floor = await floor(cur, base, results);
  if (ONLY.includes('objects')) facts.objects = await objects(cur, base, results);
  if (ONLY.includes('contrast')) facts.contrast = await contrast(cur, results);
  if (ONLY.includes('daily')) facts.daily = await daily(cur, results);
  if (ONLY.includes('still')) facts.still = await still(cur, results);
  if (ONLY.includes('shots')) facts.shots = await shots(cur, base, results);
  if (ONLY.includes('perf')) facts.perf = await perf(cur, base, results);
  fs.mkdirSync(DIR, { recursive: true });
  fs.writeFileSync(path.join(DIR, 'roadcamp1.json'), JSON.stringify({ results, facts }, null, 1));
  return results;
}

if (isMain(import.meta.url)) {
  const arg = process.argv.find(a => a.startsWith('--base='));
  if (!arg) { console.log('NOT RUN: --base=DIR (a worktree of the base commit) is required'); process.exit(1); }
  const base = await serve({ root: path.resolve(arg.slice(7)) });
  const cur = await serve();
  const res = await runRoadCamp(cur.url, base.url);
  cur.server.close(); base.server.close();
  const failed = res.filter(r => !r.ok);
  console.log(`\n${res.length - failed.length}/${res.length} GG-ROAD-CAMPAIGN-RASTER-01 checks passed`);
  process.exit(failed.length ? 1 : 0);
}
