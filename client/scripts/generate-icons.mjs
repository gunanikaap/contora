// Procedural PNG generator for the PWA icon set.
//
// Pure-Node — uses only `zlib` for IDAT compression. No sharp/canvas.
// Writes the icons under `client/public/icons/`. Re-run after editing the
// design constants below if the icon ever needs to change.
//
//   node client/scripts/generate-icons.mjs
//
// Design: cosmic background with a single cyan period — the wordmark detail
// from "CineVerse." cropped down to its punctuation. See the matching
// icon-source.svg in client/public/icons/ for the human-readable source.

import { deflateSync } from 'node:zlib';
import { writeFileSync, mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const BG = [0x0A, 0x0B, 0x14];   // --color-bg-deep
const FG = [0x6B, 0xE6, 0xD9];   // --color-cyan

// Two layouts. "any" is free to be off-center because it's never masked.
// "maskable" pulls the period closer to centre so Android's adaptive-icon
// circular crop (inner ~80% safe area) doesn't bite into it.
const LAYOUT_ANY = { cx: 0.62, cy: 0.66, r: 0.16 };
const LAYOUT_MASKABLE = { cx: 0.55, cy: 0.58, r: 0.14 };

const SSAA = 4; // 4× supersample then average for smooth circle edges.

const here = dirname(fileURLToPath(import.meta.url));
const outDir = join(here, '..', 'public', 'icons');
mkdirSync(outDir, { recursive: true });

const crcTable = (() => {
  const t = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    t[n] = c >>> 0;
  }
  return t;
})();

function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) c = crcTable[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

function chunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const typeBuf = Buffer.from(type, 'ascii');
  const crcBuf = Buffer.alloc(4);
  crcBuf.writeUInt32BE(crc32(Buffer.concat([typeBuf, data])), 0);
  return Buffer.concat([len, typeBuf, data, crcBuf]);
}

function encodePng(width, height, rgb) {
  const sig = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr.writeUInt8(8, 8);   // bit depth
  ihdr.writeUInt8(2, 9);   // colour type 2 = RGB (no alpha — bg is opaque)
  ihdr.writeUInt8(0, 10);  // compression
  ihdr.writeUInt8(0, 11);  // filter
  ihdr.writeUInt8(0, 12);  // interlace
  const rowBytes = width * 3;
  const filtered = Buffer.alloc(height * (rowBytes + 1));
  for (let y = 0; y < height; y++) {
    filtered[y * (rowBytes + 1)] = 0; // filter type "None"
    rgb.copy(filtered, y * (rowBytes + 1) + 1, y * rowBytes, (y + 1) * rowBytes);
  }
  const idat = deflateSync(filtered, { level: 9 });
  return Buffer.concat([
    sig,
    chunk('IHDR', ihdr),
    chunk('IDAT', idat),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

function renderIcon(size, layout) {
  const ss = size * SSAA;
  const cx = layout.cx * ss;
  const cy = layout.cy * ss;
  const radius = layout.r * ss;
  const r2 = radius * radius;

  // Render at 4× resolution as a binary mask, then downsample via box filter.
  // Cheap, but visually indistinguishable from proper analytic AA at this
  // size and pays for itself in simplicity.
  const ssBuf = Buffer.alloc(ss * ss * 3);
  for (let y = 0; y < ss; y++) {
    const dy = y - cy;
    const dy2 = dy * dy;
    for (let x = 0; x < ss; x++) {
      const dx = x - cx;
      const inside = dx * dx + dy2 <= r2;
      const c = inside ? FG : BG;
      const off = (y * ss + x) * 3;
      ssBuf[off] = c[0];
      ssBuf[off + 1] = c[1];
      ssBuf[off + 2] = c[2];
    }
  }

  const out = Buffer.alloc(size * size * 3);
  const n = SSAA * SSAA;
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      let r = 0, g = 0, b = 0;
      for (let dy = 0; dy < SSAA; dy++) {
        for (let dx = 0; dx < SSAA; dx++) {
          const off = ((y * SSAA + dy) * ss + (x * SSAA + dx)) * 3;
          r += ssBuf[off];
          g += ssBuf[off + 1];
          b += ssBuf[off + 2];
        }
      }
      const off = (y * size + x) * 3;
      out[off] = Math.round(r / n);
      out[off + 1] = Math.round(g / n);
      out[off + 2] = Math.round(b / n);
    }
  }
  return out;
}

const targets = [
  { name: 'icon-192.png',          size: 192, layout: LAYOUT_ANY },
  { name: 'icon-512.png',          size: 512, layout: LAYOUT_ANY },
  { name: 'icon-192-maskable.png', size: 192, layout: LAYOUT_MASKABLE },
  { name: 'icon-512-maskable.png', size: 512, layout: LAYOUT_MASKABLE },
  { name: 'icon-180.png',          size: 180, layout: LAYOUT_ANY },
];

for (const t of targets) {
  const rgb = renderIcon(t.size, t.layout);
  const png = encodePng(t.size, t.size, rgb);
  writeFileSync(join(outDir, t.name), png);
  console.log(`wrote ${t.name} (${png.length} bytes)`);
}
