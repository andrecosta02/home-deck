// Gera icones PNG simples (quadrado arredondado colorido com um glifo) sem dependencias.
import { deflateSync } from "node:zlib";
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const OUT = "com.andre.homedeck.sdPlugin/imgs";
mkdirSync(OUT, { recursive: true });

const crcT = new Int32Array(256).map((_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c; });
const crc = (b) => { let c = -1; for (const x of b) c = crcT[(c ^ x) & 255] ^ (c >>> 8); return (c ^ -1) >>> 0; };
const chunk = (t, d) => { const l = Buffer.alloc(4); l.writeUInt32BE(d.length); const td = Buffer.concat([Buffer.from(t), d]); const c = Buffer.alloc(4); c.writeUInt32BE(crc(td)); return Buffer.concat([l, td, c]); };

function png(size, bg, glyph) {
  const raw = Buffer.alloc((size * 4 + 1) * size);
  const r = size * 0.18, cx = size / 2, cy = size / 2;
  for (let y = 0; y < size; y++) {
    raw[y * (size * 4 + 1)] = 0;
    for (let x = 0; x < size; x++) {
      const i = y * (size * 4 + 1) + 1 + x * 4;
      const dx = Math.max(Math.abs(x - cx) - (cx - r), 0), dy = Math.max(Math.abs(y - cy) - (cy - r), 0);
      const inside = dx * dx + dy * dy <= r * r;
      const d = Math.hypot(x - cx, y - cy);
      const g = glyph === "ring" ? Math.abs(d - size * 0.26) < size * 0.07 : glyph === "dot" ? d < size * 0.2 : Math.abs(x - cx) < size * 0.06 && Math.abs(y - cy) < size * 0.26 || Math.abs(y - cy) < size * 0.06 && Math.abs(x - cx) < size * 0.26;
      const col = !inside ? [0, 0, 0, 0] : g ? [255, 255, 255, 255] : [...bg, 255];
      raw.set(col, i);
    }
  }
  const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(size, 0); ihdr.writeUInt32BE(size, 4); ihdr[8] = 8; ihdr[9] = 6;
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk("IHDR", ihdr), chunk("IDAT", deflateSync(raw)), chunk("IEND", Buffer.alloc(0))]);
}

const sets = {
  "plugin": [[31, 111, 58], "ring"],
  "category": [[31, 111, 58], "ring"],
  "tuya": [[31, 111, 58], "ring"],
  "voicemonkey": [[29, 58, 92], "dot"],
  "scene": [[90, 50, 140], "dot"],
  "setup": [[60, 60, 60], "plus"],
  "expiry": [[138, 109, 0], "plus"],
  "group": [[31, 111, 58], "plus"],
  "dimmer": [[170, 120, 20], "ring"],
  "sensor": [[20, 100, 120], "dot"],
  "infobar": [[40, 40, 40], "plus"],
};
for (const [name, [bg, glyph]] of Object.entries(sets)) {
  writeFileSync(join(OUT, `${name}.png`), png(name === "plugin" ? 256 : 72, bg, glyph));
  writeFileSync(join(OUT, `${name}@2x.png`), png(name === "plugin" ? 512 : 144, bg, glyph));
}
console.log("icones gerados em", OUT);
