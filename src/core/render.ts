import { ICONS } from "./icons.js";
import { settings } from "./settings.js";

export type Look = "on" | "off" | "idle" | "offline" | "error" | "unknown" | "busy" | "ok" | "warn" | "danger";

const COLORS: Record<Look, { bg: string; fg: string; icon: string }> = {
  on:      { bg: "#1f6f3a", fg: "#ffffff", icon: "●" },
  off:     { bg: "#2b2b2b", fg: "#c8c8c8", icon: "○" },
  idle:    { bg: "#2b2b2b", fg: "#c8c8c8", icon: "○" },
  offline: { bg: "#4a1d1d", fg: "#ffb3b3", icon: "⊘" },
  error:   { bg: "#7a4a00", fg: "#ffe0a3", icon: "!" },
  unknown: { bg: "#2b2b2b", fg: "#c8c8c8", icon: "?" },
  busy:    { bg: "#1d3a5c", fg: "#ffffff", icon: "…" },
  ok:      { bg: "#1f6f3a", fg: "#ffffff", icon: "✓" },
  warn:    { bg: "#8a6d00", fg: "#ffffff", icon: "!" },
  danger:  { bg: "#8a1c1c", fg: "#ffffff", icon: "✕" },
};

const HEX = /^#[0-9a-f]{6}$/i;
const lum = (hex: string) => { const n = parseInt(hex.slice(1), 16); return (0.299 * ((n >> 16) & 255) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255)) / 255; };

/** Aplica as cores escolhidas em Configurar (ligado / desligado / fundo neutro); o texto ajusta o contraste. */
export function colorsFor(look: Look) {
  const base = COLORS[look];
  const pick = look === "on" ? settings.colorOn : look === "off" ? settings.colorOff : look === "idle" || look === "unknown" ? settings.colorBg : undefined;
  if (!pick || !HEX.test(pick)) return base;
  return { ...base, bg: pick, fg: lum(pick) > 0.6 ? "#1a1a1a" : "#ffffff" };
}

export const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]!));

/** Quebra o nome em ate 2 linhas; se sobrar texto, termina com "…". */
function wrap(text: string, max = 12, lines = 2): { lines: string[]; cut: boolean } {
  const words = text.split(/\s+/).filter(Boolean), out: string[] = [];
  let cur = "", cut = false;
  for (let i = 0; i < words.length; i++) {
    const w = words[i];
    if ((cur + " " + w).trim().length <= max) { cur = (cur + " " + w).trim(); continue; }
    if (cur) out.push(cur);
    if (out.length >= lines) { cut = true; cur = ""; break; }
    cur = w.length > max ? w.slice(0, max) : w;
    if (w.length > max) cut = true;
  }
  if (cur && out.length < lines) out.push(cur); else if (cur) cut = true;
  if (cut && out.length) { const l = out[out.length - 1]; out[out.length - 1] = (l.length >= max ? l.slice(0, max - 1) : l) + "…"; }
  return { lines: out, cut };
}

export const FONT = `font-family="Segoe UI, sans-serif"`;

/** progress (0..1) desenha o anel de "segurar para acionar". */
export function renderKey(opts: { look: Look; name?: string; sub?: string; progress?: number; icon?: string; big?: string; subSize?: number }): string {
  const c = colorsFor(opts.look);
  const w = wrap(opts.name ?? "");
  const fs = Math.max(...w.lines.map((l) => l.length), 0) > 11 ? 14 : 16;
  const name = w.lines.map((l, i) =>
    `<text x="72" y="${92 + i * 18}" text-anchor="middle" ${FONT} font-size="${fs}" font-weight="600" fill="${c.fg}">${esc(l)}</text>`).join("");
  const sub = opts.sub
    ? `<text x="72" y="${opts.subSize && opts.subSize > 14 ? 136 : 134}" text-anchor="middle" ${FONT} font-size="${opts.subSize ?? 14}" fill="${c.fg}" opacity="0.9">${esc(opts.sub)}</text>` : "";
  const ring = opts.progress && opts.progress > 0
    ? `<circle cx="72" cy="72" r="64" fill="none" stroke="#fff" stroke-width="8" stroke-linecap="round" stroke-dasharray="${(2 * Math.PI * 64 * Math.min(opts.progress, 1)).toFixed(1)} 999" transform="rotate(-90 72 72)"/>` : "";
  const ic = opts.icon ? ICONS[opts.icon] : undefined;
  const glyph = opts.big
    ? `<text x="72" y="66" text-anchor="middle" ${FONT} font-size="${opts.big.length > 5 ? 34 : 44}" font-weight="700" fill="${c.fg}">${esc(opts.big)}</text>`
    : ic
    ? `<g transform="translate(42 10) scale(2.5)" fill="none" stroke="${c.fg}" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">${ic.svg}</g>`
    : `<text x="72" y="58" text-anchor="middle" ${FONT} font-size="44" fill="${c.fg}">${c.icon}</text>`;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="144" height="144" viewBox="0 0 144 144"><rect width="144" height="144" rx="14" fill="${c.bg}"/>${glyph}${name}${sub}${ring}</svg>`;
  return `data:image/svg+xml,${encodeURIComponent(svg)}`;
}
