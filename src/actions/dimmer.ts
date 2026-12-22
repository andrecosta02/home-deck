import streamDeck, {
  action, SingletonAction,
  type DidReceiveSettingsEvent, type KeyAction, type KeyDownEvent,
  type SendToPluginEvent, type WillAppearEvent, type WillDisappearEvent,
} from "@elgato/streamdeck";
import { failLook } from "../core/failure.js";
import { forget, keyDown } from "../core/hold.js";
import { getLang, onLangChange, t } from "../core/i18n.js";
import { lastFailure, onSnapshot, put, refreshSnapshot, snap, track, untrack } from "../core/monitor.js";
import { errorItem, handlePi } from "../core/pi.js";
import { renderKey, type Look } from "../core/render.js";
import { provider } from "../providers/tuya-cloud.js";

export type DimmerSettings = {
  deviceId?: string;
  /** brightness | colortemp */
  property?: string;
  /** steps (cada toque sobe uma etapa) | up (+) | down (-) */
  mode?: string;
  steps?: string | number;
  stepPct?: string | number;
  icon?: string;
  label?: string;
};

const SWITCH_RE = /^switch(_led|_\d+)?$/;
const BRIGHT = ["bright_value_v2", "bright_value"];
const TEMP = ["temp_value_v2", "temp_value"];

type K = KeyAction<DimmerSettings>;
const visible = new Map<string, K>();
const cfg = new Map<string, DimmerSettings>();
const ranges = new Map<string, Record<string, { min: number; max: number }>>();

const isTemp = (s: DimmerSettings) => s.property === "colortemp";
const codeIn = (st: Record<string, unknown>, list: string[]) => list.find((c) => c in st);
const clampInt = (v: unknown, def: number, lo: number, hi: number) => { const n = Math.round(Number(v)); return Number.isFinite(n) ? Math.min(Math.max(n, lo), hi) : def; };

async function loadRange(id: string) {
  if (ranges.has(id)) return;
  try {
    const specs = await provider.getSpecs(id);
    ranges.set(id, Object.fromEntries(Object.entries(specs).filter(([, v]) => typeof v.max === "number").map(([k, v]) => [k, { min: v.min ?? 0, max: v.max as number }])));
  } catch { /* usa a faixa padrao */ }
}

/** Faixa do codigo: brilho usa raw/max (1..100%); temperatura usa (raw-min)/(max-min). */
function rangeOf(id: string, code: string) { return ranges.get(id)?.[code] ?? (BRIGHT.includes(code) ? { min: 10, max: 1000 } : { min: 0, max: 1000 }); }
function toPct(id: string, code: string, raw: number) {
  const r = rangeOf(id, code);
  return Math.round(BRIGHT.includes(code) ? (raw / r.max) * 100 : ((raw - r.min) / (r.max - r.min)) * 100);
}
function toRaw(id: string, code: string, pct: number) {
  const r = rangeOf(id, code);
  const v = BRIGHT.includes(code) ? Math.max(r.min, Math.round((pct / 100) * r.max)) : Math.round(r.min + (pct / 100) * (r.max - r.min));
  return Math.min(Math.max(v, r.min), r.max);
}

const draw = (a: K, s: DimmerSettings, look: Look, o: { sub?: string; big?: string; name?: string } = {}) =>
  a.setImage(renderKey({ look, name: o.name ?? (s.label?.trim() || snap(s.deviceId ?? "")?.name.trim() || t("chooseLight")), sub: o.sub, big: o.big, icon: o.big ? undefined : s.icon || "sun" }));

const propLabel = (s: DimmerSettings) => (isTemp(s) ? t("colorTemp") : t("brightness"));
const modeMark = (s: DimmerSettings) => (s.mode === "up" ? " +" : s.mode === "down" ? " −" : "");

function paint(a: K, s: DimmerSettings) {
  if (!s.deviceId) return draw(a, s, "unknown", { sub: t("setup") });
  const err = lastFailure();
  if (err) { const f = failLook(err); return draw(a, s, f.look, { sub: f.sub }); }
  const d = snap(s.deviceId);
  if (!d) return draw(a, s, "unknown", { sub: "?" });
  if (!d.online) return draw(a, s, "offline", { sub: t("offline") });
  const sw = Object.keys(d.status).find((c) => SWITCH_RE.test(c));
  const on = sw ? d.status[sw] === true : true;
  const code = codeIn(d.status, isTemp(s) ? TEMP : BRIGHT);
  const raw = code ? d.status[code] : undefined;
  if (!code || typeof raw !== "number") return draw(a, s, "unknown", { sub: t("noData") });
  return on
    ? draw(a, s, "on", { big: `${toPct(d.id, code, raw)}%`, sub: propLabel(s) + modeMark(s) })
    : draw(a, s, "off", { sub: t("off") + modeMark(s) });
}

async function refresh(a: K, s: DimmerSettings) {
  await refreshSnapshot(60_000);
  if (s.deviceId) await loadRange(s.deviceId);
  await paint(a, s);
}

