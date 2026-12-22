import streamDeck, {
  action, SingletonAction,
  type DidReceiveSettingsEvent, type KeyAction, type KeyDownEvent, type KeyUpEvent,
  type SendToPluginEvent, type WillAppearEvent, type WillDisappearEvent,
} from "@elgato/streamdeck";
import { failLook } from "../core/failure.js";
import { forget, keyDown, keyUp } from "../core/hold.js";
import { getLang, onLangChange, t } from "../core/i18n.js";
import { lastFailure, onSnapshot, put, refreshSnapshot, snap, track, untrack } from "../core/monitor.js";
import { errorItem, handlePi } from "../core/pi.js";
import { renderKey, type Look } from "../core/render.js";
import { isDoorSensor, readDoorOpen } from "../core/sensors.js";
import { provider } from "../providers/tuya-cloud.js";

export type TuyaSettings = {
  deviceId?: string;
  deviceName?: string;
  nameFor?: string;
  /** Nome opcional na tecla (no lugar do nome do app). */
  label?: string;
  icon?: string;
  /** toggle = liga/desliga (lampada, tomada); pulse = portao (liga e desliga em seguida). */
  mode?: "toggle" | "pulse";
  /** "yes" = segurar para acionar. Padrao: yes no portao, no nos demais. */
  hold?: "yes" | "no";
  /** Fica vermelha quando o dispositivo esta offline. Padrao: sim no portao, nao nos demais. */
  alert?: "yes" | "no" | "";
  /** Portao: dispositivo Tuya (sensor de contato) que informa aberto/fechado. */
  sensorId?: string;
};

const HOLD_MS = 1000;
const PULSE_MS = 500;
const GATE_LOCK_MS = 5000;
const SWITCH_RE = /^switch(_led|_\d+)?$/;

const visible = new Map<string, KeyAction<TuyaSettings>>();
const cfg = new Map<string, TuyaSettings>();

/** O menu grava "idDoDispositivo#codigoDoCanal" (ex.: ...#switch_2); sem # = primeiro canal. */
function target(s: TuyaSettings): { id: string; code?: string } | null {
  if (!s.deviceId) return null;
  const [id, code] = s.deviceId.split("#");
  return { id, code };
}

const holdRequired = (s: TuyaSettings) => (s.hold || (s.mode === "pulse" ? "yes" : "no")) === "yes";
const alertOn = (s: TuyaSettings) => (s.alert || (s.mode === "pulse" ? "yes" : "no")) === "yes";

/** Guarda o nome do dispositivo escolhido (o inspector so grava o ID). */
async function ensureName(a: KeyAction<TuyaSettings>, s: TuyaSettings): Promise<TuyaSettings> {
  if (!s.deviceId || s.nameFor === s.deviceId) return s;
  try {
    const tg = target(s)!;
    const d = (await provider.listDevices()).find((x) => x.id === tg.id);
    const ch = d?.channels.find((c) => c.code === tg.code);
    const name = ch?.name ?? d?.name.trim() ?? s.deviceName;
    const next = { ...s, deviceName: name, nameFor: s.deviceId };
    await a.setSettings(next);
    return next;
  } catch { return s; }
}

async function draw(a: KeyAction<TuyaSettings>, s: TuyaSettings, look: Look, sub?: string, progress?: number) {
  await a.setImage(renderKey({ look, name: s.label?.trim() || s.deviceName || t("choose"), sub, progress, icon: s.icon || undefined }));
}

/** Desenha o estado a partir do ultimo ciclo de leitura (sem chamar a API). */
function paint(a: KeyAction<TuyaSettings>, s: TuyaSettings) {
  const tg = target(s);
  if (!tg) return draw(a, s, "unknown", t("setup"));
  const err = lastFailure();
  if (err) { const f = failLook(err); return draw(a, s, f.look, f.sub); }
  const d = snap(tg.id);
  if (!d) return draw(a, s, "unknown", "?");
  if (!d.online) return alertOn(s) ? draw(a, s, "danger", t("offline").toUpperCase()) : draw(a, s, "offline", t("offline"));
  if (s.mode === "pulse") {
    const sensor = s.sensorId ? snap(s.sensorId) : undefined;
    if (sensor) {
      if (!sensor.online) return draw(a, s, "error", t("sensorOff"));
      const open = readDoorOpen(sensor.status);
      if (open !== null) return open ? draw(a, s, "warn", t("open")) : draw(a, s, "idle", t("closed"));
    }
    return draw(a, s, "idle", holdRequired(s) ? t("hold") : t("tap"));
  }
  const code = tg.code ?? Object.keys(d.status).find((c) => SWITCH_RE.test(c));
  const on = code && typeof d.status[code] === "boolean" ? (d.status[code] as boolean) : null;
  return draw(a, s, on === null ? "unknown" : on ? "on" : "off", on === null ? "?" : on ? t("on") : t("off"));
}

async function refresh(a: KeyAction<TuyaSettings>, s: TuyaSettings) {
  await refreshSnapshot(60_000);   // no maximo 1 chamada para todas as teclas
  await paint(a, s);
}

async function readSensor(s: TuyaSettings) {
  if (!s.sensorId) return;
  try { put(s.sensorId, await provider.getStatus(s.sensorId)); } catch { /* o ciclo normal mostra a falha */ }
}

