// GG-FX-RASTER-01: the Smuga trails, the Efekt particles and the Finisz decorations painted from the WebP bitmaps of fx-raster.js
// (tools/build-fx-raster.mjs). Compares THIS checkout with a base checkout (--base=DIR, a git worktree of origin/main) where named.
//  - FX-1 the module: imported statically ('./fx-raster.js'), <= 300 KB, 22 WebP bitmaps that decode at their meta size, nothing at a
//         picture's border, the header says where they come from and points at no local path
//  - FX-2 colors: the strong pixels of each picture have the palette's hue; the old neons of CLAUDE.md never dominate; Klasyczny is gray
//  - FX-3 fallback: with the bitmaps failing every trail, particle, decoration and Warsztat icon is identical to the base's (--base);
//         one failing picture keeps its whole item on Canvas and leaves the others painted
//  - FX-4 trails: never wider than 0.8 r, nothing left when the vortex stands still, no seam along a straight trail, no gap or hard step
//         on sharp turns, reduced motion holds still, gfx 0 draws fewer stamps, the trail's length never jumps when a point dies
//  - FX-5 particles: the same numbers, speeds, lives and random draws as the base (--base, seeded rounds with every look worn);
//         Klasyczny takes the eaten object's color; Pryzmat's one picture has all four colors
//  - FX-6 caches: stamps and strips inside their limits with hundreds of colors; a second frame makes no new canvas; no filter,
//         shadowBlur or getImageData in the raster code; decoding on demand
//  - FX-7 finale: every mark inside the banner's room, nothing on the headline's letters, side marks only when there is room
//  - FX-10 the vortex' color: every vortex x every trail, particle and finale, painted and on Canvas; the Pryzmat items, Klasyczny and
//         the rivals unchanged; Wir Pryzmat's four colors stay put; nothing is repainted twice, limits; the round's bite and banner;
//         Warsztat icons follow the vortex on show (not owned too) and go back, nothing saved
//  - FX-9 cost: a whole frame of a round with each look worn, its bitmaps decoded, against the same frame on Canvas, rasterized on the GPU
//         (full Chromium, as perf1 --gpu); the software rasterizer's numbers are printed too (no gate); the load time (--base)
//  - FX-11 Warsztat on phones (upright and on the side) and 836x470, PL and EN: no Smuga / Efekt / Finisz description is cut, full and
//         pinned card, worn and only looked at
//  - FX-12 big: a driven trail is seen >= 1.3 r behind the rim above r 60 (gfx 2 and 0), its points stay on the floor, it fades
//         after a stop, no jumps while growing; Żar / Zawirowanie / Zorza brighter than 238abcd; at most about half of a light floor hidden
//  - FX-14 worst: the caches in a real round with the most colors and pictures at once -- no canvas per frame once warm
//  - FX-13 bite: your bite in a real round after ZALOZ (Arena, mission, test mode): size, contrast, time on screen, outside the rim
//  - FX-8 Warsztat: painted icons on both tabs, the Finisz Klasyczny one unchanged, no outside request, no errors
// Usage: node qa/fxraster1.mjs [--base=DIR] [--only=module,color,fallback,trail,same,cache,finish,icons,vortex,big,worst,bite,text,cost]
import fs from 'node:fs';
import path from 'node:path';
import { chromium, serve, openGame, veteranSave, report, ROOT, OUT, isMain, frozenDateScript, QA_RANDOM } from './lib.mjs';
import { devCodeToken } from './dev-code.mjs';
import { NO_BITMAPS } from './city2.mjs';

const arg = (n, d) => { const a = process.argv.find((x) => x.startsWith('--' + n + '=')); return a ? a.slice(n.length + 3) : d; };
const ONLY = arg('only', '').split(',').filter(Boolean), want = (k) => !ONLY.length || ONLY.includes(k);
const DIR = path.join(OUT, 'fxraster1');
const NAMES = ['trailEmber', 'trailVortex', 'trailPrism', 'trailGlow', 'classic', 'pixel', 'petal', 'rift', 'prism', 'pulse', 'spark0', 'spark1', 'spark2', 'peak', 'storm', 'crystalCyan', 'crystalGold', 'wave', 'bar0', 'bar1', 'bar2', 'bar3'];
const CYAN = '#50F0FA', PINK = '#FF54AD', GOLD = '#EFCB63', VIOLET = '#9875FF', GREEN = '#46D99A', MINT = '#7CFFCB';
const HUES = { trailEmber: [PINK], trailVortex: [VIOLET], trailPrism: [CYAN, PINK, GOLD], trailGlow: [MINT], pixel: [GOLD], petal: [PINK], rift: [VIOLET], prism: [CYAN, PINK, GOLD, VIOLET], pulse: [GREEN], spark0: [CYAN], spark1: [CYAN], spark2: [CYAN], peak: [GOLD], storm: [GREEN], crystalCyan: [CYAN], crystalGold: [GOLD], wave: [CYAN], bar0: [CYAN], bar1: [PINK], bar2: [GOLD], bar3: [VIOLET] };
const LOOKS = [['spark', 'classic', 'fala'], ['ember', 'pixel_burst', 'zloty_szczyt'], ['vortex', 'neon_rose', 'zielona_burza'], ['impuls', 'violet_rift', 'pryzmat'], ['pryzmat', 'pryzmat', 'classic'], ['starter_glow', 'classic', 'fala']];

/** A served copy of a checkout whose game.js also exports the effect internals (as __fx). */
function copyRoot(root, name) {
  const dir = path.join(DIR, name), src = fs.readFileSync(path.join(root, 'game.js'), 'utf8');
  fs.mkdirSync(dir, { recursive: true });
  for (const f of ['index.html', 'style.css', ...[...src.matchAll(/^import .* from '\.\/([\w-]+\.js)';/gm)].map(m => m[1])]) fs.copyFileSync(path.join(root, f), path.join(dir, f));
  const raster = /^const FX_RASTER = /m.test(src);
  fs.writeFileSync(path.join(dir, 'game.js'), src + `\nconst __fx = { Hole, Particle, drawAuraTrail, trailTiming: typeof trailTiming === 'function' ? trailTiming : (r) => ({ life: AURA_TRAIL.life(r) }), drawEffectShape, drawFinishDeco, AURAS, EAT_EFFECTS, OVERDRIVE_SKINS, AURA_TRAIL, PRISM_COLORS, ${raster ? 'FX_RASTER, FX_RASTER_META, FX_RASTER_DATA, FX_STAMPS_MAX, FX_BANDS_MAX, FX_TRAIL_PICS, fxTrailLength, skinFxColor, fxItemColor, fxOne, SKINS, FX_TINTS_MAX, FX_OWN, FX_HORIZON, FX_WHITE,' : ''} };\nexport { __fx };\n`);
  return dir;
}

/** Page helpers: window.fx = the internals, fxReady() decodes every picture, fxPts() = a driven trail's points. */
const HELPERS = async () => {
  window.fx = (await import(document.querySelector('script[type="module"][src]').src)).__fx;
  window.fxReady = async () => {
    const R = fx.FX_RASTER; if (!R) return null;
    await Promise.all(Object.keys(fx.FX_RASTER_DATA).map(n => R.load(n).done));
    return Object.fromEntries(Object.entries(R.pics).map(([n, p]) => [n, p.status]));
  };
  window.fxStop = () => { const g = window.game; if (g.rafId) cancelAnimationFrame(g.rafId); g.running = false; cancelAnimationFrame(g.screenAnimRaf); g.screenAnimRaf = -1; };
  window.fxCanvas = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c.getContext('2d', { willReadFrequently: true }); };
  // the points (oldest first) of a path s -> [x, y], driven at `speed` r a second
  window.fxPts = (path, R, len = 4.2, speed = 3.4) => {
    const life = fx.AURA_TRAIL.life(R), end = R * len, pts = [];
    for (let k = 13; k >= 1; k--) { const d = k * R * 0.3, a = d / (R * speed) / life; if (a < 1 && d <= end) { const q = path(end - d); pts.push({ x: q[0], y: q[1], a, id: 13 - k }); } }
    const q = path(end); pts.push({ x: q[0], y: q[1], a: 0 });
    return pts;
  };
};
async function open(dir, opts = {}) {
  const s = await serve({ root: dir });
  const g = await openGame(s.url, { viewport: { width: 390, height: 844 }, mobile: true, ...opts });
  await g.page.evaluate(HELPERS);
  g.close = async () => { await g.browser.close(); s.server.close(); };
  return g;
}

