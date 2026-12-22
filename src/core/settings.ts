import streamDeck from "@elgato/streamdeck";

/** Configuracoes globais (nao sao segredos); editadas na acao "Configurar". */
export type GlobalSettings = {
  expiryDate?: string;
  warnDays?: string | number;
  /** "auto" (segue o Stream Deck), "en" ou "pt". */
  language?: string;
  /** Intervalo da consulta de estado, em minutos. */
  pollMinutes?: string | number;
  /** Cores das teclas (#rrggbb); vazio = padrao. */
  colorOn?: string;
  colorOff?: string;
  colorBg?: string;
};

export const settings: GlobalSettings = {};
const listeners = new Set<() => void>();

export const onGlobal = (fn: () => void) => { listeners.add(fn); return () => listeners.delete(fn); };

function apply(s: GlobalSettings | undefined) {
  for (const k of Object.keys(settings)) delete (settings as any)[k];
  Object.assign(settings, s ?? {});
  listeners.forEach((l) => l());
}

/** Minutos entre consultas (padrao 10, minimo 5: a cota gratuita e de ~26 mil chamadas/mes). */
export function pollMinutes(): number {
  const n = Number(settings.pollMinutes);
  return Number.isFinite(n) && n > 0 ? Math.min(Math.max(n, 5), 120) : 10;
}

export async function saveGlobal(patch: GlobalSettings) {
  const next = { ...settings, ...patch };
  await streamDeck.settings.setGlobalSettings(next);
  apply(next);
}

/** Chamar depois de `streamDeck.connect()`. */
export async function initSettings() {
  streamDeck.settings.onDidReceiveGlobalSettings<GlobalSettings>((ev) => apply(ev.settings));
  apply(await streamDeck.settings.getGlobalSettings<GlobalSettings>());
}
