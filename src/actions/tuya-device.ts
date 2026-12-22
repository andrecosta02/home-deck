import streamDeck, {
  action, SingletonAction,
  type DidReceiveSettingsEvent, type KeyAction, type KeyDownEvent, type KeyUpEvent,
  type SendToPluginEvent, type WillAppearEvent, type WillDisappearEvent,
} from "@elgato/streamdeck";
import { iconItems } from "../core/icons.js";
import { forget, keyDown, keyUp } from "../core/hold.js";
import { renderKey, type Look } from "../core/render.js";
import { provider } from "../providers/tuya-cloud.js";
import { ProviderError } from "../providers/provider.js";

export type TuyaSettings = {
  deviceId?: string;
  deviceName?: string;
  nameFor?: string;
  icon?: string;
  /** toggle = liga/desliga (lampada, tomada); pulse = portao (liga e desliga em seguida). */
  mode?: "toggle" | "pulse";
  /** "yes" = segurar para acionar. Padrao: yes no portao, no nos demais. */
  hold?: "yes" | "no";
};

const HOLD_MS = 1000;
const PULSE_MS = 500;
const POLL_MS = 10 * 60 * 1000; // consulta de estado em intervalo longo (cota)
const GATE_LOCK_MS = 5000;

type Known = { on: boolean | null; online: boolean };
const known = new Map<string, Known>();               // por contexto da tecla
const visible = new Map<string, KeyAction<TuyaSettings>>();

/** O menu grava "idDoDispositivo#codigoDoCanal" (ex.: ...#switch_2); sem # = primeiro canal. */
function target(s: TuyaSettings): { id: string; code?: string } | null {
  if (!s.deviceId) return null;
  const [id, code] = s.deviceId.split("#");
  return { id, code };
}

const holdRequired = (s: TuyaSettings) => (s.hold || (s.mode === "pulse" ? "yes" : "no")) === "yes";

/** Guarda o nome do dispositivo escolhido (o inspector so grava o ID). */
async function ensureName(a: KeyAction<TuyaSettings>, s: TuyaSettings): Promise<TuyaSettings> {
  if (!s.deviceId || s.nameFor === s.deviceId) return s;
  try {
    const t = target(s)!;
    const d = (await provider.listDevices()).find((x) => x.id === t.id);
    const ch = d?.channels.find((c) => c.code === t.code);
    const name = ch?.name ?? d?.name.trim() ?? s.deviceName;
    const next = { ...s, deviceName: name, nameFor: s.deviceId };
    await a.setSettings(next);
    return next;
  } catch { return s; }
}

function failLook(e: unknown): { look: Look; sub: string } {
  if (e instanceof ProviderError) {
    if (e.kind === "expired") return { look: "danger", sub: "Expirado" };
    if (e.kind === "network") return { look: "offline", sub: "Sem internet" };
    return { look: "error", sub: e.message.slice(0, 14) };
  }
  return { look: "error", sub: "Erro" };
}

async function draw(a: KeyAction<TuyaSettings>, s: TuyaSettings, look: Look, sub?: string, progress?: number) {
  await a.setImage(renderKey({ look, name: s.deviceName || "Escolher", sub, progress, icon: s.icon || undefined }));
}

async function refresh(a: KeyAction<TuyaSettings>, s: TuyaSettings) {
  const tg = target(s);
  if (!tg) return draw(a, s, "unknown", "Configurar");
  try {
    const st = await provider.getState(tg.id, tg.code);
    known.set(a.id, st);
    if (!st.online) return draw(a, s, "offline", "Offline");
    if (s.mode === "pulse") return draw(a, s, "off", holdRequired(s) ? "Segurar" : "Toque");
    return draw(a, s, st.on === null ? "unknown" : st.on ? "on" : "off", st.on === null ? "?" : st.on ? "Ligado" : "Desligado");
  } catch (e) { const f = failLook(e); return draw(a, s, f.look, f.sub); }
}