async function moduleChecks(dir) {
  const out = [], file = path.join(ROOT, 'fx-raster.js'), src = fs.readFileSync(file, 'utf8'), game = fs.readFileSync(path.join(ROOT, 'game.js'), 'utf8'), kb = fs.statSync(file).size / 1024;
  out.push(report('FX-1 game.js imports the effect bitmaps statically from ./fx-raster.js; the module is <= 300 KB', /^import \{ FX_RASTER_META, FX_RASTER_DATA \} from '\.\/fx-raster\.js';\r?$/m.test(game) && kb <= 300, kb.toFixed(0) + ' KB'));
  const g = await open(dir);
  const r = await g.page.evaluate(async () => {
    const res = {};
    for (const [n, u] of Object.entries(fx.FX_RASTER_DATA)) {
      const im = new Image(); im.src = u; await im.decode();
      const w = im.naturalWidth, h = im.naturalHeight, c = fxCanvas(w, h); c.drawImage(im, 0, 0);
      const d = c.getImageData(0, 0, w, h).data; let edge = 0;
      for (let x = 0; x < w; x++) for (const y of [0, h - 1]) edge = Math.max(edge, d[(y * w + x) * 4 + 3]);
      if (!n.startsWith('bar')) for (let y = 0; y < h; y++) for (const x of [0, w - 1]) edge = Math.max(edge, d[(y * w + x) * 4 + 3]);   // the bar's segments stand side by side
      const m = fx.FX_RASTER_META[n]; res[n] = { ok: w === m.w && h === m.h && u.startsWith('data:image/webp;base64,'), edge };
    }
    return res;
  });
  out.push(report('FX-1 22 bitmaps, each a WebP that decodes at its meta size', Object.keys(r).sort().join() === [...NAMES].sort().join() && Object.values(r).every(v => v.ok), Object.keys(r).length + ' bitmaps'));
  out.push(report('FX-1 every picture fades to nothing at its border (alpha <= 24 of 255), so no cut edge shows', Object.values(r).every(v => v.edge <= 24), JSON.stringify(Object.fromEntries(Object.entries(r).map(([k, v]) => [k, v.edge])))));
  const tool = fs.readFileSync(path.join(ROOT, 'tools', 'build-fx-raster.mjs'), 'utf8');
  out.push(report('FX-1 the module and the build tool say where the pictures come from and point at no local path', [src.slice(0, 900), tool.slice(0, 1200)].every(t => /generated in ChatGPT \(2026-12-03\) from the\s+(\/\/ )?owner's prompt/.test(t)) && ![src.slice(0, 2000), tool].some(t => /koordynacja|[A-Z]:[\\/]/.test(t))));
  out.push(report('FX-1 no runtime errors, no outside request', !g.errors.length && !g.external.length, g.errors.concat(g.external).slice(0, 2).join(' | ')));
  await g.close();
  return out;
}

async function colorChecks(dir) {
  const out = [], g = await open(dir);
  const r = await g.page.evaluate(async (HUES) => {
    await fxReady();
    const hue = (r, g, b) => { const M = Math.max(r, g, b), m = Math.min(r, g, b), d = M - m; if (!d) return [0, 0]; const h = M === r ? ((g - b) / d + 6) % 6 : M === g ? (b - r) / d + 2 : (r - g) / d + 4; return [h * 60, d / M]; };
    const hex = (h) => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)), gap = (a, b) => Math.abs((a - b + 540) % 360 - 180);
    const OLD = ['#00f3ff', '#ff007f', '#39ff14', '#ffd700', '#b026ff'].map(hex), res = {};
    for (const [n, P] of Object.entries(fx.FX_RASTER.pics)) {
      const im = P.img, c = fxCanvas(im.naturalWidth, im.naturalHeight); c.drawImage(im, 0, 0);
      const d = c.getImageData(0, 0, im.naturalWidth, im.naturalHeight).data, per = (HUES[n] || []).map(() => 0);
      let all = 0, on = 0, old = 0, gray = 0, solid = 0;
      for (let i = 0; i < d.length; i += 4) {
        if (d[i + 3] < 110) continue;
        solid++;
        if (OLD.some(o => Math.hypot(d[i] - o[0], d[i + 1] - o[1], d[i + 2] - o[2]) < 26)) old++;
        if (Math.max(d[i], d[i + 1], d[i + 2]) - Math.min(d[i], d[i + 1], d[i + 2]) < 14) gray++;
        const [h, s] = hue(d[i], d[i + 1], d[i + 2]);
        if (s < 0.35) continue;
        all++;
        const gs = (HUES[n] || []).map(x => gap(h, hue(...hex(x))[0])), k = gs.indexOf(Math.min(...gs));
        if (gs[k] <= 18) { on++; per[k]++; }
      }
      res[n] = { on: +(on / Math.max(1, all)).toFixed(2), old: +(old / Math.max(1, solid)).toFixed(3), gray: +(gray / Math.max(1, solid)).toFixed(2), per: per.map(v => +(v / Math.max(1, all)).toFixed(2)) };
    }
    return res;
  }, HUES);
  out.push(report('FX-2 at least 85 % of the colored pixels of every picture have the palette hue(s) of its item (within 18 deg)', Object.keys(HUES).every(n => r[n].on >= 0.85), JSON.stringify(Object.fromEntries(Object.keys(HUES).map(n => [n, r[n].on])))));
  out.push(report('FX-2 the old neons (#00f3ff, #ff007f, #39ff14, #ffd700, #b026ff) take under 3 % of any picture', Object.values(r).every(v => v.old < 0.03), JSON.stringify(Object.fromEntries(Object.entries(r).map(([k, v]) => [k, v.old])))));
  out.push(report('FX-2 Klasyczny\'s picture is white and gray (so it can take any color); Pryzmat\'s particle has all four colors, the Pryzmat trail its three', r.classic.gray > 0.9 && r.prism.per.every(v => v >= 0.06) && r.trailPrism.per.every(v => v >= 0.15), JSON.stringify([r.classic.gray, r.prism.per, r.trailPrism.per])));
  await g.close();
  return out;
}

/** Every item drawn by the game's own functions on plain canvases -> { key: data URL }. */
const GRAB = async () => {
  const out = {}, R = 34;
  for (const dpr of [1, 2]) {
    const mk = () => { const c = fxCanvas(420 * dpr, 220 * dpr); c.scale(dpr, dpr); return c; };
    for (const a of fx.AURAS.filter(x => x.trail)) for (const lite of [false, true]) for (const [pn, p] of [['line', s => [s + 40, 110]], ['turn', s => [40 + Math.sin(s / 70) * 70, 40 + (1 - Math.cos(s / 70)) * 70]]]) {
      const c = mk(); fx.drawAuraTrail(c, fxPts(p, R), R, a, 2.5, lite); out[`trail|${a.id}|${lite}|${pn}|${dpr}`] = c.canvas.toDataURL();
    }
    for (const e of fx.EAT_EFFECTS) for (const kind of e.shape ? ['suck', 'shape'] : ['suck']) {
      const c = mk();
      for (let i = 0; i < 12; i++) {
        const q = Object.create(fx.Particle.prototype);
        Object.assign(q, { x: 30 + i * 30, y: 60 + (i % 3) * 30, vx: Math.cos(i) * 160, vy: Math.sin(i) * 160, color: e.shape === 'prism' ? fx.PRISM_COLORS[i % 4] : e.color || ['#50F0FA', '#EFCB63', '#8899aa'][i % 3], kind, shape: e.shape, radius: 2 + i % 4, rot: i, spin: 0, maxLife: 1, life: 0.2 + i * 0.06, target: null });
        q.draw(c);
      }
      out[`particle|${e.id}|${kind}|${dpr}`] = c.canvas.toDataURL();
    }
    for (const o of fx.OVERDRIVE_SKINS.filter(x => x.deco)) for (const room of [190, 110]) for (const t of [0.1, 0.5]) {
      const c = mk(); c.translate(200, 100); fx.drawFinishDeco(c, o.deco, o.color, 100, 34, room, t); out[`deco|${o.id}|${room}|${t}|${dpr}`] = c.canvas.toDataURL();
    }
  }
  return out;
};
const ICONS = async () => {
  const gm = window.game, res = {};
  gm.openWarsztatScreen();
  for (const [tab, grid] of [['tabEffects', 'effectGrid'], ['tabOverdrive', 'overdriveSkinGrid']]) {
    document.getElementById(tab).click();
    await new Promise(r => setTimeout(r, 700));
    for (const c of document.querySelectorAll(`#${grid} .skin-card`)) {
      const s = c.querySelector('.skin-swatch'), q = s.querySelector('svg').getBoundingClientRect();
      res[grid + '|' + c.dataset.item] = { html: s.innerHTML, images: s.querySelectorAll('image').length, box: [Math.round(q.width), Math.round(q.height)] };
    }
  }
  return res;
};

async function fallbackChecks(dir, baseDir) {
  const out = [];
  if (!baseDir) { console.log('NOT RUN  FX-3 (needs --base=DIR)'); return out; }
  const b = await open(baseDir, { initScript: NO_BITMAPS }), c = await open(dir, { initScript: NO_BITMAPS });
  const st = await c.page.evaluate(() => fxReady());
  const A = await b.page.evaluate(GRAB), B = await c.page.evaluate(GRAB), diff = Object.keys(A).filter(k => A[k] !== B[k]);
  out.push(report('FX-3 the bitmaps failing to decode: every trail (gfx 2 / 0, line / turn), particle and decoration is pixel-identical to the base, at 1x and 2x', Object.values(st).every(v => v === 'failed') && Object.keys(A).length >= 90 && Object.keys(B).length === Object.keys(A).length && !diff.length, `${Object.keys(A).length} pictures, ${diff.length} differ ${diff.slice(0, 3).join(' ')}`));
  const IA = await b.page.evaluate(ICONS), IB = await c.page.evaluate(ICONS), html = (o) => JSON.stringify(Object.entries(o).map(([k, v]) => [k, v.html]));
  out.push(report('FX-3 the bitmaps failing: the Warsztat icons of the Efekt and Finisz tabs are the base\'s drawn ones; no errors', Object.keys(IA).length >= 8 && html(IA) === html(IB) && !c.errors.length, `${Object.keys(IA).length} icons ${c.errors.slice(0, 2).join(' | ')}`));
  await b.close(); await c.close();
  // one picture fails: its whole item stays on Canvas, everything else is painted
  const tail = /crystalGold: '([^']+)'/.exec(fs.readFileSync(path.join(ROOT, 'fx-raster.js'), 'utf8'))[1].slice(-40);
  const one = await open(dir, { initScript: `(() => { const d = HTMLImageElement.prototype.decode; HTMLImageElement.prototype.decode = function () { return this.src.endsWith(${JSON.stringify(tail)}) ? Promise.reject(new Error('qa')) : d.call(this); }; })();` });
  await one.page.evaluate(() => fxReady());
  const C = await one.page.evaluate(GRAB);
  const empty = /^deco\|(zloty|zielona)[^|]*\|110\|/;   // no room beside the words: nothing is drawn, painted or not
  const mixed = Object.keys(C).filter(k => !empty.test(k) && (/^deco\|pryzmat/.test(k) ? C[k] !== A[k] : C[k] === A[k]));
  out.push(report('FX-3 one failing picture (the gold crystal) keeps the whole Finisz Pryzmat on Canvas and leaves everything else painted', !mixed.length && !one.errors.length, mixed.slice(0, 3).join(' ')));
  await one.close();
  return out;
}

