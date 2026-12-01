// Self-test of sprawdz-paczke.mjs on synthetic images (no dependencies, no browser).
// Builds packages in a fresh OS temp folder, checks the expected PASS/FAIL reasons,
// and removes only that folder. Usage: node test-sprawdz-paczke.mjs  (exit 0 = PASS)
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import zlib from 'node:zlib';
import { checkPackage, probeImage, pngOpaqueCorners } from './sprawdz-paczke.mjs';

function crc32(buf) { let c, crc = 0xffffffff; for (const b of buf) { c = (crc ^ b) & 0xff; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; crc = (crc >>> 8) ^ c; } return (crc ^ 0xffffffff) >>> 0; }
function chunk(type, data) { const len = Buffer.alloc(4); len.writeUInt32BE(data.length); const td = Buffer.concat([Buffer.from(type, 'ascii'), data]); const crc = Buffer.alloc(4); crc.writeUInt32BE(crc32(td)); return Buffer.concat([len, td, crc]); }
/** PNG; `fill(x, y)` -> [r,g,b,a] for RGBA, rows written with filter `filter` (0 = None, 1 = Sub). */
function png(w, h, colorType, { fill = () => [0, 0, 0, 0], filter = 0, extra = [] } = {}) {
  const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(w, 0); ihdr.writeUInt32BE(h, 4); ihdr[8] = 8; ihdr[9] = colorType;
  const bpp = colorType === 6 ? 4 : 3, stride = w * bpp, raw = Buffer.alloc((stride + 1) * h);
  for (let y = 0; y < h; y++) {
    const row = Buffer.alloc(stride);
    for (let x = 0; x < w; x++) fill(x, y).slice(0, bpp).forEach((v, i) => { row[x * bpp + i] = v; });
    raw[y * (stride + 1)] = filter;
    for (let i = 0; i < stride; i++) raw[y * (stride + 1) + 1 + i] = filter === 1 ? (row[i] - (i >= bpp ? row[i - bpp] : 0)) & 0xff : row[i];
  }
  return Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), chunk('IHDR', ihdr), ...extra, chunk('IDAT', zlib.deflateSync(raw)), chunk('IEND', Buffer.alloc(0))]);
}
function webpVP8X(w, h, alpha) { const b = Buffer.alloc(30); b.write('RIFF', 0); b.writeUInt32LE(22, 4); b.write('WEBP', 8); b.write('VP8X', 12); b.writeUInt32LE(10, 16); b[20] = alpha ? 0x10 : 0; b.writeUIntLE(w - 1, 24, 3); b.writeUIntLE(h - 1, 27, 3); return b; }
function webpVP8L(w, h, alpha) { const b = Buffer.alloc(30); b.write('RIFF', 0); b.write('WEBP', 8); b.write('VP8L', 12); b[20] = 0x2f; b.writeUInt32LE(((w - 1) & 0x3fff) | (((h - 1) & 0x3fff) << 14) | ((alpha ? 1 : 0) << 28), 21); return b; }
function webpVP8(w, h) { const b = Buffer.alloc(30); b.write('RIFF', 0); b.write('WEBP', 8); b.write('VP8 ', 12); b.writeUInt16LE(w, 26); b.writeUInt16LE(h, 28); return b; }
function jpeg(w, h, appSegments = []) {
  const parts = [Buffer.from([0xff, 0xd8])];
  for (const n of appSegments) { const seg = Buffer.alloc(4 + n); seg[0] = 0xff; seg[1] = 0xe1; seg.writeUInt16BE(n + 2, 2); parts.push(seg); }
  const sof = Buffer.from([0xff, 0xc0, 0x00, 0x11, 0x08, 0, 0, 0, 0, 0x03, 1, 0x22, 0, 2, 0x11, 1, 3, 0x11, 1]); sof.writeUInt16BE(h, 5); sof.writeUInt16BE(w, 7);
  parts.push(sof, Buffer.from([0xff, 0xd9]));
  return Buffer.concat(parts);
}

