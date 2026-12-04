const fs = require("fs");
const path = require("path");
const zlib = require("zlib");

const BACK = [[600, 10], [270, 950], [935, 950]];
const FRONT = [[300, 320], [0, 950], [600, 950]];
const BOX = { x: 0, y: 10, w: 935, h: 940 };
const GAP = 55;
const FILL = 0.86;
const SAMPLES = 6;

const side = ([ax, ay], [bx, by], [px, py]) => (bx - ax) * (py - ay) - (by - ay) * (px - ax);
const inside = (tri, p) => {
  const d = [side(tri[0], tri[1], p), side(tri[1], tri[2], p), side(tri[2], tri[0], p)];
  return d.every(v => v >= 0) || d.every(v => v <= 0);
};
const segment = ([ax, ay], [bx, by], [px, py]) => {
  const t = Math.max(0, Math.min(1, ((px - ax) * (bx - ax) + (py - ay) * (by - ay)) / ((bx - ax) ** 2 + (by - ay) ** 2)));
  return Math.hypot(px - (ax + t * (bx - ax)), py - (ay + t * (by - ay)));
};
const distance = (tri, p) => Math.min(segment(tri[0], tri[1], p), segment(tri[1], tri[2], p), segment(tri[2], tri[0], p));
const covered = p => inside(FRONT, p) || (inside(BACK, p) && distance(FRONT, p) > GAP);

const render = size => {
  const scale = (size * FILL) / Math.max(BOX.w, BOX.h);
  const ox = (size - BOX.w * scale) / 2 - BOX.x * scale;
  const oy = (size - BOX.h * scale) / 2 - BOX.y * scale;
  const rows = [];
  for (let y = 0; y < size; y++) {
    const row = Buffer.alloc(1 + size * 4);
    for (let x = 0; x < size; x++) {
      let hits = 0;
      for (let sy = 0; sy < SAMPLES; sy++) {
        for (let sx = 0; sx < SAMPLES; sx++) {
          const px = (x + (sx + 0.5) / SAMPLES - ox) / scale;
          const py = (y + (sy + 0.5) / SAMPLES - oy) / scale;
          if (covered([px, py])) hits++;
        }
      }
      row[1 + x * 4 + 3] = Math.round((255 * hits) / (SAMPLES * SAMPLES));
    }
    rows.push(row);
  }
  return Buffer.concat(rows);
};

const chunk = (type, data) => {
  const head = Buffer.alloc(8);
  head.writeUInt32BE(data.length, 0);
  head.write(type, 4, "ascii");
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(zlib.crc32(Buffer.concat([head.subarray(4), data])), 0);
  return Buffer.concat([head, data, crc]);
};

const png = size => {
  const header = Buffer.alloc(13);
  header.writeUInt32BE(size, 0);
  header.writeUInt32BE(size, 4);
  header.set([8, 6, 0, 0, 0], 8);
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk("IHDR", header),
    chunk("IDAT", zlib.deflateSync(render(size))),
    chunk("IEND", Buffer.alloc(0)),
  ]);
};

const out = path.join(__dirname, "..", "build");
fs.writeFileSync(path.join(out, "trayTemplate.png"), png(18));
fs.writeFileSync(path.join(out, "trayTemplate@2x.png"), png(36));