async function trailChecks(dir) {
  const out = [], g = await open(dir);
  const r = await g.page.evaluate(async () => {
    await fxReady();
    const R = 40, res = {}, W = 520, H = 360;
    const draw = (aura, pts, lite, t = 1) => {
      const c = fxCanvas(W, H), d = c.drawImage; c.drawCalls = 0;
      c.drawImage = function (...a) { c.drawCalls++; return d.apply(c, a); };
      fx.drawAuraTrail(c, pts, R, aura, t, lite);
      return c;
    };
    const px = (c) => c.getImageData(0, 0, W, H).data;
    for (const aura of fx.AURAS.filter(a => a.trail)) {
      const line = fxPts(s => [60 + s, 180], R), c = draw(aura, line, false), d = px(c), o = res[aura.id] = { calls: c.drawCalls, lite: draw(aura, line, true).drawCalls };
      let wide = 0, lit = 0, over = 0;
      for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (x < 60 + R * 3.2 && d[(y * W + x) * 4 + 3] > 20) { lit++; if (d[(y * W + x) * 4 + 3] > 143) over++; }   // outside the vortex
      o.peak = +(over / Math.max(1, lit)).toFixed(3); o.lit = lit;
      for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (d[(y * W + x) * 4 + 3] > 20) wide = Math.max(wide, Math.abs(y + 0.5 - 180));
      o.wide = +(wide / R).toFixed(2);
      // standing still: no strip is left (an old spark may still glow out)
      const still = px(draw(aura, [{ x: 200, y: 180, a: 0.9 }, { x: 200.5, y: 180, a: 0 }], false));
      o.rest = aura.trail !== 'sparks' && still.some((v, i) => i % 4 === 3 && v > 0);
      if (['ribbon', 'helix', 'prism', 'glow'].includes(aura.trail)) {
        // a plain white strip through the same slices: whatever is uneven then comes from the slicing
        const P = fx.FX_RASTER.pics, name = fx.FX_TRAIL_PICS[aura.trail][0], img = P[name].img, m = fx.FX_RASTER_META[name], flat = fxCanvas(m.w, m.h);
        flat.fillStyle = '#fff'; flat.fillRect(0, 0, m.w, m.h);
        P[name].img = flat.canvas; fx.FX_RASTER.bands.clear();
        const e = px(draw(aura, line, false)); let lo = 1, hi = 0;
        for (let x = Math.ceil(60 + R * 2.2); x < 60 + R * 3.05 - 1; x++) { const k1 = e[(180 * W + x) * 4 + 3] / 255, k2 = e[(180 * W + x + 1) * 4 + 3] / 255; hi = Math.max(hi, Math.abs(k1 - k2)); lo = Math.min(lo, k1); }
        o.seam = +hi.toFixed(3); o.low = +lo.toFixed(2);
        // sharp turns: along the bent middle line the light never drops to a gap between two slices
        o.gap = {};
        for (const [pn, p] of [['corner', s => s < R * 3 ? [100, 40 + s] : [100 + s - R * 3, 40 + R * 3]], ['loop', s => [240 + Math.sin(s / (R * 0.9)) * R * 0.9, 180 - Math.cos(s / (R * 0.9)) * R * 0.9]], ['uturn', s => s < R * 3 ? [100 + s, 180] : [100 + R * 6 - s, 180.4]]]) {
          const bd = px(draw(aura, fxPts(p, R, 4.4), false)); let min = 1, step = 0, prev = null;
          for (let s = R * 2.1; s < R * 3.3; s += 1) {
            if (pn === 'uturn' && Math.abs(s - R * 3) < R * 0.7) { prev = null; continue; }   // the very tip is rounded off: the strip turns a little earlier
            const q = p(s); let a = 0;
            for (let yy = -3; yy <= 3; yy++) for (let xx = -3; xx <= 3; xx++) a = Math.max(a, bd[((Math.round(q[1]) + yy) * W + Math.round(q[0]) + xx) * 4 + 3] / 255);
            min = Math.min(min, a); if (prev != null) step = Math.max(step, Math.abs(a - prev)); prev = a;
          }
          o.gap[pn] = [+min.toFixed(2), +step.toFixed(2)];
        }
        P[name].img = img; fx.FX_RASTER.bands.clear();
      }
      o.moves = draw(aura, line, false, 1).canvas.toDataURL() !== draw(aura, line, false, 1.31).canvas.toDataURL();
    }
    // a point dying or being added never makes the trail's length jump
    const life = fx.AURA_TRAIL.life(R), buf = []; let last = null, jump = 0, x = 0;
    for (let f = 0; f < 600; f++) {
      const t = f / 60; x += R * 2.6 / 60;
      if (!buf.length || x - buf[buf.length - 1].x >= R * 0.3) { buf.push({ x, t }); if (buf.length > 14) buf.shift(); }
      while (buf.length && t - buf[0].t > life) buf.shift();
      const pts = buf.map(q => ({ x: q.x, y: 0, a: Math.min(1, (t - q.t) / life) })).concat({ x, y: 0, a: 0 });
      if (f > 150) { const L = fx.fxTrailLength(pts); if (last != null) jump = Math.max(jump, Math.abs(L - last) / R); last = L; }
    }
    return { trails: res, jump: +jump.toFixed(3) };
  });
  const A = Object.entries(r.trails), strips = A.filter(([, v]) => v.gap), pick = (f, L = A) => JSON.stringify(Object.fromEntries(L.map(([k, v]) => [k, f(v)])));
  out.push(report('FX-4 no trail is wider than 0.8 r to a side (a straight one, alpha > 20 of 255)', A.every(([, v]) => v.wide <= 0.8), pick(v => v.wide)));
  out.push(report('FX-4 a trail adds at most 56 % of its light (the Canvas trails: 0.55) -- no strip pixel more, of the sparks and chevrons only where two cross (under 4 % of their pixels); what is under it stays visible', A.every(([, v]) => v.lit > 100 && v.peak <= (v.gap ? 0 : 0.04)), pick(v => [v.peak, v.lit])));
  out.push(report('FX-4 a vortex standing still has no strip left', A.every(([, v]) => !v.rest)));
  out.push(report('FX-4 a straight strip has no seam: with a plain white strip two neighbouring columns never differ by more than 6 % (and it is lit all along)', strips.length === 4 && strips.every(([, v]) => v.seam <= 0.06 && v.low > 0.25), pick(v => [v.seam, v.low], strips)));
  out.push(report('FX-4 sharp turns (a right angle, a 0.9 r loop, a U-turn): the strip stays lit along its middle, with no gap (> 0.12) and no hard step (< 0.25 between two px)', strips.every(([, v]) => Object.values(v.gap).every(([m, s]) => m > 0.12 && s < 0.25)), pick(v => v.gap, strips)));
  out.push(report('FX-4 the trail\'s length never jumps as points come and go (< 0.08 r a frame)', r.jump < 0.08, r.jump + ' r'));
  out.push(report('FX-4 gfx 0 stamps fewer pictures than gfx 2 for every trail', A.every(([, v]) => v.lite < v.calls && v.lite > 0), pick(v => [v.calls, v.lite])));
  out.push(report('FX-4 only Zawirowanie moves by itself (as before)', A.every(([k, v]) => v.moves === (k === 'vortex')), pick(v => v.moves)));
  await g.close();
  const q = await open(dir, { initScript: () => { const mm = window.matchMedia.bind(window); window.matchMedia = (x) => (/prefers-reduced-motion/.test(x) ? { matches: true, media: x, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {} } : mm(x)); } });
  const s = await q.page.evaluate(async () => {
    await fxReady();
    const pts = fxPts(s => [40 + s, 100], 34), shot = (f) => { const c = fxCanvas(420, 200); f(c); return c.canvas.toDataURL(); };
    const v = fx.AURAS.find(a => a.id === 'vortex'), deco = (o, t) => shot(c => { c.translate(200, 100); fx.drawFinishDeco(c, o.deco, o.color, 100, 34, 190, t); });
    return { trail: shot(c => fx.drawAuraTrail(c, pts, 34, v, 1, false)) === shot(c => fx.drawAuraTrail(c, pts, 34, v, 1.3, false)), deco: fx.OVERDRIVE_SKINS.filter(o => o.deco).every(o => deco(o, 0.2) === deco(o, 0.9)) };
  });
  out.push(report('FX-4 reduced motion: the moving trail and the four decorations hold still', s.trail && s.deco, JSON.stringify(s)));
  await q.close();
  return out;
}

async function sameChecks(dir, baseDir) {
  const out = [];
  const round = async (d, look) => {
    const g = await open(d, { initScript: frozenDateScript('2026-12-03T10:00:00Z') + QA_RANDOM });
    const r = await g.page.evaluate(async (look) => {
      const g = window.game, hash = [];
      await fxReady();
      g.save.auras.selected = look[0]; g.save.effects.selected = look[1]; g.save.overdriveSkins.selected = look[2];
      window.__qaSeedRandom(11); fxStop();
      let now = 900000; performance.now = () => now;
      g.startRound({ seed: 777 }); fxStop();
      g.player.auraId = look[0]; g.player.invulnerableUntil = Infinity;
      for (let k = 0; k < 360; k++) {
        now += 1000 / 60; g.keyDir = { x: Math.cos(k / 50), y: Math.sin(k / 50) }; g.update(1 / 60);
        if (k % 60 === 20) g.triggerEatFeedback(g.player.x + 30, g.player.y, '#50F0FA', k % 120 === 20 ? 30 : 8, true, g.player, 1);
        if (k % 10 === 0) {
          g.render(now / 1000);
          hash.push([g.player, ...g.bots].map(h => [h.x.toFixed(4), h.y.toFixed(4), h.radius.toFixed(5), h.score].join()).join(';') + '@' + g.particles.map(p => [p.kind, p.shape || '', look[1] === 'classic' || look[1] === 'pryzmat' ? p.color : '', p.x.toFixed(3), p.y.toFixed(3), p.vx.toFixed(3), p.vy.toFixed(3), p.radius.toFixed(3), p.life.toFixed(4), p.rot.toFixed(3)].join()).join(';') + '@' + JSON.stringify((g.player.trail || []).map(({ x, y, t }) => [x, y, t])));
        }
      }
      return { hash: JSON.stringify(hash), particles: hash.reduce((s, h) => s + h.split('@')[1].split(';').length, 0), calls: window.__qaRandomCalls };
    }, look);
    const errors = g.errors.slice(); await g.close();
    return { ...r, errors };
  };
  if (!baseDir) console.log('NOT RUN  FX-5 against the base (needs --base=DIR)');
  else {
    const rows = [];
    for (const look of LOOKS) { const A = await round(baseDir, look), B = await round(dir, look); rows.push({ look: look.join('/'), same: A.hash === B.hash, calls: A.calls === B.calls, particles: B.particles, err: B.errors.length }); }
    out.push(report('FX-5 6 s seeded rounds with every Smuga, Efekt and Finisz worn equal the base: positions, scores, every particle (count, place, speed, size, life; color where it is not the vortex\'), trail points, Math.random draws', rows.every(r => r.same && r.calls && !r.err && r.particles > 100), JSON.stringify(rows)));
  }
  const g = await open(dir);
  const r = await g.page.evaluate(async () => {
    await fxReady();
    const hue = (r, g, b) => { const M = Math.max(r, g, b), m = Math.min(r, g, b), d = M - m; if (!d) return 0; return ((M === r ? (g - b) / d + 6 : M === g ? (b - r) / d + 2 : (r - g) / d + 4) % 6) * 60; };
    const res = {};
    for (const col of ['#50F0FA', '#FF54AD', '#EFCB63', '#46D99A', '#9875FF', '#F59546', '#8b6cff']) {
      const s = fx.FX_RASTER.stamp('classic', 40, col), c = fxCanvas(s.width, s.height); c.drawImage(s, 0, 0);
      const d = c.getImageData(0, 0, s.width, s.height).data; let R = 0, G = 0, B = 0, n = 0;
      for (let i = 0; i < d.length; i += 4) { const a = d[i + 3] / 255; R += d[i] * a; G += d[i + 1] * a; B += d[i + 2] * a; n += a; }
      const h = [1, 3, 5].map(i => parseInt(col.slice(i, i + 2), 16));
      res[col] = { gap: Math.round(Math.abs((hue(R, G, B) - hue(...h) + 540) % 360 - 180)), light: +(Math.max(R, G, B) / n / 255).toFixed(2) };
    }
    return res;
  });
  out.push(report('FX-5 Klasyczny\'s streak takes the eaten object\'s color (hue within 8 deg) and stays bright', Object.values(r).every(v => v.gap <= 8 && v.light > 0.45), JSON.stringify(r)));
  await g.close();
  return out;
}

async function cacheChecks(dir) {
  const out = [], g = await open(dir);
  const r = await g.page.evaluate(async () => {
    await fxReady(); fxStop();
    const F = fx.FX_RASTER, c = fxCanvas(800, 400);
    for (let i = 0; i < 400; i++) F.stamp('classic', 10 + (i % 3) * 40, '#' + (0x100000 + i * 5077).toString(16).slice(0, 6));   // hundreds of object colors
    const many = F.stamps.size;
    for (let n = 8; n < 40; n++) F.band('trailEmber', n);
    const bands = F.bands.size;
    F.stamps.clear(); F.bands.clear();
    const frame = () => {
      for (const a of fx.AURAS.filter(x => x.trail)) for (const lite of [false, true]) fx.drawAuraTrail(c, fxPts(s => [40 + s, 200], 34), 34, a, 1, lite);
      for (const e of fx.EAT_EFFECTS) for (let i = 0; i < 20; i++) { const q = Object.create(fx.Particle.prototype); Object.assign(q, { x: 40 + i * 20, y: 100, vx: 90, vy: 20, color: e.color || ['#50F0FA', '#EFCB63', '#46D99A'][i % 3], kind: 'suck', shape: e.shape, radius: 3, rot: i, maxLife: 1, life: 0.7 }); q.draw(c); }
      for (const o of fx.OVERDRIVE_SKINS.filter(x => x.deco)) { c.save(); c.translate(400, 200); fx.drawFinishDeco(c, o.deco, o.color, 100, 34, 200, 0.3); c.restore(); }
    };
    const p = CanvasRenderingContext2D.prototype, db = Object.getOwnPropertyDescriptor(p, 'shadowBlur'), df = Object.getOwnPropertyDescriptor(p, 'filter'), rb = p.getImageData; let blur = 0, filt = 0, reads = 0, made = 0;
    Object.defineProperty(p, 'shadowBlur', { configurable: true, get: db.get, set(v) { if (v) blur++; db.set.call(this, v); } });
    if (df) Object.defineProperty(p, 'filter', { configurable: true, get: df.get, set(v) { filt++; df.set.call(this, v); } });
    p.getImageData = function (...a) { reads++; return rb.apply(this, a); };
    frame();
    const real = document.createElement.bind(document);
    const Off = window.OffscreenCanvas; if (Off) window.OffscreenCanvas = class extends Off { constructor(w, h) { super(w, h); made++; } };
    document.createElement = (t, ...a) => { if (t === 'canvas') made++; return real(t, ...a); };
    frame(); frame();
    document.createElement = real; if (Off) window.OffscreenCanvas = Off;
    Object.defineProperty(p, 'shadowBlur', db); if (df) Object.defineProperty(p, 'filter', df); p.getImageData = rb;
    const all = [...F.stamps.values(), ...F.bands.values()];
    return { many, max: fx.FX_STAMPS_MAX, bands, bmax: fx.FX_BANDS_MAX, kept: all.length, made, blur, filt, reads, mb: +(all.reduce((s, q) => s + q.width * q.height * 4, 0) / 1048576).toFixed(1) };
  });
  out.push(report('FX-6 400 colors x 3 sizes and 32 cuts stay inside the caches\' limits', r.many > 50 && r.many <= r.max && r.bands <= r.bmax, JSON.stringify(r)));
  out.push(report('FX-6 once painted, a frame with every trail, particle and decoration makes no canvas; no shadowBlur, filter or read-back anywhere; all stamps and strips together under 8 MB', r.kept > 10 && r.made === 0 && !r.blur && !r.filt && !r.reads && r.mb < 8, JSON.stringify(r)));
  await g.close();
  const q = await open(dir);
  const st = await q.page.evaluate(async () => {
    const before = Object.keys(fx.FX_RASTER.pics), g = window.game;
    g.save.auras.selected = 'ember'; g.save.effects.selected = 'violet_rift'; g.save.overdriveSkins.selected = 'fala';
    g.startRound({ seed: 5 }); fxStop();
    return { before, after: Object.keys(fx.FX_RASTER.pics).sort() };
  });
  out.push(report('FX-6 decoding on demand: at the start only the worn looks (a new player: Klasyczny, rivals bite with it too), in a round the looks worn then', st.before.join() === 'classic' && st.after.join() === ['classic', 'rift', 'trailEmber', 'wave'].join(), JSON.stringify(st)));
  await q.close();
  return out;
}

