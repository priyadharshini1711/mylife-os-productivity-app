/** Draws the app icons with no image dependencies: a rounded square with a check mark, as supersampled PNGs. */
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { deflateSync } from 'node:zlib';

const BG = [15, 118, 110];
const FG = [255, 255, 255];
const out = join(process.cwd(), 'public', 'icons');
mkdirSync(out, { recursive: true });

const crcTable = Array.from({ length: 256 }, (_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});
function crc(buf) { let c = 0xffffffff; for (const b of buf) c = crcTable[(c ^ b) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; }
function chunk(type, data) {
  const len = Buffer.alloc(4); len.writeUInt32BE(data.length);
  const td = Buffer.concat([Buffer.from(type), data]);
  const c = Buffer.alloc(4); c.writeUInt32BE(crc(td));
  return Buffer.concat([len, td, c]);
}
function png(size, pixel) {
  const raw = Buffer.alloc((size * 4 + 1) * size);
  for (let y = 0; y < size; y++) {
    const row = y * (size * 4 + 1);
    for (let x = 0; x < size; x++) raw.set(pixel(x, y), row + 1 + x * 4);
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0); ihdr.writeUInt32BE(size, 4); ihdr[8] = 8; ihdr[9] = 6;
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ihdr), chunk('IDAT', deflateSync(raw)), chunk('IEND', Buffer.alloc(0))]);
}
function segDist(px, py, ax, ay, bx, by) {
  const dx = bx - ax, dy = by - ay;
  const t = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / (dx * dx + dy * dy)));
  return Math.hypot(px - ax - t * dx, py - ay - t * dy);
}
function icon(size, { radius, scale, opaque }) {
  const samples = 4;
  return png(size, (x, y) => {
    let cover = 0, mark = 0;
    for (let i = 0; i < samples; i++) for (let j = 0; j < samples; j++) {
      const u = (x + (i + 0.5) / samples) / size, v = (y + (j + 0.5) / samples) / size;
      const qx = Math.abs(u - 0.5) - (0.5 - radius), qy = Math.abs(v - 0.5) - (0.5 - radius);
      const inside = Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) <= radius;
      if (inside || opaque) cover++;
      const cu = 0.5 + (u - 0.5) / scale, cv = 0.5 + (v - 0.5) / scale;
      const d = Math.min(segDist(cu, cv, 0.27, 0.52, 0.43, 0.68), segDist(cu, cv, 0.43, 0.68, 0.74, 0.33));
      if (d <= 0.055 && (inside || opaque)) mark++;
    }
    const n = samples * samples, m = mark / n;
    const mix = BG.map((b, i) => Math.round(b * (1 - m) + FG[i] * m));
    return [...mix, Math.round((cover / n) * 255)];
  });
}
writeFileSync(join(out, 'icon-192.png'), icon(192, { radius: 0.22, scale: 1 }));
writeFileSync(join(out, 'icon-512.png'), icon(512, { radius: 0.22, scale: 1 }));
writeFileSync(join(out, 'maskable-512.png'), icon(512, { radius: 0, scale: 0.72, opaque: true }));
writeFileSync(join(out, 'apple-touch-icon.png'), icon(180, { radius: 0, scale: 0.9, opaque: true }));
writeFileSync(join(out, 'icon.svg'), '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><rect width="100" height="100" rx="22" fill="#0f766e"/><path d="M27 52 43 68 74 33" fill="none" stroke="#fff" stroke-width="11" stroke-linecap="round" stroke-linejoin="round"/></svg>');
console.log('Icons written to public/icons');
