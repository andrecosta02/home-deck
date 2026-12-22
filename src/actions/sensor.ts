import streamDeck, {
  action, SingletonAction,
  type DidReceiveSettingsEvent, type KeyAction, type KeyDownEvent, type SendToPluginEvent, type WillAppearEvent, type WillDisappearEvent,
} from "@elgato/streamdeck";
import { failLook } from "../core/failure.js";
import { getLang, onLangChange, t } from "../core/i18n.js";
import { lastFailure, onSnapshot, refreshSnapshot, snap, track, untrack } from "../core/monitor.js";
import { errorItem, handlePi } from "../core/pi.js";
import { renderKey, type Look } from "../core/render.js";
import { isSensor, readBattery, readDoorOpen, readHumidity, readTemp } from "../core/sensors.js";
import { provider } from "../providers/tuya-cloud.js";

export type SensorSettings = {
  deviceId?: string;
  /** auto | temp | humidity | door | battery */
  show?: string;
  icon?: string;
  label?: string;
};

type K = KeyAction<SensorSettings>;
const visible = new Map<string, K>();
const cfg = new Map<string, SensorSettings>();
const scales = new Map<string, Record<string, number>>();

async function loadScales(id: string) {
  if (scales.has(id)) return;
  try {
    const specs = await provider.getSpecs(id);
    scales.set(id, Object.fromEntries(Object.entries(specs).filter(([, v]) => typeof v.scale === "number").map(([k, v]) => [k, v.scale as number])));
  } catch { /* usa a escala padrao do codigo */ }
}

const draw = (a: K, o: { look: Look; name?: string; sub?: string; big?: string; icon?: string; subSize?: number }) => a.setImage(renderKey(o));

/** Desenha a ultima leitura (sem chamar a API). */
function paint(a: K, s: SensorSettings) {
  if (!s.deviceId) return draw(a, { look: "unknown", name: t("chooseSensor"), sub: t("setup"), icon: s.icon || "thermo" });
  const err = lastFailure();
  if (err) { const f = failLook(err); return draw(a, { look: f.look, name: s.label?.trim() || snap(s.deviceId)?.name.trim(), sub: f.sub, icon: s.icon || "thermo" }); }
  const d = snap(s.deviceId);
  if (!d) return draw(a, { look: "unknown", name: t("chooseSensor"), sub: "?", icon: s.icon || "thermo" });
  const name = s.label?.trim() || d.name.trim();
  if (!d.online) return draw(a, { look: "offline", name, sub: t("offline"), icon: s.icon || "thermo" });

  const sc = scales.get(d.id) ?? {};
  const temp = readTemp(d.status, sc), hum = readHumidity(d.status, sc), door = readDoorOpen(d.status), bat = readBattery(d.status);
  const mode = s.show || "auto";
  const pick = mode !== "auto" ? mode : door !== null ? "door" : temp !== null ? "temp" : hum !== null ? "humidity" : "battery";
  const lowBat = bat.low;

  if (pick === "door") {
    if (door === null) return draw(a, { look: "unknown", name, sub: t("noData"), icon: s.icon || "door" });
    return draw(a, { look: door ? "warn" : lowBat ? "warn" : "idle", name, sub: lowBat ? t("lowBat") : door ? t("open") : t("closed"), icon: s.icon || "door" });
  }
  if (pick === "temp" && temp !== null)
    return draw(a, { look: lowBat ? "warn" : "idle", name, big: `${temp.toFixed(1)}°`, sub: lowBat ? t("lowBat") : hum !== null ? `${Math.round(hum)}% ${t("humidity")}` : undefined, subSize: 19 });
  if (pick === "humidity" && hum !== null)
    return draw(a, { look: lowBat ? "warn" : "idle", name, big: `${Math.round(hum)}%`, sub: lowBat ? t("lowBat") : t("humidity") });
  if (pick === "battery" && (bat.pct !== null || bat.low))
    return draw(a, { look: bat.low ? "warn" : "idle", name, big: bat.pct !== null ? `${Math.round(bat.pct)}%` : t("lowBat"), sub: t("battery") });
  return draw(a, { look: "unknown", name, sub: t("noData"), icon: s.icon || "thermo" });
}

async function refresh(a: K, s: SensorSettings) {
  await refreshSnapshot(60_000);
  if (s.deviceId) await loadScales(s.deviceId);
  await paint(a, s);
}

const repaintAll = () => visible.forEach((a, id) => { const s = cfg.get(id); if (s) void paint(a, s); });
onSnapshot(repaintAll);
onLangChange(repaintAll);

@action({ UUID: "com.andre.homedeck.sensor" })
export class Sensor extends SingletonAction<SensorSettings> {
  override async onWillAppear(ev: WillAppearEvent<SensorSettings>) {
    if (!ev.action.isKey()) return;
    visible.set(ev.action.id, ev.action); cfg.set(ev.action.id, ev.payload.settings); track(ev.action.id);
    await refresh(ev.action, ev.payload.settings);
  }
  override onWillDisappear(ev: WillDisappearEvent<SensorSettings>) { visible.delete(ev.action.id); cfg.delete(ev.action.id); untrack(ev.action.id); }
  override async onDidReceiveSettings(ev: DidReceiveSettingsEvent<SensorSettings>) {
    if (!ev.action.isKey()) return;
    cfg.set(ev.action.id, ev.payload.settings);
    await refresh(ev.action, ev.payload.settings);
  }
  /** Tocar atualiza a leitura agora (1 chamada). */
  override async onKeyDown(ev: KeyDownEvent<SensorSettings>) {
    if (!ev.action.isKey()) return;
    await refreshSnapshot(0);
    await paint(ev.action, ev.payload.settings);
  }
  override async onSendToPlugin(ev: SendToPluginEvent<any, SensorSettings>) {
    if (await handlePi(ev)) return;
    if ((ev.payload as any)?.event !== "getSensors") return;
    try {
      const list = (await provider.getAll()).filter((d) => isSensor(d.status))
        .sort((x, y) => x.name.localeCompare(y.name, getLang() === "pt" ? "pt-BR" : "en"));
      await streamDeck.ui.sendToPropertyInspector({
        event: "getSensors",
        items: list.map((d) => ({ label: d.name.trim() + (d.online ? "" : t("offlineTag")), value: d.id })),
      });
    } catch (e) { await streamDeck.ui.sendToPropertyInspector({ event: "getSensors", items: errorItem(e) }); }
  }
}
