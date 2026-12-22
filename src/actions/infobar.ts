import streamDeck, {
  action, SingletonAction,
  type DidReceiveSettingsEvent, type NeoInfobarAction, type SendToPluginEvent, type WillAppearEvent, type WillDisappearEvent,
} from "@elgato/streamdeck";
import { renderBar, type SlotView } from "../core/bar.js";
import { expiryInfo } from "../core/expiry.js";
import { failLook } from "../core/failure.js";
import { health } from "../core/health.js";
import { getLang, onLangChange, t } from "../core/i18n.js";
import { lastFailure, onSnapshot, refreshSnapshot, snap, track, untrack } from "../core/monitor.js";
import { errorItem, handlePi } from "../core/pi.js";
import { onGlobal } from "../core/settings.js";
import { isSensor, readBattery, readDoorOpen, readHumidity, readTemp } from "../core/sensors.js";
import { provider } from "../providers/tuya-cloud.js";

/** Infobar do Stream Deck Neo (232 x 50): ate 3 blocos, cada um com validade da API, leitura de sensor ou estado de dispositivo. */
export type InfobarSettings = {
  slot1Type?: string; slot1Sensor?: string; slot1Device?: string; slot1Label?: string;
  slot2Type?: string; slot2Sensor?: string; slot2Device?: string; slot2Label?: string;
  slot3Type?: string; slot3Sensor?: string; slot3Device?: string; slot3Label?: string;
};

const SWITCH_RE = /^switch(_led|_\d+)?$/;
const LAYOUT = "layouts/infobar.json";

type Bar = NeoInfobarAction<InfobarSettings>;
const visible = new Map<string, Bar>();
const cfg = new Map<string, InfobarSettings>();
const scales = new Map<string, Record<string, number>>();
let names: Map<string, string> | null = null;   // "id#codigo" -> nome do canal (igual ao menu)

async function loadNames() {
  if (names) return;
  try {
    const m = new Map<string, string>();
    for (const d of await provider.listDevices()) {
      for (const c of d.channels) m.set(`${d.id}#${c.code}`, d.channels.length > 1 ? (c.name ?? `${d.name.trim()} ${c.code}`) : d.name.trim());
    }
    names = m;
  } catch { /* usa o nome do dispositivo */ }
}

async function loadScales(id: string) {
  if (scales.has(id)) return;
  try {
    const specs = await provider.getSpecs(id);
    scales.set(id, Object.fromEntries(Object.entries(specs).filter(([, v]) => typeof v.scale === "number").map(([k, v]) => [k, v.scale as number])));
  } catch { /* escala padrao */ }
}

/** Cada bloco: tipo + (sensor ou dispositivo, conforme o tipo). */
const slotsOf = (s: InfobarSettings) => [
  { type: s.slot1Type, device: s.slot1Type === "sensor" ? s.slot1Sensor : s.slot1Device, label: s.slot1Label },
  { type: s.slot2Type, device: s.slot2Type === "sensor" ? s.slot2Sensor : s.slot2Device, label: s.slot2Label },
  { type: s.slot3Type, device: s.slot3Type === "sensor" ? s.slot3Sensor : s.slot3Device, label: s.slot3Label },
].filter((x) => x.type);

function view(type: string, device?: string): SlotView {
  if (type === "expiry") {
    const i = expiryInfo();
    return { look: i.look, label: t("apiName"), value: i.days !== null && i.days >= 0 && !health.expired ? `${i.days} d` : i.sub };
  }
  if (!device) return { look: "unknown", label: t(type === "sensor" ? "chooseSensor" : "choose"), value: "?" };
  const [id, code] = device.split("#");
  const err = lastFailure();
  const d = snap(id);
  const label = (type === "device" && names?.get(device)) || d?.name.trim() || "";
  if (err) { const f = failLook(err); return { look: f.look, label, value: f.sub }; }
  if (!d) return { look: "unknown", label, value: "?" };
  if (!d.online) return { look: "offline", label, value: t("offline") };

  if (type === "device") {
    const c = code ?? Object.keys(d.status).find((k) => SWITCH_RE.test(k));
    const on = c && typeof d.status[c] === "boolean" ? (d.status[c] as boolean) : null;
    return on === null ? { look: "unknown", label, value: "?" } : { look: on ? "on" : "off", label, value: on ? t("on") : t("off") };
  }
  // sensor
  const sc = scales.get(id) ?? {};
  const temp = readTemp(d.status, sc), hum = readHumidity(d.status, sc), door = readDoorOpen(d.status), bat = readBattery(d.status);
  const look: SlotView["look"] = bat.low ? "warn" : "idle";
  if (door !== null) return { look: door ? "warn" : look, label, value: door ? t("open") : t("closed"), sub: bat.low ? t("lowBat") : undefined };
  if (temp !== null) return { look, label, value: `${temp.toFixed(1)}°`, sub: bat.low ? t("lowBat") : hum !== null ? `${Math.round(hum)}% ${t("humidity")}` : undefined };
  if (hum !== null) return { look, label, value: `${Math.round(hum)}%`, sub: t("humidity") };
  return { look: "unknown", label, value: t("noData") };
}