async function vortexChecks(dir) {
  const out = [];
  for (const mode of ['painted', 'canvas']) {
    const g = await open(dir, mode === 'canvas' ? { initScript: NO_BITMAPS } : {});
    const r = await g.page.evaluate(async (mode) => {
      const st = await fxReady(); fxStop();
      const hue = (r, g, b) => { const M = Math.max(r, g, b), m = Math.min(r, g, b), d = M - m; return d ? ((M === r ? (g - b) / d + 6 : M === g ? (b - r) / d + 2 : (r - g) / d + 4) % 6) * 60 : 0; };
      const rgb = (hex) => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16)), gap = (a, b) => Math.abs((a - b + 540) % 360 - 180);
      const draw = (fn) => { const c = fxCanvas(400, 200); fn(c); return c.getImageData(0, 0, 400, 200).data; };
      // of the lit, colored pixels: how many have one of the colors' hues; which of those hues are there; the mean color
      const look = (d, want) => {
        const hues = want.map(h => hue(...rgb(h))), hit = want.map(() => 0); let n = 0, ok = 0, R = 0, G = 0, B = 0, A = 0;
        for (let i = 0; i < d.length; i += 4) {
          if (d[i + 3] < 24) continue;
          R += d[i] * d[i + 3]; G += d[i + 1] * d[i + 3]; B += d[i + 2] * d[i + 3]; A += d[i + 3];
          if (Math.max(d[i], d[i + 1], d[i + 2]) - Math.min(d[i], d[i + 1], d[i + 2]) < 46) continue;
          n++; const h = hue(d[i], d[i + 1], d[i + 2]); let best = 0; hues.forEach((x, j) => { if (gap(h, x) < gap(h, hues[best])) best = j; });
          if (gap(h, hues[best]) <= 20) { ok++; hit[best]++; }
        }
        return { n, ok: n ? ok / n : 0, hit: hit.filter(x => x > Math.max(8, n * 0.02)).length, mean: A ? [R / A, G / A, B / A].map(Math.round) : null };
      };
      const items = [
        ...fx.AURAS.filter(a => a.trail).map(a => ['aura', a, (c, col) => fx.drawAuraTrail(c, fxPts(s => [60 + s, 100], 60), 60, a, 1, false, col)]),
        ...fx.EAT_EFFECTS.map(e => ['effect', e, (c, col) => { for (let i = 0; i < 8; i++) { const q = Object.create(fx.Particle.prototype); Object.assign(q, { x: 30 + i * 46, y: 100, vx: 60, vy: 10, color: e.shape === 'prism' ? fx.PRISM_COLORS[i % 4] : fx.fxOne(col, i) || '#46D99A', kind: 'suck', shape: e.shape, radius: 9, rot: 0.4, spin: 0, maxLife: 1, life: 0.9 }); q.draw(c); } }]),
        ...fx.OVERDRIVE_SKINS.filter(o => o.deco).map(o => ['finish', o, (c, col) => { c.save(); c.translate(200, 100); fx.drawFinishDeco(c, o.deco, col, 110, 60, 195, 0.3); c.restore(); }])
      ];
      const res = [], keep = {}, own = {};
      for (const sk of fx.SKINS) for (const [cat, it, fn] of items) {
        const key = cat + '/' + it.id, col = fx.fxItemColor(it, sk.id), d = draw(c => fn(c, col));
        if (it.id === 'pryzmat' || !it.color) { const h = d.join(); keep[key] = keep[key] || h; own[key] = (own[key] !== false) && keep[key] === h && (!it.color ? col === null : col === it.color); continue; }
        const want = Array.isArray(col) ? col : [col], v = look(d, want);
        res.push({ skin: sk.id, key, col: want.join(), n: v.n, ok: +v.ok.toFixed(2), hit: v.hit, mean: v.mean });
      }
      const wanted = { rainbow: fx.FX_HORIZON, white: fx.FX_WHITE, pryzmat: fx.PRISM_COLORS.join() };
      for (const sk of fx.SKINS) if (!wanted[sk.id]) wanted[sk.id] = sk.color.toUpperCase();
      const F = fx.FX_RASTER, first = { tints: F.tints.size, stamps: F.stamps.size, bands: F.bands.size };
      // one vortex again and again: nothing is made, nothing is read back
      let reads = 0, made = 0; const protos = [CanvasRenderingContext2D.prototype, ...(window.OffscreenCanvasRenderingContext2D ? [OffscreenCanvasRenderingContext2D.prototype] : [])], old = protos.map(p => p.getImageData);
      const cs = fxCanvas(400, 200), frame = (skin) => { for (const [, it, fn] of items) fn(cs, fx.fxItemColor(it, skin)); };
      frame('gold');
      protos.forEach((p, i) => { p.getImageData = function (...a) { reads++; return old[i].apply(this, a); }; });
      const Off = window.OffscreenCanvas, el = document.createElement.bind(document);
      if (Off) window.OffscreenCanvas = class extends Off { constructor(w, h) { super(w, h); made++; } };
      document.createElement = (t, ...a) => { if (t === 'canvas') made++; return el(t, ...a); };
      frame('gold'); frame('gold'); frame('gold');
      document.createElement = el; if (Off) window.OffscreenCanvas = Off; protos.forEach((p, i) => { p.getImageData = old[i]; });
      // a drive, step by step (Wir Pryzmat): what each of the trail's own points looks like never changes while the point lives
      const drive = {};
      for (const it of fx.AURAS.filter(a => a.trail === 'sparks' || a.trail === 'pulse')) for (const lite of [false, true]) {
        if (mode === 'painted' && it.trail === 'pulse') continue;   // the painted chevrons move with the vortex (checked below)
        const h = new fx.Hole('', 0, 0, true), col = fx.fxItemColor(it, 'pryzmat'), seen = new Map(), c = fxCanvas(60, 60), st = F.stamp; let changes = 0, marks = 0, last = null;
        h.radius = 60;
        for (let f = 0; f < 150; f++) {
          const t = 10 + f / 60; h.x = f * 4; h.y = Math.sin(f / 20) * 120;
          const pts = h.sampleTrail(t).map(q => ({ ...q })), drawn = [];
          if (mode === 'painted') {
            F.stamp = (n, d, k, ...more) => { last = n + '|' + k; return st.call(F, n, d, k, ...more); };
            c.drawImage = () => { drawn.push(last); };
            fx.drawAuraTrail(c, pts, 60, it, t, lite, col);
            F.stamp = st; delete c.drawImage;
          } else {
            const rec = () => { drawn.push([c.globalAlpha, it.trail === 'sparks' ? c.fillStyle : c.strokeStyle]); };
            c.fill = rec; c.stroke = rec;
            fx.drawAuraTrail(c, pts, 60, it, t, lite, col);
            delete c.fill; delete c.stroke;
          }
          marks += drawn.length;
          // Canvas: a mark belongs to the point with its age (the mark's opacity)
          if (mode === 'canvas') for (const [alpha, look] of drawn) {
            let id = null, best = 1e9;
            for (const p of pts) { const far = Math.abs(0.55 * (1 - p.a) - alpha); if (p.id != null && far < best) { best = far; id = p.id; } }
            if (seen.has(id) && seen.get(id) !== look) changes++;
            seen.set(id, look);
          }
          // painted: one mark per point, in the points' order -- each point's picture and color. A point is known by where and when it
          // was dropped (the trail's own buffer), not by the number its look comes from
          if (mode === 'painted') {
            const live = pts.slice(0, -1).map((p, i) => ({ id: p.id, key: [h.trail[i].x, h.trail[i].y, h.trail[i].t].join() })).filter(p => !lite || !(p.id & 1));
            if (live.length !== drawn.length) changes += 1000;
            live.forEach((p, i) => { const k = p.key, v = drawn[i]; if (seen.has(k) && seen.get(k) !== v) changes++; seen.set(k, v); });
          }
        }
        drive[it.trail + (lite ? '/gfx0' : '')] = { changes, marks, points: seen.size, looks: new Set(seen.values()).size };
      }
      const flicker = Object.values(drive).filter(v => v.changes || v.marks < 200 || (mode === 'painted' && (v.points < 15 || v.looks < 6))).length;
      const mb = [...F.tints.values(), ...F.stamps.values(), ...F.bands.values()].reduce((s, q) => s + q.width * q.height * 4, 0) / 1048576;
      return { mode, st: Object.values(st).every(v => v === (mode === 'canvas' ? 'failed' : 'ready')), res, own, drive, colors: Object.fromEntries(fx.SKINS.map(k => [k.id, String(fx.skinFxColor(k.id))])), wanted, first, max: [fx.FX_TINTS_MAX, fx.FX_STAMPS_MAX, fx.FX_BANDS_MAX], reads, made, flicker, mb: +mb.toFixed(1), errors: 0 };
    }, mode);
    const bad = r.res.filter(v => v.skin === 'white' ? !(v.mean && Math.max(...v.mean) - Math.min(...v.mean) <= 42 && v.mean[2] >= v.mean[0]) : !(v.n > 30 && v.ok >= (v.skin === 'pryzmat' ? 0.75 : 0.85) && v.hit >= (v.skin === 'pryzmat' ? 4 : 1)));
    out.push(report(`FX-10 ${mode}: every vortex gives its color to every trail, Efekt and Finisz decoration (>= 85 % of the colored pixels within 20 deg of its hue; Biała Plazma: nearly gray, bluish; Wir Pryzmat: all its four colors, 75 % with the blends between them)`, r.st && r.res.length === 10 * 11 && !bad.length, `${r.res.length} combinations ` + JSON.stringify(bad.slice(0, 8))));
    out.push(report(`FX-10 ${mode}: the Pryzmat items and Efekt Klasyczny look the same with every vortex`, Object.keys(r.own).length === 4 && Object.values(r.own).every(Boolean), JSON.stringify(r.own)));
    out.push(report(`FX-10 ${mode}: on a drive of 150 frames with Wir Pryzmat no spark and no chevron changes its picture or color while its point lives; three more frames with one vortex make no canvas and read nothing back`, !r.flicker && !r.reads && !r.made, JSON.stringify([r.drive, r.reads, r.made])));
    if (mode === 'painted') {
      out.push(report('FX-10 the colors: SKINS\', Horyzont and Biała Plazma in the palette\'s family, Wir Pryzmat the four PRISM_COLORS', JSON.stringify(r.colors) === JSON.stringify(Object.fromEntries(Object.keys(r.colors).map(k => [k, r.wanted[k]]))), JSON.stringify(r.colors)));
      out.push(report('FX-10 after all ten vortices the repainted pictures, stamps and strips are inside their limits (under 16 MB together)', r.first.tints > 10 && r.first.tints <= r.max[0] && r.first.stamps <= r.max[1] && r.first.bands <= r.max[2] && r.mb < 16, JSON.stringify([r.first, r.max, r.mb])));
    }
    await g.close();
  }
  // the round: the bite, the banner, the rivals
  const g = await open(dir);
  const q = await g.page.evaluate(async () => {
    await fxReady(); fxStop();
    const G = window.game, res = {};
    for (const skin of ['cyan', 'gold', 'white', 'pryzmat', 'rainbow']) {
      G.save.selected = skin; G.save.auras.selected = 'ember'; G.save.effects.selected = 'neon_rose'; G.save.overdriveSkins.selected = 'zielona_burza';
      G.startRound({ seed: 9 }); fxStop();
      G.particles.length = 0; G.triggerEatFeedback(G.player.x + 30, G.player.y, '#46D99A', 8, true, G.player, 1);
      const mine = [...new Set(G.particles.map(p => p.color))];
      G.particles.length = 0; G.triggerEatFeedback(G.bots[0].x, G.bots[0].y, '#46D99A', 8, false, G.bots[0], 1);
      const theirs = [...new Set(G.particles.map(p => p.color))];
      const banner = []; const real = G.showBanner; G.showBanner = function (...a) { const b = real.apply(this, a); if (/FINISZ/.test(a[0])) banner.push(b || { color: a[2] }); return b; };
      G.banner = null; G.bannerQueue = []; G.overdriveActive = false; G.timeRemaining = 11.9; G.checkOverdriveTrigger(); G.showBanner = real;
      G.save.overdriveSkins.selected = 'classic'; G.save.effects.selected = 'classic'; G.particles.length = 0;
      G.triggerEatFeedback(G.player.x + 30, G.player.y, '#46D99A', 8, true, G.player, 1);
      res[skin] = { mine, theirs, banner: banner.map(b => [b.color, String(b.decoColor)]), classic: [...new Set(G.particles.map(p => p.color))], tint: G.eatTint() };
      G.banner = null; G.bannerQueue = []; G.overdriveActive = false; G.timeRemaining = 11.9; const b2 = []; G.showBanner = function (...a) { if (/FINISZ/.test(a[0])) b2.push(a[2]); return real.apply(this, a); }; G.checkOverdriveTrigger(); G.showBanner = real; res[skin].classicBanner = b2[0];
    }
    return { res, colors: Object.fromEntries(Object.keys(res).map(k => [k, fx.skinFxColor(k)])) };
  });
  out.push(report('FX-10 the round: your bite\'s particles, the finale banner and its decoration are the vortex\' color (Wir Pryzmat: all four); a rival\'s bite, Efekt Klasyczny and the violet Finisz Klasyczny are unchanged', Object.entries(q.res).every(([k, v]) => {
    const col = [].concat(q.colors[k]);
    return v.mine.every(c => col.includes(c)) && (k !== 'pryzmat' || v.mine.length === 4) && v.theirs.join() === '#46D99A' && v.classic.join() === '#46D99A' && v.tint === null && v.banner.length === 1 && v.banner[0][0] === col[0] && v.banner[0][1] === col.join() && v.classicBanner === '#9875FF';
  }), JSON.stringify(q.res)));
  await g.close();
  // Warsztat
  const w = await open(dir, { viewport: { width: 375, height: 667 } });
  const s = await veteranSave(w.page, { runsPlayed: 6 });
  await w.page.evaluate((x) => localStorage.setItem('vectorHoleSave_v1', JSON.stringify(x)), s);
  await w.page.reload();
  await w.page.waitForFunction(() => window.game && window.__qaBridge && window.__qaBridge.ready && window.game.state === GameState.MENU);
  await w.page.evaluate(HELPERS);
  const ws = await w.page.evaluate(async () => {
    const G = window.game, wait = (ms) => new Promise(r => setTimeout(r, ms));
    await fxReady(); G.openWarsztatScreen(); await wait(300);
    const icons = () => Object.fromEntries([...document.querySelectorAll('#effectGrid [data-fx], #overdriveSkinGrid [data-fx]')].map(e => [e.closest('.cosmetic-grid, [id$=Grid]').id + '/' + e.dataset.fx, [e.style.color, e.innerHTML]]));
    const saved = localStorage.getItem('vectorHoleSave_v1'), before = icons();
    const other = fx.SKINS.find(x => x.id === 'gold'), had = G.save.owned.slice(); G.save.owned = G.save.owned.filter(x => x !== 'gold');
    G.onCosmeticPick('skin', other); await wait(200);
    const during = icons(), focus = !!G.warsztatFocus; G.clearWarsztatFocus(); await wait(200);
    const after = icons(), same = localStorage.getItem('vectorHoleSave_v1') === saved; G.save.owned = had;
    const changed = Object.keys(before).filter(k => before[k].join() !== during[k].join());
    return { n: Object.keys(before).length, focus, changed, gold: changed.map(k => during[k][0]), back: JSON.stringify(after) === JSON.stringify(before), same };
  });
  // Smuga Iskra in Warsztat, frame after frame: preview and thumbnail
  const pv = await w.page.evaluate(() => {
    const G = window.game, F = fx.FX_RASTER, st = F.stamp, res = {};
    fxStop(); document.getElementById('tabAuras').click();
    for (const skin of ['cyan', 'pryzmat']) for (const item of ['spark', 'impuls']) {
      const was = { ...G.pendingLoadout }; G.pendingLoadout.skin = skin; G.pendingLoadout.aura = item;
      const proto = CanvasRenderingContext2D.prototype, real = proto.drawImage; let frames = {}, last = null, f = 0;
      F.stamp = (n, d, k) => { const im = st.call(F, n, d, k); last = { im, look: n + '|' + k }; return im; };
      proto.drawImage = function (im, ...a) { if (last && im === last.im) { const id = this.canvas.id || 'thumb ' + this.canvas.dataset.aura; if (id === 'warsztatPreviewCanvas' || id === 'thumb ' + item) { const m = this.getTransform(); ((frames[id] = frames[id] || [])[f] = frames[id][f] || []).push([m.e, m.f, last.look]); } last = null; } return real.call(this, im, ...a); };
      for (f = 0; f < 120; f++) G.renderWarsztatCanvases(50 + f / 60);
      proto.drawImage = real; F.stamp = st; Object.assign(G.pendingLoadout, was);
      for (const id of Object.keys(frames)) {
        const list = frames[id], size = document.querySelector(id === 'warsztatPreviewCanvas' ? '#warsztatPreviewCanvas' : `#shopScreen canvas[data-aura="${item}"]`).width; let odd = 0, jump = 0, marks = 0;
        for (let i = 1; i < list.length; i++) {
          const a = list[i - 1] || [], b = list[i] || []; marks += b.length;
          // the same marks, or one older gone and one new: the looks line up
          const line = [0, 1].map(s => { let bad = Math.abs(b.length - a.length) > 1 ? 9 : 0, far = 0; for (let j = 0; j + s < a.length && j < b.length; j++) { if (a[j + s][2] !== b[j][2]) bad++; far = Math.max(far, Math.hypot(a[j + s][0] - b[j][0], a[j + s][1] - b[j][1])); } return [bad, far]; }).sort((x, y) => x[0] - y[0] || x[1] - y[1])[0];
          if (line[0]) odd++; jump = Math.max(jump, line[1] / size);
        }
        res[[skin, item, id].join(' ')] = { odd, jump: +jump.toFixed(3), marks };
      }
    }
    return res;
  });
  out.push(report('FX-10 Warsztat: in 120 frames of the preview and of the thumbnail no spark or chevron changes its picture or color, none of the sparks jumps (Cyjan, Wir Pryzmat)', Object.keys(pv).length === 8 && Object.entries(pv).every(([k, v]) => v.marks > 100 && v.odd === 0 && (k.includes(' impuls ') || v.jump < 0.03)), JSON.stringify(pv)));
  out.push(report('FX-10 Warsztat: looking at a vortex not owned repaints the 3 Efekt and 3 Finisz icons that follow it, the others stay; going back restores them; nothing is saved', ws.focus && ws.n === 10 && ws.changed.length === 6 && !ws.changed.some(k => /classic|pryzmat/.test(k)) && ws.gold.every(c => c === 'rgb(239, 203, 99)') && ws.back && ws.same, JSON.stringify(ws)));
  out.push(report('FX-10 no runtime errors, no outside request', !w.errors.length && !w.external.length, w.errors.slice(0, 2).join(' | ')));
  await w.close();
  return out;
}

