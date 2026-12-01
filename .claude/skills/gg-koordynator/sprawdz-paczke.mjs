// gg-koordynator: checks an extracted graphics package from ChatGPT against spec.json
// before an executor touches it. Dev-only tool, no dependencies, never part of the game.
// Reads file headers (PNG IHDR/tRNS, WebP VP8/VP8L/VP8X, JPEG SOF) and, for PNG with
// alpha, decodes the pixels with node:zlib to check that the corners are transparent.
// Runs nothing from the package. Self-test: test-sprawdz-paczke.mjs next to this file.
// Usage: node sprawdz-paczke.mjs <extracted folder> <spec.json>   (exit 0 = PASS, 1 = FAIL)
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import zlib from 'node:zlib';

const IMAGE_EXT = new Set(['.png', '.webp', '.jpg', '.jpeg']);
const NAME_RE = /^[a-z0-9][a-z0-9_-]*\.[a-z0-9]+$/;

/** Format, size and alpha from the first bytes of an image; null when unrecognised. */
export function probeImage(buf) {
  if (buf.length >= 33 && buf.readUInt32BE(0) === 0x89504e47 && buf.toString('ascii', 12, 16) === 'IHDR') {
    const colorType = buf[25];
    let alpha = colorType === 4 || colorType === 6;
    if (!alpha) {
      for (let p = 8; p + 8 <= buf.length;) {
        const len = buf.readUInt32BE(p), type = buf.toString('ascii', p + 4, p + 8);
        if (type === 'tRNS') { alpha = true; break; }
        if (type === 'IDAT' || type === 'IEND') break;
        p += 12 + len;
      }
    }
    return { format: 'png', w: buf.readUInt32BE(16), h: buf.readUInt32BE(20), alpha };
  }
  if (buf.length >= 30 && buf.toString('ascii', 0, 4) === 'RIFF' && buf.toString('ascii', 8, 12) === 'WEBP') {
    const chunk = buf.toString('ascii', 12, 16);
    if (chunk === 'VP8X') return { format: 'webp', alpha: (buf[20] & 0x10) !== 0, w: buf.readUIntLE(24, 3) + 1, h: buf.readUIntLE(27, 3) + 1 };
    if (chunk === 'VP8L') {
      const b = buf.readUInt32LE(21);
      return { format: 'webp', w: (b & 0x3fff) + 1, h: ((b >>> 14) & 0x3fff) + 1, alpha: ((b >>> 28) & 1) === 1 };
    }
    if (chunk === 'VP8 ') return { format: 'webp', w: buf.readUInt16LE(26) & 0x3fff, h: buf.readUInt16LE(28) & 0x3fff, alpha: false };
    return null;
  }
  if (buf.length >= 4 && buf[0] === 0xff && buf[1] === 0xd8) {
    for (let p = 2; p + 9 < buf.length;) {
      if (buf[p] !== 0xff) { p++; continue; }
      const m = buf[p + 1];
      if (m >= 0xc0 && m <= 0xcf && m !== 0xc4 && m !== 0xc8 && m !== 0xcc) {
        return { format: 'jpg', h: buf.readUInt16BE(p + 5), w: buf.readUInt16BE(p + 7), alpha: false };
      }
      if (m === 0xd8 || m === 0x01 || (m >= 0xd0 && m <= 0xd7)) { p += 2; continue; }
      p += 2 + buf.readUInt16BE(p + 2);
    }
    return null;
  }
  return null;
}

/** PNG only: how many of the 4 corner 3x3 patches have any alpha > 16 (a "transparent"
 * image with a solid background has 4). null = unsupported type (not RGBA/GA 8/16-bit,
 * or interlaced) — the coordinator judges by eye; -1 = damaged pixel data (FAIL). */