function paint(a: Bar, s: InfobarSettings) {
  const views = slotsOf(s).map((x) => { const v = view(x.type!, x.device); return x.label?.trim() ? { ...v, label: x.label.trim() } : v; });
  return a.setFeedback({ canvas: renderBar(views) });
}

async function refresh(a: Bar, s: InfobarSettings) {
  await refreshSnapshot(60_000);
  const used = slotsOf(s);
  if (used.some((x) => x.type === "device")) await loadNames();
  await Promise.all(used.filter((x) => x.type === "sensor" && x.device).map((x) => loadScales(x.device!.split("#")[0])));
  await paint(a, s);
}

const repaintAll = () => visible.forEach((a, id) => { const s = cfg.get(id); if (s) void paint(a, s); });
onSnapshot(repaintAll);
onLangChange(repaintAll);
onGlobal(repaintAll);
health.onChange(repaintAll);
setInterval(repaintAll, 60 * 60 * 1000);

@action({ UUID: "com.andre.homedeck.infobar" })
export class Infobar extends SingletonAction<InfobarSettings> {
  override async onWillAppear(ev: WillAppearEvent<InfobarSettings>) {
    if (!ev.action.isNeoInfobar()) return;
    const a = ev.action as Bar;
    visible.set(a.id, a); cfg.set(a.id, ev.payload.settings); track(a.id);
    await a.setFeedbackLayout(LAYOUT);
    await refresh(a, ev.payload.settings);
  }
  override onWillDisappear(ev: WillDisappearEvent<InfobarSettings>) { visible.delete(ev.action.id); cfg.delete(ev.action.id); untrack(ev.action.id); }
  override async onDidReceiveSettings(ev: DidReceiveSettingsEvent<InfobarSettings>) {
    if (!ev.action.isNeoInfobar()) return;
    const a = ev.action as Bar;
    cfg.set(a.id, ev.payload.settings);
    await refresh(a, ev.payload.settings);
  }
  override async onSendToPlugin(ev: SendToPluginEvent<any, InfobarSettings>) {
    if (await handlePi(ev)) return;
    const e = (ev.payload as any)?.event;
    const collator = getLang() === "pt" ? "pt-BR" : "en";
    if (e === "getSlotSensors") {
      try {
        const list = (await provider.getAll()).filter((d) => isSensor(d.status)).sort((x, y) => x.name.localeCompare(y.name, collator));
        await streamDeck.ui.sendToPropertyInspector({ event: e, items: list.map((d) => ({ label: d.name.trim(), value: d.id })) });
      } catch (err) { await streamDeck.ui.sendToPropertyInspector({ event: e, items: errorItem(err) }); }
    } else if (e === "getSlotDevices") {
      try {
        const list = (await provider.listDevices()).sort((x, y) => x.name.localeCompare(y.name, collator));
        await streamDeck.ui.sendToPropertyInspector({
          event: e,
          items: list.flatMap((d) => d.channels.length <= 1
            ? [{ label: d.name.trim(), value: d.channels[0] ? `${d.id}#${d.channels[0].code}` : d.id }]
            : d.channels.map((c) => ({ label: `${d.name.trim()} - ${c.name ?? c.code}`, value: `${d.id}#${c.code}` }))),
        });
      } catch (err) { await streamDeck.ui.sendToPropertyInspector({ event: e, items: errorItem(err) }); }
    }
  }
}