async function costChecks(dir, baseDir) {
  const out = [], all = { gpu: [], software: [] }, launch = chromium.launch;
  for (const mode of ['gpu', 'software']) for (const [w, h, dsf, r] of [[390, 844, 3, 34], [390, 844, 3, 90], [1280, 720, 1, 46]]) {
    const rows = all[mode];
    if (mode === 'gpu') chromium.launch = (o = {}) => launch.call(chromium, { ...o, channel: 'chromium' });
    // (willReadFrequently: false -- the reading that ends a measure must not move the canvas to the CPU)
    const g = await open(dir, { viewport: { width: w, height: h }, mobile: w < 600, deviceScaleFactor: dsf, initScript: "{ const p = HTMLCanvasElement.prototype, f = p.getContext; p.getContext = function (t, o) { return f.call(this, t, t === '2d' && !o ? { willReadFrequently: false } : o); }; }" });
    chromium.launch = launch;
    await g.page.addScriptTag({ content: QA_RANDOM });
    rows.push(...await g.page.evaluate(async ({ w, h, dsf, r }) => {
      await fxReady();
      const F = fx.FX_RASTER, real = F.ready, G = window.game, res = [], now = performance.now.bind(performance);
      const med = (a) => a.slice().sort((x, y) => x - y)[a.length >> 1];
      for (const gfx of [2, 0]) for (const [aura, eff] of [['none', 'classic'], ['spark', 'classic'], ['ember', 'classic'], ['impuls', 'classic'], ['pryzmat', 'classic'], ['none', 'pixel_burst'], ['none', 'neon_rose'], ['none', 'violet_rift'], ['none', 'pryzmat']]) {
        window.__qaSeedRandom(5); let t = 1e6; performance.now = () => t;
        G.save.auras.selected = aura; G.save.effects.selected = eff;
        G.startRound({ seed: 77 }); fxStop(); G.paused = false; G.applyGfx(gfx);
        G.checkEvolutionTriggers = () => {}; G.checkOverdriveTrigger = () => {};
        const P = G.player; P.auraId = aura; P.x = P.y = 1500; P.setRadius(r); P.invulnerableUntil = Infinity; G.pointerScreen = null;
        G.bots.forEach((b, i) => { b.x = 120 + i * 70; b.y = 120; b.setRadius(15); b.update = function () {}; });
        for (let f = 0; f < 50; f++) { const b = f / 40; G.keyDir = { x: Math.cos(b), y: Math.sin(b) }; t += 33; G.update(1 / 30); G.render(f / 30); }
        for (let k = 0; k < 3; k++) G.triggerEatFeedback(P.x + 40 - k * 40, P.y + 20, ['#50F0FA', '#EFCB63', '#46D99A'][k], 30, true, P, 1);
        G.banner = null; performance.now = now;
        const T = { painted: [], canvas: [] };
        for (let rep = 0; rep < 8; rep++) for (const k of rep % 2 ? ['canvas', 'painted'] : ['painted', 'canvas']) {
          F.ready = k === 'painted' ? real : () => false;
          for (let i = 0; i < 4; i++) G.render(3);
          const t0 = now(); for (let i = 0; i < 12; i++) G.render(3); G.ctx.getImageData(0, 0, 1, 1); T[k].push((now() - t0) / 12);
        }
        F.ready = real;
        res.push({ view: `${w}x${h}@${dsf} r${r} gfx${gfx}`, look: aura === 'none' ? eff : aura, painted: +med(T.painted).toFixed(2), canvas: +med(T.canvas).toFixed(2), particles: G.particles.length });
      }
      return res;
    }, { w, h, dsf, r }));
    await g.close();
    console.log(`  FX-9 measured: ${mode} ${w}x${h}@${dsf} r${r}`);
  }
  const short = (l) => JSON.stringify(l.map(v => [v.view, v.look, v.painted, v.canvas])), mean = (l, k) => +(l.reduce((q, v) => q + v[k], 0) / l.length).toFixed(2);
  out.push(report('FX-9 a whole frame of a round with each look worn (driving on a bend, 3 bites on screen, bitmaps decoded), on the GPU: painted <= Canvas x 1.1 + 1 ms each, on average <= Canvas + 0.3 ms', all.gpu.length === 54 && all.gpu.every(v => v.particles > 0 && v.painted <= v.canvas * 1.1 + 1) && mean(all.gpu, 'painted') <= mean(all.gpu, 'canvas') + 0.3, `average ${mean(all.gpu, 'painted')} vs ${mean(all.gpu, 'canvas')} ms ` + short(all.gpu)));
  console.log(`  FX-9 info, software rasterizer: average ${mean(all.software, 'painted')} (bitmaps) vs ${mean(all.software, 'canvas')} ms (Canvas) ` + short(all.software));
  if (baseDir) {
    const boot = async (d) => { const s = await serve({ root: d }), g = await openGame(s.url, { viewport: { width: 390, height: 844 }, mobile: true }); const v = await g.page.evaluate(() => performance.getEntriesByType('navigation')[0].loadEventEnd); await g.browser.close(); s.server.close(); return v; };
    const A = [], B = []; for (let i = 0; i < 7; i++) for (const k of i % 2 ? ['b', 'a'] : ['a', 'b']) (k === 'a' ? A : B).push(await boot(k === 'a' ? baseDir : dir));
    const m = (l) => Math.round(l.slice().sort((x, y) => x - y)[3]);
    out.push(report('FX-9 the start: load time within 150 ms of the base (median of 7, alternating)', m(B) - m(A) <= 150, JSON.stringify({ baseMs: m(A), candidateMs: m(B) })));
  }
  return out;
}