export function pngOpaqueCorners(buf) {
  if (!(buf.length >= 33 && buf.readUInt32BE(0) === 0x89504e47)) return null;
  const w = buf.readUInt32BE(16), h = buf.readUInt32BE(20), depth = buf[24], ct = buf[25], interlace = buf[28];
  const channels = ct === 6 ? 4 : ct === 4 ? 2 : 0;
  if (!channels || (depth !== 8 && depth !== 16) || interlace !== 0 || w < 1 || h < 1 || w * h > 64e6) return null;
  const idat = [];
  for (let p = 8; p + 8 <= buf.length;) {
    const len = buf.readUInt32BE(p), type = buf.toString('ascii', p + 4, p + 8);
    if (type === 'IDAT') idat.push(buf.subarray(p + 8, p + 8 + len));
    if (type === 'IEND') break;
    p += 12 + len;
  }
  const bpp = channels * depth / 8, stride = w * bpp;
  let raw;
  try { raw = zlib.inflateSync(Buffer.concat(idat), { maxOutputLength: (stride + 1) * h + 1024 }); } catch { return -1; }
  if (raw.length < (stride + 1) * h) return -1;
  const out = Buffer.alloc(stride * h);
  for (let y = 0; y < h; y++) {
    const f = raw[y * (stride + 1)], src = y * (stride + 1) + 1, row = y * stride, prev = row - stride;
    for (let x = 0; x < stride; x++) {
      const a = x >= bpp ? out[row + x - bpp] : 0, b = y ? out[prev + x] : 0, c = x >= bpp && y ? out[prev + x - bpp] : 0;
      let pr;
      if (f === 0) pr = 0; else if (f === 1) pr = a; else if (f === 2) pr = b; else if (f === 3) pr = (a + b) >> 1;
      else if (f === 4) { const p0 = a + b - c, pa = Math.abs(p0 - a), pb = Math.abs(p0 - b), pc = Math.abs(p0 - c); pr = pa <= pb && pa <= pc ? a : pb <= pc ? b : c; }
      else return -1;
      out[row + x] = (raw[src + x] + pr) & 0xff;
    }
  }
  const alphaAt = (x, y) => out[y * stride + x * bpp + (channels - 1) * (depth / 8)];
  const n = Math.min(3, w, h);
  let opaque = 0;
  for (const [cx, cy] of [[0, 0], [w - n, 0], [0, h - n], [w - n, h - n]]) {
    let hit = false;
    for (let y = cy; y < cy + n && !hit; y++) for (let x = cx; x < cx + n; x++) if (alphaAt(x, y) > 16) { hit = true; break; }
    if (hit) opaque++;
  }
  return opaque;
}

function parseRatio(r) {
  if (!r) return null;
  const m = /^(\d+(?:\.\d+)?):(\d+(?:\.\d+)?)$/.exec(String(r));
  return m ? Number(m[1]) / Number(m[2]) : null;
}