async function trigger(a: KeyAction<TuyaSettings>, s: TuyaSettings) {
  const tg = target(s);
  if (!tg) return draw(a, s, "unknown", t("setup"));
  await draw(a, s, "busy", t("sending"));
  try {
    if (s.mode === "pulse") {
      await provider.pulse(tg.id, PULSE_MS, tg.code);       // sem retry, nunca
      await draw(a, s, "ok", t("triggered"));
      if (s.sensorId) { setTimeout(() => void readSensor(s), 4000); setTimeout(() => void readSensor(s), 15000); }
      else setTimeout(() => void paint(a, s), 2500);
    } else {
      const cur = await provider.getState(tg.id, tg.code);
      if (!cur.online) { put(tg.id, { online: false, status: snap(tg.id)?.status ?? {} }); return; }
      const next = !(cur.on ?? false);
      await provider.setSwitch(tg.id, next, tg.code);
      const code = tg.code ?? Object.keys(snap(tg.id)?.status ?? {}).find((c) => SWITCH_RE.test(c)) ?? "switch_1";
      put(tg.id, { online: true, status: { ...(snap(tg.id)?.status ?? {}), [code]: next } });   // mostra ja; confirma abaixo
      setTimeout(() => void refreshSnapshot(0), 3000);
    }
  } catch (e) {
    streamDeck.logger.error(`tuya: ${e instanceof Error ? e.message : e}`);
    const f = failLook(e);
    await a.showAlert();
    await draw(a, s, f.look, f.sub);
  }
}

const repaintAll = () => visible.forEach((a, id) => { const s = cfg.get(id); if (s) void paint(a, s); });
onSnapshot(repaintAll);
onLangChange(repaintAll);

@action({ UUID: "com.andre.homedeck.tuya" })
export class TuyaDevice extends SingletonAction<TuyaSettings> {
  override async onWillAppear(ev: WillAppearEvent<TuyaSettings>) {
    if (!ev.action.isKey()) return;
    visible.set(ev.action.id, ev.action); cfg.set(ev.action.id, ev.payload.settings); track(ev.action.id);
    await refresh(ev.action, ev.payload.settings);
  }
  override onWillDisappear(ev: WillDisappearEvent<TuyaSettings>) {
    visible.delete(ev.action.id); cfg.delete(ev.action.id); untrack(ev.action.id); forget(ev.action.id);
  }
  override async onDidReceiveSettings(ev: DidReceiveSettingsEvent<TuyaSettings>) {
    if (!ev.action.isKey()) return;
    const s = await ensureName(ev.action, ev.payload.settings);
    cfg.set(ev.action.id, s);
    await refresh(ev.action, s);
    if (s.mode === "pulse" && s.sensorId && !snap(s.sensorId)) void readSensor(s);
  }
  override onKeyDown(ev: KeyDownEvent<TuyaSettings>) {
    if (!ev.action.isKey()) return;
    const a = ev.action, s = ev.payload.settings;
    keyDown(a.id, {
      holdMs: HOLD_MS, required: holdRequired(s), lockMs: s.mode === "pulse" ? GATE_LOCK_MS : 0,
      onProgress: (p) => void draw(a, s, "busy", t("keepHolding"), p),
      onCancel: () => void paint(a, s),
      fire: () => trigger(a, s),
    });
  }
  override onKeyUp(ev: KeyUpEvent<TuyaSettings>) {
    if (!ev.action.isKey()) return;
    const a = ev.action, s = ev.payload.settings;
    keyUp(a.id, () => void paint(a, s));
  }
  /** O inspector pede listas (dispositivos, sensores, icones...). */
  override async onSendToPlugin(ev: SendToPluginEvent<any, TuyaSettings>) {
    if (await handlePi(ev)) return;
    const e = (ev.payload as any)?.event;
    const collator = getLang() === "pt" ? "pt-BR" : "en";
    if (e === "getDevices") {
      try {
        const list = (await provider.listDevices()).sort((x, y) => x.name.localeCompare(y.name, collator));
        await streamDeck.ui.sendToPropertyInspector({
          event: "getDevices",
          items: list.flatMap((d) => {
            const off = d.online ? "" : t("offlineTag");
            if (d.channels.length <= 1) return [{ label: `${d.name.trim()}${off}`, value: d.channels[0] ? `${d.id}#${d.channels[0].code}` : d.id }];
            return d.channels.map((c) => ({ label: `${d.name.trim()} - ${c.name ?? c.code}${off}`, value: `${d.id}#${c.code}` }));
          }),
        });
      } catch (err) { await streamDeck.ui.sendToPropertyInspector({ event: "getDevices", items: errorItem(err) }); }
    } else if (e === "getGateSensors") {
      try {
        const list = (await provider.getAll()).filter((d) => isDoorSensor(d.status)).sort((x, y) => x.name.localeCompare(y.name, collator));
        await streamDeck.ui.sendToPropertyInspector({
          event: "getGateSensors",
          items: [{ label: t("noSensor"), value: "" }, ...list.map((d) => ({ label: d.name.trim(), value: d.id }))],
        });
      } catch (err) { await streamDeck.ui.sendToPropertyInspector({ event: "getGateSensors", items: errorItem(err) }); }
    }
  }
}