async function finishChecks(dir) {
  const out = [], g = await open(dir);
  const r = await g.page.evaluate(async () => {
    await fxReady();
    const res = [];
    for (const o of fx.OVERDRIVE_SKINS.filter(x => x.deco)) for (const [half, size, room] of [[100, 34, 190], [100, 34, 130], [100, 34, 112], [60, 18, 92]]) for (const t of [0.05, 0.4, 0.9]) {
      const c = fxCanvas(440, 220); c.translate(220, 110); fx.drawFinishDeco(c, o.deco, o.color, half, size, room, t);
      const d = c.getImageData(0, 0, 440, 220).data; let l = 0, rr = 0, text = 0, n = 0;
      for (let y = 0; y < 220; y++) for (let x = 0; x < 440; x++) if (d[(y * 440 + x) * 4 + 3] > 60) { n++; l = Math.min(l, x - 220); rr = Math.max(rr, x - 219); if (Math.abs(x - 219.5) < half - 1 && Math.abs(y - 109.5) < size * 0.36) text++; }
      const side = Math.min(half + size * 0.55, room - size * 0.3);
      res.push({ id: o.id, half, size, room, over: +(Math.max(-l, rr) - Math.max(room, half)).toFixed(1), text: +(text / (2 * half * size * 0.72)).toFixed(4), sides: side > half + size * 0.25, n });
    }
    return res;
  });
  out.push(report('FX-7 every decoration stays inside the banner\'s room (over by at most 0.08 of the letter height, as the Canvas marks)', r.every(v => v.over <= v.size * 0.08), JSON.stringify(r.filter(v => v.over > 0).slice(0, 4))));
  out.push(report('FX-7 the headline\'s letters stay clear: a decoration takes under 1 % of their box', r.every(v => v.text <= 0.01), JSON.stringify(r.filter(v => v.text > 0).slice(0, 4))));
  out.push(report('FX-7 Szczyt and Burza draw nothing when there is no room beside the words; with room every decoration draws', r.filter(v => /zloty|zielona/.test(v.id)).every(v => (v.n > 0) === v.sides || v.id === 'zielona_burza' && !v.sides === (v.n === 0)) && r.some(v => !v.sides) && r.filter(v => v.sides).every(v => v.n > 0), r.length + ' banners'));
  await g.close();
  return out;
}

async function iconChecks(dir) {
  const out = [];
  for (const [w, h, mobile] of [[375, 667, true], [1280, 720, false]]) {
    const g = await open(dir, { viewport: { width: w, height: h }, mobile });
    const s = await veteranSave(g.page, { runsPlayed: 6 });
    await g.page.evaluate((x) => localStorage.setItem('vectorHoleSave_v1', JSON.stringify(x)), s);
    await g.page.reload();
    await g.page.waitForFunction(() => window.game && window.__qaBridge && window.__qaBridge.ready && window.game.state === GameState.MENU);
    const r = await g.page.evaluate(ICONS), painted = Object.entries(r).filter(([k]) => k !== 'overdriveSkinGrid|classic');
    out.push(report(`FX-8 ${w}x${h}: the 5 Efekt and 4 Finisz icons are made of bitmaps, Finisz Klasyczny keeps its drawn one, every icon is at least 18 px`, Object.keys(r).length === 10 && painted.every(([, v]) => v.images >= 1) && r['overdriveSkinGrid|classic'].images === 0 && Object.values(r).every(v => v.box[0] >= 18 && v.box[1] >= 18), JSON.stringify(Object.fromEntries(Object.entries(r).map(([k, v]) => [k, [v.images, ...v.box]])))));
    out.push(report(`FX-8 ${w}x${h}: no errors, no outside request`, !g.errors.length && !g.external.length, g.errors.concat(g.external).slice(0, 2).join(' | ')));
    await g.close();
  }
  return out;
}

async function textChecks(dir) {
  const out = [];
  const { server, url } = await serve({ root: dir });
  for (const [w, h] of [[320, 568], [360, 640], [375, 667], [390, 844], [640, 360], [667, 375], [844, 390], [836, 470]]) for (const locale of ['pl-PL', 'en-US']) {
    const g = await openGame(url, { viewport: { width: w, height: h }, mobile: true, deviceScaleFactor: 1, locale }), p = g.page;
    const s = await veteranSave(p, { runsPlayed: 6 });
    await p.evaluate((x) => localStorage.setItem('vectorHoleSave_v1', JSON.stringify(x)), s);
    await p.reload();
    await p.waitForFunction(() => window.game && window.__qaBridge && window.__qaBridge.ready && window.game.state === GameState.MENU);
    const r = await p.evaluate(async () => {
      const G = window.game, el = document.getElementById('warsztatLookValue'), card = document.querySelector('#shopScreen .warsztat-preview'), box = card.querySelector('.warsztat-preview-labels'), cut = [];
      let n = 0;
      G.openWarsztatScreen();
      await document.fonts.ready;
      for (const [cat, tab, list] of [['aura', 'tabAuras', AURAS], ['effect', 'tabEffects', EAT_EFFECTS], ['overdriveSkin', 'tabOverdrive', OVERDRIVE_SKINS]]) {
        document.getElementById(tab).click();
        for (const item of list) for (const look of [false, true]) {
          const worn = G.pendingLoadout[cat];
          G.pendingLoadout[cat] = item.id;
          G.warsztatFocus = look ? { cat, item, noun: '', worn } : null;
          G.updateWarsztatPreview();
          for (const stuck of document.body.classList.contains('compact') ? [false] : [false, true]) {
            card.classList.toggle('stuck', stuck);
            await new Promise((ok) => requestAnimationFrame(() => requestAnimationFrame(ok)));
            n++;
            // (the box centers its lines: 6 px too many = 3 px of empty line height at either end, as before)
            if (el.scrollHeight - el.clientHeight > 1 || box.scrollHeight - box.clientHeight > 6) cut.push([item.id, look ? 'look' : 'worn', stuck ? 'pinned' : 'full', el.scrollHeight - el.clientHeight, box.scrollHeight - box.clientHeight].join(' '));
          }
          card.classList.remove('stuck');
          G.warsztatFocus = null;
          G.pendingLoadout[cat] = worn;
        }
      }
      return { n, cut };
    });
    out.push(report(`FX-11 Warsztat ${w}x${h} ${locale.slice(0, 2).toUpperCase()}: no description is cut (17 items, worn and looked at, full and pinned card)`, r.n === (w > h ? 34 : 68) && !r.cut.length, `${r.n} states ` + JSON.stringify(r.cut)));
    await g.browser.close();
  }
  server.close();
  return out;
}