/** Returns { ok, rows, problems } for a folder and a spec object. */
export function checkPackage(dir, spec) {
  const problems = [];
  const rows = [];
  const entries = fs.readdirSync(dir, { withFileTypes: true });
  const images = [];
  for (const e of entries) {
    const full = path.join(dir, e.name);
    const st = fs.lstatSync(full);
    if (st.isSymbolicLink()) { problems.push(`${e.name}: dowiązanie symboliczne — niedozwolone`); continue; }
    if (st.isDirectory()) { problems.push(`${e.name}/: podfolder w paczce — pliki mają leżeć płasko`); continue; }
    if (e.name === spec.manifest) continue;
    const ext = path.extname(e.name).toLowerCase();
    if (!IMAGE_EXT.has(ext)) { problems.push(`${e.name}: niespodziewany plik (nie obraz, nie manifest)`); continue; }
    images.push(e.name);
  }
  if (spec.manifest && !entries.some(e => e.name === spec.manifest)) problems.push(`brak manifestu ${spec.manifest}`);
  const want = Array.isArray(spec.pliki) && spec.pliki.length ? spec.pliki : null;
  if (want) {
    for (const n of want) if (!images.includes(n)) problems.push(`${n}: brak w paczce`);
    for (const n of images) if (!want.includes(n)) problems.push(`${n}: nie ma go w specyfikacji`);
  }
  if (Number.isInteger(spec.liczba) && images.length !== spec.liczba) problems.push(`liczba obrazów ${images.length}, oczekiwano ${spec.liczba}`);
  if (!images.length) problems.push('brak obrazów');
  const ratio = parseRatio(spec.proporcja);
  const tol = spec.tolerancjaProporcji ?? 0.02;
  const formats = (spec.formaty || ['png', 'webp']).map(f => f.toLowerCase().replace('jpeg', 'jpg'));
  for (const n of images.sort()) {
    const full = path.join(dir, n);
    const head = fs.readFileSync(full); // whole file: tRNS / SOF may sit after large metadata chunks
    const size = head.length;
    const info = probeImage(head);
    const issues = [];
    const notes = []; // need a look, not a ChatGPT correction: never fail the package
    if (!NAME_RE.test(n)) issues.push('nazwa: tylko a-z 0-9 - _');
    if (!info) issues.push('nierozpoznany format / uszkodzony nagłówek');
    else {
      const extFmt = path.extname(n).toLowerCase().slice(1).replace('jpeg', 'jpg');
      if (extFmt !== info.format) issues.push(`rozszerzenie .${extFmt}, a zawartość ${info.format}`);
      if (!formats.includes(info.format)) issues.push(`format ${info.format}, dozwolone ${formats.join('/')}`);
      if (spec.alfa === true && !info.alpha) issues.push('brak kanału alfa');
      if (spec.alfa === true && info.alpha && spec.przezroczysteRogi !== false && info.format === 'png') {
        const oc = pngOpaqueCorners(head);
        if (oc === null) notes.push('narożników nie sprawdzono (PNG paletowy, z przeplotem lub nietypowy) — obejrzyj');
        else if (oc === -1) issues.push('uszkodzone dane obrazu (nie da się odczytać pikseli)');
        else if (oc > 0) issues.push(`nieprzezroczyste narożniki ${oc}/4 — możliwe pełne tło`);
      }
      if (spec.alfa === false && info.alpha) issues.push('ma kanał alfa, a tło ma być pełne');
      if (spec.minBok && Math.min(info.w, info.h) < spec.minBok) issues.push(`krótszy bok ${Math.min(info.w, info.h)} < ${spec.minBok}`);
      if (ratio && Math.abs(info.w / info.h - ratio) / ratio > tol) issues.push(`proporcje ${info.w}×${info.h}, oczekiwano ${spec.proporcja}`);
    }
    const kb = Math.round(size / 1024);
    if (spec.maxKB && kb > spec.maxKB) issues.push(`${kb} KB > ${spec.maxKB} KB`);
    rows.push({ plik: n, format: info?.format ?? '?', wymiary: info ? `${info.w}×${info.h}` : '?', alfa: info ? (info.alpha ? 'tak' : 'nie') : '?', kb, wynik: issues.length ? 'FAIL' : notes.length ? 'DO OBEJRZENIA' : 'PASS', uwagi: issues.concat(notes).join('; ') });
    for (const i of issues) problems.push(`${n}: ${i}`);
  }
  return { ok: problems.length === 0, rows, problems };
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
  const [dir, specPath] = process.argv.slice(2);
  if (!dir || !specPath) { console.error('Użycie: node sprawdz-paczke.mjs <folder paczki> <spec.json>'); process.exit(2); }
  const spec = JSON.parse(fs.readFileSync(specPath, 'utf8'));
  const res = checkPackage(dir, spec);
  console.log('| plik | format | wymiary | alfa | KB | wynik | uwagi |\n|---|---|---|---|---|---|---|');
  for (const r of res.rows) console.log(`| ${r.plik} | ${r.format} | ${r.wymiary} | ${r.alfa} | ${r.kb} | ${r.wynik} | ${r.uwagi} |`);
  const general = res.problems.filter(p => !res.rows.some(r => r.uwagi.split('; ').some(i => p === `${r.plik}: ${i}`)));
  for (const p of general) console.log('- ' + p);
  const look = res.rows.filter(r => r.wynik === 'DO OBEJRZENIA').length;
  console.log(`\nPACZKA: ${res.ok ? 'PASS' : 'FAIL'} (${res.rows.length} obrazów, ${res.problems.length} problemów, ${look} DO OBEJRZENIA)`);
  process.exit(res.ok ? 0 : 1);
}