let fails = 0;
const expect = (name, cond, detail) => { console.log(`${cond ? 'PASS' : 'FAIL'}  ${name}${!cond && detail ? '  — ' + detail : ''}`); if (!cond) fails++; };
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

// Header probes
expect('probe PNG RGBA', same(probeImage(png(4, 4, 6)), { format: 'png', w: 4, h: 4, alpha: true }));
expect('probe PNG RGB', probeImage(png(8, 6, 2)).alpha === false);
expect('probe PNG RGB + tRNS = alpha', probeImage(png(4, 4, 2, { extra: [chunk('tRNS', Buffer.alloc(6))] })).alpha === true);
expect('probe PNG RGB + tRNS after a 70 KB iTXt = alpha', probeImage(png(4, 4, 2, { extra: [chunk('iTXt', Buffer.alloc(70000)), chunk('tRNS', Buffer.alloc(6))] })).alpha === true);
expect('probe WebP VP8X alpha', same(probeImage(webpVP8X(1024, 768, true)), { format: 'webp', alpha: true, w: 1024, h: 768 }));
expect('probe WebP VP8L alpha', same(probeImage(webpVP8L(1024, 512, true)), { format: 'webp', w: 1024, h: 512, alpha: true }));
expect('probe WebP VP8 (lossy, no alpha)', same(probeImage(webpVP8(640, 480)), { format: 'webp', w: 640, h: 480, alpha: false }));
expect('probe JPEG', same(probeImage(jpeg(768, 512)), { format: 'jpg', h: 512, w: 768, alpha: false }));
const bigJpeg = jpeg(800, 600, [40000, 40000]);
expect('probe JPEG with SOF after 2 x 40 KB APP1 (offset > 64 KiB)', bigJpeg.indexOf(Buffer.from([0xff, 0xc0])) > 65536 && same(probeImage(bigJpeg), { format: 'jpg', h: 600, w: 800, alpha: false }));
expect('probe garbage = null', probeImage(Buffer.from('not an image at all, really not')) === null);

// Corner transparency (pixel decode)
const disc = (w) => (x, y) => ((x - w / 2) ** 2 + (y - w / 2) ** 2 < (w / 3) ** 2 ? [255, 0, 0, 255] : [0, 0, 0, 0]);
expect('corners: transparent disc = 0', pngOpaqueCorners(png(32, 32, 6, { fill: disc(32) })) === 0);
expect('corners: solid background = 4', pngOpaqueCorners(png(32, 32, 6, { fill: () => [10, 10, 10, 255] })) === 4);
expect('corners: solid background, Sub filter = 4', pngOpaqueCorners(png(32, 32, 6, { fill: () => [10, 10, 10, 255], filter: 1 })) === 4);
expect('corners: one opaque corner = 1', pngOpaqueCorners(png(32, 32, 6, { fill: (x, y) => (x < 2 && y < 2 ? [0, 0, 0, 255] : [0, 0, 0, 0]) })) === 1);
expect('corners: RGB PNG not checked = null', pngOpaqueCorners(png(8, 8, 2)) === null);