// GG-FX-RASTER-01 round 3: what 238abcd's trails gave (FX-12 at r 18 and 60 on a dark floor: the mean light of a lit pixel)
const TRAIL_238 = { ember: { 18: 96, 60: 88 }, vortex: { 18: 100, 60: 89 }, starter_glow: { 18: 87, 60: 77 } };   // measured with this test on 238abcd (qa/out, big-238.json)
/** FX-12: a driven trail of a big vortex is seen behind its rim, stays on the floor, fades when the vortex stops, never jumps. */
async function bigChecks(dir) {
  const out = [], g = await open(dir);
  const r = await g.page.evaluate(async () => {
    await fxReady(); fxStop();
    const res = { len: {}, mean: {}, cover: {}, stop: {}, grow: {}, jump: {}, floor: {} };
    const driver = (R) => { const h = new fx.Hole('', 0, 0, true); h.radius = R; return h; };
    const S = 384, DX = 296, c = fxCanvas(S, 190);   // the vortex' center at DX, its radius 60 px
    const frame = (h, it, t, floor, k, lite, pts) => {
      c.setTransform(1, 0, 0, 1, 0, 0); c.globalAlpha = 1; c.globalCompositeOperation = 'source-over'; c.fillStyle = floor; c.fillRect(0, 0, S, 190);
      const base = c.getImageData(0, 0, 1, 1).data.slice(0, 3), z = 60 / k;
      c.setTransform(z, 0, 0, z, DX - h.x * z, 95 - h.y * z);
      fx.drawAuraTrail(c, pts || h.sampleTrail(t).map(q => ({ ...q })), h.radius, it, t, lite, '#EFCB63');
      c.setTransform(1, 0, 0, 1, 0, 0);
      return [c.getImageData(0, 0, S, 190).data, base];
    };
    // how far behind the rim (in r) it is seen: columns with 3 px or more 18 above the floor, gaps under half a radius allowed
    const seen = ([d, b]) => {
      let last = DX - 60, sum = 0, lit = 0, n = 0;
      for (let x = DX - 61; x >= 0; x--) {
        let on = 0;
        for (let y = 0; y < 190; y++) { const i = (y * S + x) * 4, f = Math.max(d[i] - b[0], d[i + 1] - b[1], d[i + 2] - b[2]); if (f >= 18) { on++; lit += f; n++; } sum += f; }
        if (on >= 3) last = x; else if (last - x > 30) break;
      }
      return [(DX - 60 - last) / 60, sum / 1000, n ? lit / n : 0];
    };
    // how much of a light floor (gray 200 against gray 64) the trail hides, over the pixels it lights
    const cover = (A, B, D) => { const v = []; for (let i = 0; i < D.length; i += 4) { if (Math.max(D[i], D[i + 1], D[i + 2]) - 10 < 18) continue; v.push(1 - Math.min(A[i] - B[i], A[i + 1] - B[i + 1], A[i + 2] - B[i + 2]) / 136); } v.sort((x, y) => x - y); return v.length ? [+(v.reduce((s, q) => s + q, 0) / v.length).toFixed(2), +v[Math.floor(v.length * 0.95)].toFixed(2)] : [0, 0]; };
    const mid = (a) => a.slice().sort((x, y) => x - y)[a.length >> 1];
    for (const it of fx.AURAS.filter(a => a.trail)) for (const lite of [false, true]) {
      const tag = it.id + (lite ? '/gfx0' : '');
      for (const R of [14, 18, 30, 45, 60, 61, 65, 75, 85, 100, 200, 300, 480]) {
        const h = driver(R), L = [], M = [], C = [], v = h.getSpeed(), F = Math.ceil(fx.trailTiming(R).life * 60) + 100;   // driven longer than a point lives
        for (let f = 0; f < F; f++) {
          const t = 10 + f / 60; h.x += v / 60;
          if (f < F - 100 || f % 10) { h.sampleTrail(t); continue; }
          const pts = h.sampleTrail(t).map(q => ({ ...q })), q = seen(frame(h, it, t, '#0A0F1E', R, lite, pts)); L.push(q[0]); M.push(q[2]);
          if (R === 60 || R === 300) C.push(cover(frame(h, it, t, '#C8C8C8', R, lite, pts)[0], frame(h, it, t, '#404040', R, lite, pts)[0], frame(h, it, t, '#0A0A0A', R, lite, pts)[0]));
        }
        (res.len[tag] = res.len[tag] || {})[R] = +mid(L).toFixed(2);
        (res.mean[tag] = res.mean[tag] || {})[R] = Math.round(mid(M));
        if (C.length) (res.cover[tag] = res.cover[tag] || {})[R] = [Math.max(...C.map(q => q[0])), Math.max(...C.map(q => q[1]))];
      }
      if (lite) continue;
      // a point stays where it was dropped while it lives (r 60 .. 480, driving on a bend)
      for (const R of [60, 200, 480]) {
        const h = driver(R), v = h.getSpeed(), where = new Map(); let moved = 0, n = 0;
        for (let f = 0; f < Math.ceil(fx.trailTiming(R).life * 60) + 300; f++) {
          const t = 10 + f / 60, b = f / 240; h.x += Math.cos(b) * v / 60; h.y += Math.sin(b) * v / 60;
          for (const p of h.sampleTrail(t)) { if (p.id == null) continue; const w = where.get(p.id); if (w) moved = Math.max(moved, Math.hypot(w[0] - p.x, w[1] - p.y)); else { where.set(p.id, [p.x, p.y]); n++; } }
        }
        (res.floor[it.id] = res.floor[it.id] || {})[R] = [+moved.toFixed(2), n];
      }
      // stops: gone in 2.5 s; light never drops or rises by more than 30 % of the trail in one frame
      for (const R of [60, 200, 480]) {
        const h = driver(R), v = h.getSpeed(), L = [], D = Math.ceil(fx.trailTiming(R).life * 60) + 60; let step = 0;
        for (let f = 0; f < D + 180; f++) { const t = 10 + f / 60; if (f < D) { h.x += v / 60; h.sampleTrail(t); } else L.push(seen(frame(h, it, t, '#0A0F1E', R, false))[1]); }
        for (let i = 1; i < L.length; i++) step = Math.max(step, Math.abs(L[i] - L[i - 1]) / (L[0] || 1));
        (res.stop[it.id] = res.stop[it.id] || {})[R] = [+(L.findIndex(q => q < L[0] * 0.02) / 60).toFixed(2), +step.toFixed(2)];
      }
      // a big vortex bites while it is drawn (draw(): growPop, fxSquash): its trail keeps the same points as without the bites
      {
        const A = driver(200), B = driver(200), v = A.getSpeed(), cv = fxCanvas(64, 64); let worst = 0; B.auraId = it.id;
        for (let f = 0; f < Math.ceil(fx.trailTiming(200).life * 60) + 240; f++) {
          const t = 10 + f / 60; A.x += v / 60; B.x += v / 60;
          if (f % 40 === 0) B.growPopAt = performance.now();
          B.fxSquash = f % 40 < 12 ? -0.12 : f % 40 < 20 ? 0.08 : 0;
          A.sampleTrail(t); B.draw(cv, t);
          const la = A.trail.length, lb = B.trail.length; worst = Math.max(worst, Math.abs(la - lb));
        }
        res.bite = res.bite || {}; res.bite[it.id] = worst;
      }
      // grows 100 -> 160 in bites: the length changes smoothly; a jump (death, a new start) leaves nothing behind
      {
        const h = driver(100), L = []; let step = 0;
        for (let f = 0; f < 420; f++) { const t = 10 + f / 60; if (f >= 200 && f % 12 === 0 && h.radius < 160) h.radius += 5; h.x += h.getSpeed() / 60; if (f >= 190) L.push(seen(frame(h, it, t, '#0A0F1E', h.radius, false))[0]); else h.sampleTrail(t); }
        for (let i = 1; i < L.length; i++) step = Math.max(step, Math.abs(L[i] - L[i - 1]));
        res.grow[it.id] = [+Math.min(...L).toFixed(2), +step.toFixed(2)];
        h.x += 2000; h.y += 900; res.jump[it.id] = +seen(frame(h, it, 10 + 421 / 60, '#0A0F1E', h.radius, false))[1].toFixed(1);
      }
    }
    return res;
  });
  fs.writeFileSync(path.join(DIR, 'big.json'), JSON.stringify(r, null, 1));
  const S = (o) => JSON.stringify(o), big = (o) => Object.entries(o).filter(([R]) => +R > 60);
  out.push(report('FX-12 straight on at its own speed every trail is seen at least 1.3 r behind the rim above r 60 (r 61-480; gfx 2 and 0)', Object.keys(r.len).length === 12 && Object.values(r.len).every(a => big(a).every(([, q]) => q >= 1.3)), S(r.len)));
  out.push(report('FX-12 a trail point stays where it was dropped while it lives (r 60, 200, 480, driving on a bend)', Object.values(r.floor).every(a => Object.values(a).every(q => q[0] <= 0.01 && q[1] > 10)), S(r.floor)));
  out.push(report('FX-12 a stopped vortex: the trail is gone within 2.5 s and never drops or rises by more than 30 % of itself in one frame (r 60, 200, 480)', Object.values(r.stop).every(a => Object.values(a).every(q => q[0] >= 0 && q[0] <= 2.5 && q[1] <= 0.3)), S(r.stop)));
  out.push(report('FX-12 growing 100 -> 160 in bites the trail stays seen (>= 1 r) and its length never jumps by more than 0.6 r; after a jump nothing is left', Object.values(r.grow).every(q => q[0] >= 1 && q[1] <= 0.6) && Object.values(r.jump).every(q => q === 0), S(r.grow) + S(r.jump)));
  out.push(report('FX-12 a big vortex biting (drawn bigger or smaller for a moment) keeps the same trail points as one that does not (r 200)', Object.values(r.bite || {}).length === 6 && Object.values(r.bite).every(q => q === 0), S(r.bite)));
  out.push(report('FX-12 Żar, Zawirowanie and Zorza: above r 100 a lit pixel is brighter than on 238abcd at r 60 (where its trail was still seen)', ['ember', 'vortex', 'starter_glow'].every(k => [200, 300, 480].every(R => r.mean[k][R] > TRAIL_238[k][60])), S(Object.fromEntries(['ember', 'vortex', 'starter_glow'].map(k => [k, r.mean[k]]))) + ' 238abcd: ' + S(TRAIL_238)));
  out.push(report('FX-12 on a light floor a trail hides at most about half of it (mean <= 0.5 over the pixels it lights, r 60 and 300)', Object.values(r.cover).every(a => Object.values(a).every(q => q[0] <= 0.5)), S(r.cover)));
  out.push(report('FX-12 no runtime errors, no outside request', !g.errors.length && !g.external.length, g.errors.concat(g.external).slice(0, 2).join(' | ')));
  await g.close();
  return out;
}

/** FX-14: the worst case for the caches in a real round -- Wir Pryzmat, Iskra, r 200, a shaped Efekt, rivals biting in 8 colors:
 *  once warm, a frame makes no canvas. */
