import streamDeck, {
  action, SingletonAction,
  type KeyAction, type WillAppearEvent, type WillDisappearEvent,
} from "@elgato/streamdeck";
import { health } from "../core/health.js";
import { renderKey } from "../core/render.js";

/** Guardado nas configuracoes globais (nao e segredo); editado na acao "Configurar". */
export type GlobalSettings = {
  expiryDate?: string;
  warnDays?: string | number;
};

const visible = new Map<string, KeyAction<Record<string, never>>>();
let current: GlobalSettings = {};

function daysLeft(date: string): number | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(date.trim());
  if (!m) return null;
  const end = new Date(+m[1], +m[2] - 1, +m[3], 23, 59, 59).getTime();
  return Math.ceil((end - Date.now()) / 86_400_000);
}

function draw(a: KeyAction<Record<string, never>>) {
  const name = "API Tuya";
  const icon = "bell";
  if (health.expired) return a.setImage(renderKey({ icon, look: "danger", name, sub: "Expirado" }));
  if (!current.expiryDate) return a.setImage(renderKey({ icon, look: "unknown", name, sub: "Informar data" }));
  const d = daysLeft(current.expiryDate);
  if (d === null) return a.setImage(renderKey({ icon, look: "error", name, sub: "Data invalida" }));
  if (d < 0) return a.setImage(renderKey({ icon, look: "danger", name, sub: "Expirado" }));
  const warnN = Number(current.warnDays);
  const warn = (Number.isFinite(warnN) && warnN > 0 ? warnN : 15) >= d;
  return a.setImage(renderKey({ icon, look: warn ? "warn" : "ok", name, sub: d === 1 ? "expira em 1 dia" : `expira em ${d} dias` }));
}

const redrawAll = () => visible.forEach((a) => void draw(a));
health.onChange(redrawAll);
setInterval(redrawAll, 60 * 60 * 1000);
streamDeck.settings.onDidReceiveGlobalSettings<GlobalSettings>((ev) => { current = ev.settings ?? {}; redrawAll(); });

@action({ UUID: "com.andre.homedeck.expiry" })
export class ApiExpiry extends SingletonAction {
  override async onWillAppear(ev: WillAppearEvent) {
    if (!ev.action.isKey()) return;
    current = await streamDeck.settings.getGlobalSettings<GlobalSettings>();
    visible.set(ev.action.id, ev.action as KeyAction<Record<string, never>>);
    await draw(ev.action as KeyAction<Record<string, never>>);
  }
  override onWillDisappear(ev: WillDisappearEvent) { visible.delete(ev.action.id); }
}
