import { colorsFor, esc, FONT, type Look } from "./render.js";

export type SlotView = { look: Look; label: string; value: string; sub?: string };

const W = 232, H = 50, GAP = 4;

/** Desenha ate 3 blocos lado a lado na Infobar do Stream Deck Neo (232 x 50 px). */
export function renderBar(slots: SlotView[]): string {
  const n = slots.length;
  const w = n ? (W - GAP * (n - 1)) / n : W;
  const blocks = slots.map((s, i) => {
    const c = colorsFor(s.look);
    const x = i * (w + GAP), cx = x + w / 2;
    const label = s.label.length > Math.floor(w / 5) ? s.label.slice(0, Math.floor(w / 5) - 1) + "…" : s.label;
    const valueSize = s.value.length > 8 ? 13 : s.value.length > 5 ? 16 : 20;
    const valueY = s.sub ? 32 : 36;
    return `<g><rect x="${x.toFixed(1)}" y="0" width="${w.toFixed(1)}" height="${H}" rx="6" fill="${c.bg}"/>`
      + `<text x="${cx.toFixed(1)}" y="12" text-anchor="middle" ${FONT} font-size="9" fill="${c.fg}" opacity="0.85">${esc(label)}</text>`
      + `<text x="${cx.toFixed(1)}" y="${valueY}" text-anchor="middle" ${FONT} font-size="${valueSize}" font-weight="700" fill="${c.fg}">${esc(s.value)}</text>`
      + (s.sub ? `<text x="${cx.toFixed(1)}" y="45" text-anchor="middle" ${FONT} font-size="8" fill="${c.fg}" opacity="0.9">${esc(s.sub)}</text>` : "")
      + `</g>`;
  }).join("");
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W * 2}" height="${H * 2}" viewBox="0 0 ${W} ${H}"><rect width="${W}" height="${H}" fill="#000"/>${blocks}</svg>`;
  return `data:image/svg+xml,${encodeURIComponent(svg)}`;
}
