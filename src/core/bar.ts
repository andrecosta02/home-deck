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
    const maxCh = Math.floor(w / 6.2);
    const label = s.label.length > maxCh ? s.label.slice(0, maxCh - 1) + "…" : s.label;
    const valueSize = s.sub ? (s.value.length > 7 ? 14 : 17) : s.value.length > 9 ? 15 : s.value.length > 6 ? 18 : 23;
    const valueY = s.sub ? 31 : 37;
    return `<g><rect x="${x.toFixed(1)}" y="0" width="${w.toFixed(1)}" height="${H}" rx="6" fill="${c.bg}"/>`
      + `<text x="${cx.toFixed(1)}" y="12" text-anchor="middle" ${FONT} font-size="11" font-weight="600" fill="${c.fg}" opacity="0.9">${esc(label)}</text>`
      + `<text x="${cx.toFixed(1)}" y="${valueY}" text-anchor="middle" ${FONT} font-size="${valueSize}" font-weight="700" fill="${c.fg}">${esc(s.value)}</text>`
      + (s.sub ? `<text x="${cx.toFixed(1)}" y="46" text-anchor="middle" ${FONT} font-size="10" fill="${c.fg}" opacity="0.95">${esc(s.sub)}</text>` : "")
      + `</g>`;
  }).join("");
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W * 2}" height="${H * 2}" viewBox="0 0 ${W} ${H}"><rect width="${W}" height="${H}" fill="#000"/>${blocks}</svg>`;
  return `data:image/svg+xml,${encodeURIComponent(svg)}`;
}
