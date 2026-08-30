// Generates the extension icons: a charcoal rounded tile with a white
// clock face. Dependency-free - writes PNGs by hand via node:zlib.
import { deflateSync } from 'node:zlib';
import { mkdir, writeFile } from 'node:fs/promises';

function crc32(buf) {
  let crc = 0xffffffff;
  for (const byte of buf) {
    crc ^= byte;
    for (let i = 0; i < 8; i++) crc = (crc >>> 1) ^ (0xedb88320 & -(crc & 1));
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function chunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length);
  const body = Buffer.concat([Buffer.from(type, 'ascii'), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(body));
  return Buffer.concat([len, body, crc]);
}

function encodePng(size, rgba) {
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0);
  ihdr.writeUInt32BE(size, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // color type RGBA
  const raw = Buffer.alloc(size * (size * 4 + 1));
  for (let y = 0; y < size; y++) {
    raw[y * (size * 4 + 1)] = 0; // filter: none
    rgba.copy(raw, y * (size * 4 + 1) + 1, y * size * 4, (y + 1) * size * 4);
  }
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', ihdr),
    chunk('IDAT', deflateSync(raw, { level: 9 })),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

// Signed-distance helpers; coordinates in pixels, positive distance = outside.
function sdRoundedSquare(x, y, half, radius) {
  const qx = Math.abs(x) - (half - radius);
  const qy = Math.abs(y) - (half - radius);
  const outside = Math.hypot(Math.max(qx, 0), Math.max(qy, 0));
  return outside + Math.min(Math.max(qx, qy), 0) - radius;
}

function sdSegment(px, py, ax, ay, bx, by) {
  const abx = bx - ax;
  const aby = by - ay;
  const t = Math.max(0, Math.min(1, ((px - ax) * abx + (py - ay) * aby) / (abx * abx + aby * aby)));
  return Math.hypot(px - (ax + t * abx), py - (ay + t * aby));
}

const smooth = (d) => Math.max(0, Math.min(1, 0.5 - d));

function drawIcon(size) {
  const rgba = Buffer.alloc(size * size * 4);
  const c = size / 2;
  const tileHalf = size * 0.5;
  const tileRadius = size * 0.22;
  const faceR = size * 0.32;
  const ring = Math.max(1, size * 0.055);
  const hand = Math.max(1, size * 0.05);
  // Hands at 10:10.
  const hourAngle = (-Math.PI / 2) - (2 * Math.PI) / 6; // 10 o'clock
  const minAngle = (-Math.PI / 2) + (2 * Math.PI) / 6; // 2 o'clock (10 past)
  const hourLen = faceR * 0.52;
  const minLen = faceR * 0.72;

  const tile = [0x2f, 0x34, 0x37]; // charcoal
  const white = [0xff, 0xff, 0xff];

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const px = x + 0.5 - c;
      const py = y + 0.5 - c;
      const tileAlpha = smooth(sdRoundedSquare(px, py, tileHalf, tileRadius));
      if (tileAlpha <= 0) continue;

      const dRing = Math.abs(Math.hypot(px, py) - faceR) - ring / 2;
      const dHour = sdSegment(px, py, 0, 0, Math.cos(hourAngle) * hourLen, Math.sin(hourAngle) * hourLen) - hand / 2;
      const dMin = sdSegment(px, py, 0, 0, Math.cos(minAngle) * minLen, Math.sin(minAngle) * minLen) - hand / 2;
      const clockAlpha = Math.max(smooth(dRing), smooth(dHour), smooth(dMin));

      const i = (y * size + x) * 4;
      for (let ch = 0; ch < 3; ch++) {
        rgba[i + ch] = Math.round(tile[ch] + (white[ch] - tile[ch]) * clockAlpha);
      }
      rgba[i + 3] = Math.round(255 * tileAlpha);
    }
  }
  return rgba;
}

await mkdir('icons', { recursive: true });
for (const size of [16, 32, 48, 128]) {
  await writeFile(`icons/icon${size}.png`, encodePng(size, drawIcon(size)));
  console.log(`icons/icon${size}.png`);
}