async function worstChecks(dir) {
  const out = [], g = await open(dir);
  const r = await g.page.evaluate(async () => {
    await fxReady(); fxStop();
    const G = window.game, F = fx.FX_RASTER, rn = performance.now; let vn = 7e6;
    G.save.selected = 'pryzmat'; G.save.auras.selected = 'spark'; G.save.effects.selected = 'pixel_burst';
    G.startRound({ seed: 5 }); fxStop(); performance.now = () => vn;
    const P = G.player, cols = ['#50F0FA', '#FF54AD', '#EFCB63', '#9875FF', '#46D99A', '#7CFFCB', '#FF8A3D', '#E4F1FF'];
    P.auraId = 'spark'; P.x = 1500; P.y = 1500; P.setRadius(200); P.invulnerableUntil = Infinity;
    let made = 0, k = 0;
    const real = document.createElement.bind(document), Off = window.OffscreenCanvas;
    const step = (count) => {
      vn += 1000 / 60; P.x = 1500 + Math.cos(k / 20) * 40; P.y = 1500 + Math.sin(k / 20) * 40; P.setRadius(200);
      if (k % 7 === 0) G.triggerEatFeedback(P.x + 160, P.y, cols[k % 8], 30, true, P, 1);
      if (k % 5 === 0) { const b = G.bots[k % G.bots.length]; b.setRadius(60); G.triggerEatFeedback(b.x, b.y, cols[(k * 3) % 8], 20, false, b, 0); }
      k++; G.camera.x = P.x; G.camera.y = P.y; G.particles.forEach(q => q.update(1 / 60)); G.particles = G.particles.filter(q => !q.dead); G.render(vn / 1000);
    };
    for (let f = 0; f < 1500; f++) step();   // the bites repeat every 280 frames; the rivals' sparks pick their pictures by point
    const had = new Set([...F.stamps.keys(), ...F.tints.keys()]);
    const where = {}, note = () => { const w = String(new Error().stack).split(String.fromCharCode(10)).slice(3, 5).map(l => l.trim().replace(/\(.*[/]/, '(')).join(' < '); where[w] = (where[w] || 0) + 1; };
    if (Off) window.OffscreenCanvas = class extends Off { constructor(w, h) { super(w, h); made++; note(); } };
    document.createElement = (t, ...a) => { if (t === 'canvas') { made++; note(); } return real(t, ...a); };
    for (let f = 0; f < 240; f++) step();
    document.createElement = real; if (Off) window.OffscreenCanvas = Off; performance.now = rn;
    return { made, where, fresh: [...F.stamps.keys(), ...F.tints.keys()].filter(k => !had.has(k)), stamps: F.stamps.size, max: fx.FX_STAMPS_MAX, tints: F.tints.size, bands: F.bands.size, particles: G.particles.length };
  });
  out.push(report('FX-14 the worst case (Wir Pryzmat + Iskra at r 200 + Pikselowy Wybuch + rivals biting in 8 colors): once warm (1500 frames), 240 more make no canvas', r.made === 0 && r.stamps <= r.max, JSON.stringify(r)));
  out.push(report('FX-14 no runtime errors, no outside request', !g.errors.length && !g.external.length, g.errors.concat(g.external).slice(0, 2).join(' | ')));
  await g.close();
  return out;
}

/** FX-13: what your own bite shows in a real round -- the picture with the bite's bits against the same picture without them. */
const BITE = async ({ r, mission, n = 8 }) => {
  const G = window.game, rn = performance.now; let vn = 5e6;
  if (mission) G.startCampaignMission(mission); else G.startRound({ seed: 7 });
  if (G.rafId) cancelAnimationFrame(G.rafId); G.running = false; performance.now = () => vn;
  const M = mission && G.campaign && G.campaign.player ? G.campaign : G, P = G.player;
  const X = P.x, Y = P.y, at = mission ? [X, Y] : [1500, 1500];
  const keep = () => { P.x = at[0]; P.y = at[1]; P.radius = r; G.keyDir = { x: 0, y: 0 }; G.bots.forEach((b, i) => { b.x = 200 + i * 30; b.y = 200; b.radius = 20; }); G.objects.forEach(q => { if (Math.hypot(q.x - at[0], q.y - at[1]) < r * 4 + 200) { q.x = 60; q.y = 60; } }); };
  for (let i = 0; i < 60; i++) { keep(); vn += 1000 / 60; G.update(1 / 60); if (G.evolutionPending) G.skipEvolutionOffer(); }
  { const zc = CONFIG.juice.zoom, gt = Math.min(1, Math.max(0, (r - zc.startRadius) / (zc.endRadius - zc.startRadius))); if (!mission) G.zoom = Math.max(zc.floor, Math.min((zc.max + (zc.min - zc.max) * Math.sqrt(gt)) * G.viewScale, zc.holeScreenFrac * Math.min(G.width, G.height) / r)); }
  keep(); G.camera.x = P.x; G.camera.y = P.y;
  for (const k of ['particles', 'ripples', 'floatTexts', 'biteShows']) if (G[k]) G[k].length = 0;
  G.triggerEatFeedback(P.x + r * 0.8, P.y, '#46D99A', n, true, P, 0);
  const made = G.particles.filter(q => q.shape).length, shows = (G.biteShows || []).length, ripples = G.ripples.slice();
  const c = G.canvas, W = c.width, H = c.height, dpr = W / c.clientWidth, z = G.zoom * dpr, cx = W / 2, cy = H / 2, rim = r * z, d0 = Math.ceil(dpr * dpr);
  let ms = 0, best = 0, outside = 0, mark = 0, sum = 0, cnt = 0;
  for (let f = 1; f <= 80; f++) {
    keep(); vn += 1000 / 60; G.shake = 0; G.ripples.length = 0;
    G.particles.forEach(q => q.update(1 / 60)); G.particles = G.particles.filter(q => !q.dead);
    if (f % 4) continue;
    G.bannerQueue && (G.bannerQueue.length = 0); G.banner = null;
    const list = G.particles, sh = G.biteShows, cam = [G.camera.x, G.camera.y];
    G.render(vn / 1000); const A = G.ctx.getImageData(0, 0, W, H).data;
    G.particles = []; if (sh) G.biteShows = []; G.camera.x = cam[0]; G.camera.y = cam[1];
    G.render(vn / 1000); const B = G.ctx.getImageData(0, 0, W, H).data;
    G.particles = list; if (sh) G.biteShows = sh;
    const on = new Uint8Array(W * H); let k = 0, o = 0, s = 0;
    for (let i = 0; i < on.length; i++) {
      const j = i * 4, dd = Math.max(Math.abs(A[j] - B[j]), Math.abs(A[j + 1] - B[j + 1]), Math.abs(A[j + 2] - B[j + 2]));
      if (dd <= 50) continue;
      on[i] = 1; k++; s += dd; if (Math.hypot(i % W - cx, Math.floor(i / W) - cy) > rim) o++;
    }
    sum += s; cnt += k; best = Math.max(best, k / d0); outside = Math.max(outside, o / d0);
    if (k / d0 >= 20) ms += 4 * 1000 / 60;
    if (f === 12) {   // the longest side of the biggest single mark
      const st = [];
      for (let i = 0; i < on.length; i++) if (on[i] === 1) {
        let x0 = W, x1 = 0, y0 = H, y1 = 0; st.push(i); on[i] = 2;
        while (st.length) { const q = st.pop(), x = q % W, y = (q - x) / W; x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); for (const u of [q - 1, q + 1, q - W, q + W]) if (on[u] === 1) { on[u] = 2; st.push(u); } }
        mark = Math.max(mark, (Math.max(x1 - x0, y1 - y0) + 1) / dpr);
      }
    }
  }
  performance.now = rn;
  return { made, shows, px: Math.round(best), out: Math.round(outside), mark: Math.round(mark), diff: cnt ? Math.round(sum / cnt) : 0, ms: Math.round(ms), rim: Math.round(rim / dpr) };
};
async function biteChecks(dir) {
  const out = [], s = await serve({ root: dir });
  const g = await openGame(s.url, { viewport: { width: 375, height: 667 }, mobile: true, deviceScaleFactor: 2 }), p = g.page;
  const ready = () => p.waitForFunction(() => window.game && window.__qaBridge && window.__qaBridge.ready && window.game.state === GameState.MENU);
  const sv = await veteranSave(p, { runsPlayed: 6 });
  sv.selected = 'cyan'; for (const e of ['pixel_burst', 'neon_rose', 'violet_rift', 'pryzmat']) if (!sv.effects.owned.includes(e)) sv.effects.owned.push(e);
  await p.evaluate(x => localStorage.setItem('vectorHoleSave_v1', JSON.stringify(x)), sv); await p.reload(); await ready();
  const wear = async (id) => {   // the player's own way: Warsztat -> Efekty -> the item -> back to the menu
    await p.evaluate(() => { const G = window.game; G.running = false; G.openWarsztatScreen(); }); await p.click('#tabEffects'); await p.waitForTimeout(150);
    await p.locator(`#effectGrid [data-item="${id}"]`).click(); await p.waitForTimeout(250);
    return p.evaluate(() => [window.game.save.effects.selected, JSON.parse(localStorage.getItem(SAVE_SLOT)).effects.selected, SAVE_SLOT]);
  };
  const IDS = ['classic', 'pixel_burst', 'neon_rose', 'violet_rift', 'pryzmat'], R = {}, worn = {};
  for (const id of IDS) { worn[id] = await wear(id); for (const r of [18, 60, 150, 300]) (R[id] = R[id] || {})[r] = await p.evaluate(BITE, { r, n: r <= 60 ? 8 : 20 }); }
  // the panel's test mode has its own save slot: the same way there, in Arena and in a mission
  const test = {};
  await p.evaluate(tok => {
    localStorage.setItem('vectorHoleDevAccess_v1', tok); localStorage.setItem('vectorHoleDevState_v1', JSON.stringify({ sandbox: true, openMissions: true }));
  }, devCodeToken('dev'));
  const slotName = await p.evaluate(() => typeof DEV_SANDBOX_SAVE_KEY === 'undefined' ? '' : DEV_SANDBOX_SAVE_KEY);
  if (slotName) await p.evaluate(k => localStorage.setItem(k, localStorage.getItem('vectorHoleSave_v1')), slotName);
  await p.reload(); await ready();
  for (const id of ['pixel_burst', 'neon_rose']) { await p.reload(); await ready(); test[id] = { worn: await wear(id), arena: await p.evaluate(BITE, { r: 60 }), mission: await p.evaluate(BITE, { r: 60, mission: 'M01' }), big: await p.evaluate(BITE, { r: 150, mission: 'M01', n: 20 }) }; }
  fs.writeFileSync(path.join(DIR, 'bite.json'), JSON.stringify({ R, test, worn }, null, 1));
  const all = Object.entries(R).flatMap(([id, a]) => Object.entries(a).map(([r, v]) => [id, +r, v])), shaped = all.filter(q => q[0] !== 'classic');
  const line = (k) => IDS.map(id => id + ' ' + Object.values(R[id]).map(v => v[k]).join('/')).join(', ');
  out.push(report('FX-13 ZALOZ in Warsztat saves the Efekt and the round wears it (every bite, size 0 too, makes its shapes)', IDS.every(id => worn[id][0] === id && worn[id][1] === id) && shaped.every(q => q[2].made >= 6), line('made')));
  out.push(report('FX-13 in a real round your bite is seen for at least 0.4 s (r 18 / 60 / 150 / 300; 375x667)', all.every(q => q[2].ms >= 400), 'ms: ' + line('ms')));
  out.push(report('FX-13 and is big enough: a single mark of at least 12 screen px, together 150 px² (Klasyczny 6 px, 25 px²)', all.every(q => q[0] === 'classic' ? q[2].mark >= 6 && q[2].px >= 25 : q[2].mark >= 12 && q[2].px >= 150), 'mark px: ' + line('mark') + ' | px²: ' + line('px')));
  out.push(report('FX-13 and stands out: 80 of 255 or more from what is under it; the four shapes also outside the rim (80 px²)', all.every(q => q[2].diff >= 70) && shaped.every(q => q[2].diff >= 80 && q[2].out >= 80), 'diff: ' + line('diff') + ' | outside px²: ' + line('out')));
  out.push(report('FX-13 the panel\'s test mode (its own save) and a mission show it too', ['pixel_burst', 'neon_rose'].every(id => { const t = test[id]; return t.worn[0] === id && t.worn[1] === id && t.worn[2] === slotName && [t.arena, t.mission, t.big].every(v => v.ms >= 400 && v.px >= 150); }), JSON.stringify(test)));
  out.push(report('FX-13 no runtime errors, no outside request', !g.errors.length && !g.external.length, g.errors.concat(g.external).slice(0, 2).join(' | ')));
  await g.browser.close(); s.server.close();
  return out;
}

export async function runFxRasterChecks(baseRoot) {
  fs.mkdirSync(DIR, { recursive: true });
  const dir = copyRoot(ROOT, 'cand'), baseDir = baseRoot ? copyRoot(path.resolve(baseRoot), 'base') : null, out = [];
  const parts = { module: () => moduleChecks(dir), color: () => colorChecks(dir), fallback: () => fallbackChecks(dir, baseDir), trail: () => trailChecks(dir), same: () => sameChecks(dir, baseDir), cache: () => cacheChecks(dir), finish: () => finishChecks(dir), icons: () => iconChecks(dir), vortex: () => vortexChecks(dir), big: () => bigChecks(dir), worst: () => worstChecks(dir), bite: () => biteChecks(dir), text: () => textChecks(dir), cost: () => costChecks(dir, baseDir) };
  for (const [k, fn] of Object.entries(parts)) if (want(k)) out.push(...await fn());
  return out;
}

if (isMain(import.meta.url)) {
  const res = await runFxRasterChecks(arg('base', ''));
  const failed = res.filter(r => !r.ok);
  console.log(`\n${res.length - failed.length}/${res.length} GG-FX-RASTER-01 checks passed`);
  process.exit(failed.length || !res.length ? 1 : 0);
}