// Packages
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'gg-paczka-'));
try {
  const spec = { pliki: ['wir-01.png', 'wir-02.png'], formaty: ['png'], alfa: true, proporcja: '1:1', minBok: 64, maxKB: 4096, manifest: 'manifest.txt' };
  const good = path.join(tmp, 'good'); fs.mkdirSync(good);
  fs.writeFileSync(path.join(good, 'wir-01.png'), png(64, 64, 6, { fill: disc(64) }));
  fs.writeFileSync(path.join(good, 'wir-02.png'), png(65, 64, 6, { fill: disc(64) }));
  fs.writeFileSync(path.join(good, 'manifest.txt'), 'wir-01.png - wir - 64\n');
  const g = checkPackage(good, spec);
  expect('good package PASS', g.ok, g.problems.join(' | '));

  const bad = path.join(tmp, 'bad'); fs.mkdirSync(path.join(bad, 'sub'), { recursive: true });
  fs.writeFileSync(path.join(bad, 'wir-01.png'), png(64, 64, 2));                                       // no alpha
  fs.writeFileSync(path.join(bad, 'wir-02.png'), png(64, 64, 6, { fill: () => [20, 20, 20, 255] }));   // RGBA, solid background
  fs.writeFileSync(path.join(bad, 'Wir 03.png'), png(32, 64, 6));                                       // bad name, not in spec, ratio, size
  fs.writeFileSync(path.join(bad, 'fake.png'), webpVP8X(64, 64, true));                                 // webp disguised as png
  fs.writeFileSync(path.join(bad, 'run.ps1'), 'Write-Host hi');                                         // unexpected file
  const b = checkPackage(bad, spec);
  const has = (s) => b.problems.some(p => p.includes(s));
  expect('bad package FAIL', !b.ok);
  for (const [what, s] of [['no alpha', 'wir-01.png: brak kanału alfa'], ['solid background', 'wir-02.png: nieprzezroczyste narożniki 4/4'],
    ['missing manifest', 'brak manifestu'], ['subfolder', 'sub/: podfolder'], ['unexpected file', 'run.ps1: niespodziewany'],
    ['bad name', 'Wir 03.png: nazwa'], ['ratio', 'proporcje 32×64'], ['min side', 'krótszy bok 32'],
    ['extension mismatch', 'fake.png: rozszerzenie .png, a zawartość webp'], ['not in spec', 'fake.png: nie ma go w specyfikacji']]) expect('bad package: ' + what, has(s), b.problems.join(' | '));
  // A palette PNG with tRNS: alpha yes, corners not decodable -> DO OBEJRZENIA, package still PASS.
  const pal = path.join(tmp, 'pal'); fs.mkdirSync(pal);
  const palPng = png(64, 64, 2, { extra: [chunk('tRNS', Buffer.alloc(6))] }); palPng[25] = 3; // colour type 3 (palette), header only
  fs.writeFileSync(path.join(pal, 'wir-01.png'), palPng);
  const pr = checkPackage(pal, { formaty: ['png'], alfa: true, liczba: 1 });
  expect('palette PNG: DO OBEJRZENIA, not FAIL', pr.ok && pr.rows[0].wynik === 'DO OBEJRZENIA', JSON.stringify(pr));
  // A truncated RGBA PNG: damaged pixel data must FAIL, never hide as DO OBEJRZENIA.
  const cut = path.join(tmp, 'cut'); fs.mkdirSync(cut);
  const full = png(64, 64, 6, { fill: () => [9, 9, 9, 255] });
  const idatAt = full.indexOf(Buffer.from('IDAT', 'ascii')) - 4, idatLen = full.readUInt32BE(idatAt);
  const truncated = Buffer.concat([full.subarray(0, idatAt), chunk('IDAT', full.subarray(idatAt + 8, idatAt + 8 + (idatLen >> 1))), chunk('IEND', Buffer.alloc(0))]);
  expect('corners: truncated IDAT = -1 (damaged)', pngOpaqueCorners(truncated) === -1);
  fs.writeFileSync(path.join(cut, 'wir-01.png'), truncated);
  const cr = checkPackage(cut, { formaty: ['png'], alfa: true, liczba: 1 });
  expect('truncated PNG: package FAIL (uszkodzone dane)', !cr.ok && cr.rows[0].wynik === 'FAIL' && cr.problems.some(p => p.includes('uszkodzone dane')), JSON.stringify(cr));
  const off = checkPackage(bad, { ...spec, przezroczysteRogi: false });
  expect('przezroczysteRogi:false skips the corner check', !off.problems.some(p => p.includes('narożniki')));
} finally {
  fs.rmSync(tmp, { recursive: true, force: true });
}

console.log(`\n${fails ? 'FAIL' : 'PASS'}: sprawdz-paczke self-test, ${fails} failures`);
process.exit(fails ? 1 : 0);