async function press(a: K, s: DimmerSettings) {
  if (!s.deviceId) return paint(a, s);
  await draw(a, s, "busy", { sub: t("sending") });
  try {
    const id = s.deviceId;
    const [st] = await Promise.all([provider.getStatus(id), loadRange(id)]);   // leitura atual, nao a do ciclo
    if (!st.online) { put(id, st); return; }
    const sw = Object.keys(st.status).find((c) => SWITCH_RE.test(c));
    const on = sw ? st.status[sw] === true : true;
    const temp = isTemp(s);
    const code = codeIn(st.status, temp ? TEMP : BRIGHT);
    const raw = code ? st.status[code] : undefined;
    if (!code || typeof raw !== "number") { put(id, st); return void (await draw(a, s, "error", { sub: t("noData") })); }
    const pct = toPct(id, code, raw);

    let nextPct = pct, turnOn = false, turnOff = false;
    if (s.mode === "up") {
      if (!on) turnOn = true; else nextPct = Math.min(100, pct + clampInt(s.stepPct, 10, 1, 100));
    } else if (s.mode === "down") {
      if (!on) { put(id, st); return; }
      nextPct = Math.max(1, pct - clampInt(s.stepPct, 10, 1, 100));
    } else {
      // etapas: N niveis iguais; depois do ultimo, o brilho desliga e a temperatura volta ao primeiro
      const n = clampInt(s.steps, 5, 2, 10);
      const levels = Array.from({ length: n }, (_, k) => Math.round(((k + 1) * 100) / n));
      if (!on) { nextPct = levels[0]; turnOn = true; }
      else {
        const nxt = levels.find((l) => l > pct + 1);
        if (nxt !== undefined) nextPct = nxt;
        else if (temp) nextPct = levels[0];
        else turnOff = true;
      }
    }

    const cmds: { code: string; value: unknown }[] = [];
    const status = { ...st.status };
    if (turnOff) {
      if (sw) { cmds.push({ code: sw, value: false }); status[sw] = false; }
    } else {
      if (turnOn && sw) { cmds.push({ code: sw, value: true }); status[sw] = true; }
      const value = toRaw(id, code, nextPct);
      if (temp && "work_mode" in st.status && st.status.work_mode !== "white") { cmds.push({ code: "work_mode", value: "white" }); status.work_mode = "white"; }
      cmds.push({ code, value }); status[code] = value;
    }
    if (cmds.length) await provider.sendCommands(id, cmds);   // sem retry
    put(id, { online: true, status });
    setTimeout(() => void refreshSnapshot(0), 3000);
  } catch (e) {
    streamDeck.logger.error(`dimmer: ${e instanceof Error ? e.message : e}`);
    const f = failLook(e);
    await a.showAlert();
    await draw(a, s, f.look, { sub: f.sub });
  }
}

const repaintAll = () => visible.forEach((a, id) => { const s = cfg.get(id); if (s) void paint(a, s); });
onSnapshot(repaintAll);
onLangChange(repaintAll);

@action({ UUID: "com.andre.homedeck.dimmer" })
export class Dimmer extends SingletonAction<DimmerSettings> {
  override async onWillAppear(ev: WillAppearEvent<DimmerSettings>) {
    if (!ev.action.isKey()) return;
    visible.set(ev.action.id, ev.action); cfg.set(ev.action.id, ev.payload.settings); track(ev.action.id);
    await refresh(ev.action, ev.payload.settings);
  }
  override onWillDisappear(ev: WillDisappearEvent<DimmerSettings>) { visible.delete(ev.action.id); cfg.delete(ev.action.id); untrack(ev.action.id); forget(ev.action.id); }
  override async onDidReceiveSettings(ev: DidReceiveSettingsEvent<DimmerSettings>) {
    if (!ev.action.isKey()) return;
    cfg.set(ev.action.id, ev.payload.settings);
    await refresh(ev.action, ev.payload.settings);
  }
  override onKeyDown(ev: KeyDownEvent<DimmerSettings>) {
    if (!ev.action.isKey()) return;
    const a = ev.action, s = ev.payload.settings;
    keyDown(a.id, {
      holdMs: 0, required: false, lockMs: 400,
      onProgress: () => {}, onCancel: () => {},
      fire: () => press(a, s),
    });
  }
  override async onSendToPlugin(ev: SendToPluginEvent<any, DimmerSettings>) {
    if (await handlePi(ev)) return;
    if ((ev.payload as any)?.event !== "getLights") return;
    try {
      const list = (await provider.getAll()).filter((d) => codeIn(d.status, BRIGHT) || codeIn(d.status, TEMP))
        .sort((x, y) => x.name.localeCompare(y.name, getLang() === "pt" ? "pt-BR" : "en"));
      await streamDeck.ui.sendToPropertyInspector({
        event: "getLights",
        items: list.map((d) => ({ label: d.name.trim() + (d.online ? "" : t("offlineTag")), value: d.id })),
      });
    } catch (e) { await streamDeck.ui.sendToPropertyInspector({ event: "getLights", items: errorItem(e) }); }
  }
}
