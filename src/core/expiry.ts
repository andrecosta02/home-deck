import { health } from "./health.js";
import { t } from "./i18n.js";
import type { Look } from "./render.js";
import { settings } from "./settings.js";

function daysLeft(date: string): number | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(date.trim());
  if (!m) return null;
  const end = new Date(+m[1], +m[2] - 1, +m[3], 23, 59, 59).getTime();
  return Math.ceil((end - Date.now()) / 86_400_000);
}

/** Situacao da validade da API: aparencia, texto da tecla e dias restantes (se houver). */
export function expiryInfo(): { look: Look; sub: string; days: number | null } {
  if (health.expired) return { look: "danger", sub: t("expired"), days: null };
  if (!settings.expiryDate) return { look: "unknown", sub: t("setDate"), days: null };
  const d = daysLeft(settings.expiryDate);
  if (d === null) return { look: "error", sub: t("badDate"), days: null };
  if (d < 0) return { look: "danger", sub: t("expired"), days: d };
  const warnN = Number(settings.warnDays);
  const warn = (Number.isFinite(warnN) && warnN > 0 ? warnN : 15) >= d;
  return { look: warn ? "warn" : "ok", sub: d === 1 ? t("daysLeft1") : t("daysLeftN", { n: d }), days: d };
}
