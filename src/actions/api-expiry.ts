import {
  action, SingletonAction,
  type KeyAction, type SendToPluginEvent, type WillAppearEvent, type WillDisappearEvent,
} from "@elgato/streamdeck";
import { health } from "../core/health.js";
import { onLangChange, t } from "../core/i18n.js";
import { handlePi } from "../core/pi.js";
import { renderKey } from "../core/render.js";
import { onGlobal, settings } from "../core/settings.js";

type K = KeyAction<Record<string, never>>;
const visible = new Map<string, K>();

function daysLeft(date: string): number | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(date.trim());
  if (!m) return null;
  const end = new Date(+m[1], +m[2] - 1, +m[3], 23, 59, 59).getTime();
  return Math.ceil((end - Date.now()) / 86_400_000);
}

function draw(a: K) {
  const name = t("apiName");
  const icon = "bell";
  if (health.expired) return a.setImage(renderKey({ icon, look: "danger", name, sub: t("expired") }));
  if (!settings.expiryDate) return a.setImage(renderKey({ icon, look: "unknown", name, sub: t("setDate") }));
  const d = daysLeft(settings.expiryDate);
  if (d === null) return a.setImage(renderKey({ icon, look: "error", name, sub: t("badDate") }));
  if (d < 0) return a.setImage(renderKey({ icon, look: "danger", name, sub: t("expired") }));
  const warnN = Number(settings.warnDays);
  const warn = (Number.isFinite(warnN) && warnN > 0 ? warnN : 15) >= d;
  return a.setImage(renderKey({ icon, look: warn ? "warn" : "ok", name, sub: d === 1 ? t("daysLeft1") : t("daysLeftN", { n: d }) }));
}

const redrawAll = () => visible.forEach((a) => void draw(a));
health.onChange(redrawAll);
onGlobal(redrawAll);
onLangChange(redrawAll);
setInterval(redrawAll, 60 * 60 * 1000);

@action({ UUID: "com.andre.homedeck.expiry" })
export class ApiExpiry extends SingletonAction {
  override async onWillAppear(ev: WillAppearEvent) {
    if (!ev.action.isKey()) return;
    visible.set(ev.action.id, ev.action as K);
    await draw(ev.action as K);
  }
  override onWillDisappear(ev: WillDisappearEvent) { visible.delete(ev.action.id); }
  override async onSendToPlugin(ev: SendToPluginEvent<any, Record<string, never>>) { await handlePi(ev); }
}