async function trigger(a: KeyAction<TuyaSettings>, s: TuyaSettings) {
  const tg = target(s);
  if (!tg) return draw(a, s, "unknown", "Configurar");
  await draw(a, s, "busy", "Enviando");
  try {
    if (s.mode === "pulse") {
      await provider.pulse(tg.id, PULSE_MS, tg.code);       // sem retry, nunca
      await draw(a, s, "ok", "Acionado");
      setTimeout(() => void refresh(a, s), 2500);
    } else {
      const cur = known.get(a.id) ?? (await provider.getState(tg.id, tg.code));
      if (!cur.online) return draw(a, s, "offline", "Offline");
      const next = !(cur.on ?? false);
      await provider.setSwitch(tg.id, next, tg.code);
      known.set(a.id, { online: true, on: next });
      await draw(a, s, next ? "on" : "off", next ? "Ligado" : "Desligado");
      setTimeout(() => void refresh(a, s), 3000);       // confirma o estado real
    }
  } catch (e) {
    streamDeck.logger.error(`tuya: ${e instanceof Error ? e.message : e}`);
    const f = failLook(e);
    await a.showAlert();
    await draw(a, s, f.look, f.sub);
  }
}

setInterval(() => { for (const a of visible.values()) void a.getSettings().then((s) => refresh(a, s)); }, POLL_MS);

@action({ UUID: "com.andre.homedeck.tuya" })
export class TuyaDevice extends SingletonAction<TuyaSettings> {
  override async onWillAppear(ev: WillAppearEvent<TuyaSettings>) {
    if (!ev.action.isKey()) return;
    visible.set(ev.action.id, ev.action);
    await refresh(ev.action, ev.payload.settings);
  }
  override onWillDisappear(ev: WillDisappearEvent<TuyaSettings>) {
    visible.delete(ev.action.id); known.delete(ev.action.id); forget(ev.action.id);
  }
  override async onDidReceiveSettings(ev: DidReceiveSettingsEvent<TuyaSettings>) {
    if (ev.action.isKey()) await refresh(ev.action, await ensureName(ev.action, ev.payload.settings));
  }
  override onKeyDown(ev: KeyDownEvent<TuyaSettings>) {
    if (!ev.action.isKey()) return;
    const a = ev.action, s = ev.payload.settings;
    keyDown(a.id, {
      holdMs: HOLD_MS, required: holdRequired(s), lockMs: s.mode === "pulse" ? GATE_LOCK_MS : 0,
      onProgress: (p) => void draw(a, s, "busy", "Segure…", p),
      onCancel: () => void refresh(a, s),
      fire: () => trigger(a, s),
    });
  }
  override onKeyUp(ev: KeyUpEvent<TuyaSettings>) {
    if (!ev.action.isKey()) return;
    const a = ev.action, s = ev.payload.settings;
    keyUp(a.id, () => void refresh(a, s));
  }
  /** O inspector pede a lista de dispositivos (menu suspenso). */
  override async onSendToPlugin(ev: SendToPluginEvent<any, TuyaSettings>) {
    if ((ev.payload as any)?.event === "getIcons") return void (await streamDeck.ui.sendToPropertyInspector({ event: "getIcons", items: iconItems() }));
    if ((ev.payload as any)?.event !== "getDevices") return;
    try {
      const list = (await provider.listDevices()).sort((x, y) => x.name.localeCompare(y.name, "pt-BR"));
      await streamDeck.ui.sendToPropertyInspector({
        event: "getDevices",
        items: list.flatMap((d) => {
          const off = d.online ? "" : " (offline)";
          if (d.channels.length <= 1) return [{ label: `${d.name.trim()}${off}`, value: d.channels[0] ? `${d.id}#${d.channels[0].code}` : d.id }];
          return d.channels.map((c) => ({ label: `${d.name.trim()} - ${c.name ?? c.code}${off}`, value: `${d.id}#${c.code}` }));
        }),
      });
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e);
      await streamDeck.ui.sendToPropertyInspector({ event: "getDevices", items: [{ label: `Erro: ${msg}`, value: "", disabled: true }] });
    }
  }
}
