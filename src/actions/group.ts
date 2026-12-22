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
import { provider } from "../providers/tuya-cloud.js";

export type GroupSettings = {
  name?: string;
  /** "idDoDispositivo#codigoDoCanal" */
  members?: string[];
  icon?: string;
  hold?: "yes" | "no";
};

const HOLD_MS = 1000;
const SWITCH_RE = /^switch(_led|_\d+)?$/;
/** Seguranca: portoes e garagens nunca entram em grupo (ligar/desligar tudo nao pode abrir o portao). */
export const GATE_RE = /port[aã]o|gate|garage|garagem/i;

type K = KeyAction<GroupSettings>;
const visible = new Map<string, K>();
const cfg = new Map<string, GroupSettings>();

type Member = { id: string; code: string | null };
function members(s: GroupSettings): Member[] {
  return (s.members ?? []).map((m) => {
    const [id, code] = m.split("#");
    const d = snap(id);
    return { id, code: code ?? (d ? Object.keys(d.status).find((c) => SWITCH_RE.test(c)) ?? null : null) };
  }).filter((m) => !GATE_RE.test(snap(m.id)?.name ?? ""));
}

const draw = (a: K, s: GroupSettings, look: Look, sub?: string, progress?: number) =>
  a.setImage(renderKey({ look, name: s.name || t("chooseGroup"), sub, progress, icon: s.icon || "rooms" }));

function paint(a: K, s: GroupSettings) {
  const ms = members(s);
  if (!ms.length) return draw(a, s, "unknown", t("noMembers"));
  const err = lastFailure();
  if (err) { const f = failLook(err); return draw(a, s, f.look, f.sub); }
  const online = ms.filter((m) => snap(m.id)?.online);
  if (!online.length) return draw(a, s, "offline", t("offline"));
  const on = online.filter((m) => m.code && snap(m.id)?.status[m.code] === true).length;
  return draw(a, s, on > 0 ? "on" : "off", on > 0 ? t("nOn", { a: on, b: ms.length }) : t("off"));
}

async function refresh(a: K, s: GroupSettings) { await refreshSnapshot(60_000); await paint(a, s); }

async function fire(a: K, s: GroupSettings) {
  const ms = members(s);
  if (!ms.length) return paint(a, s);
  await draw(a, s, "busy", t("sending"));
  try {
    await refreshSnapshot(0);                       // decide com o estado atual
    if (lastFailure()) throw lastFailure();
    const usable = ms.filter((m) => m.code && snap(m.id)?.online) as { id: string; code: string }[];
    const anyOn = usable.some((m) => snap(m.id)?.status[m.code] === true);
    const target = !anyOn;                           // algum ligado -> desliga tudo; senao liga tudo
    const byDevice = new Map<string, string[]>();
    for (const m of usable) byDevice.set(m.id, [...(byDevice.get(m.id) ?? []), m.code]);
    const entries = [...byDevice.entries()];
    const res = await Promise.allSettled(entries.map(([id, codes]) => provider.setSwitches(id, codes.map((code) => ({ code, on: target })))));
    let okCount = 0;
    res.forEach((r, i) => {
      if (r.status !== "fulfilled") return;
      const [id, codes] = entries[i];
      okCount += codes.length;
      const d = snap(id);
      if (d) put(id, { online: true, status: { ...d.status, ...Object.fromEntries(codes.map((c) => [c, target])) } });
    });
    setTimeout(() => void refreshSnapshot(0), 3000);
    if (okCount === ms.length) { await draw(a, s, "ok", t("done")); }
    else { await a.showAlert(); await draw(a, s, "warn", t("partial", { a: okCount, b: ms.length })); }
  } catch (e) {
    streamDeck.logger.error(`group: ${e instanceof Error ? e.message : e}`);
    const f = failLook(e);
    await a.showAlert();
    await draw(a, s, f.look, f.sub);
  }
  setTimeout(() => void paint(a, s), 2500);
}

const repaintAll = () => visible.forEach((a, id) => { const s = cfg.get(id); if (s) void paint(a, s); });
onSnapshot(repaintAll);
onLangChange(repaintAll);

@action({ UUID: "com.andre.homedeck.group" })
export class Group extends SingletonAction<GroupSettings> {
  override async onWillAppear(ev: WillAppearEvent<GroupSettings>) {
    if (!ev.action.isKey()) return;
    visible.set(ev.action.id, ev.action); cfg.set(ev.action.id, ev.payload.settings); track(ev.action.id);
    await refresh(ev.action, ev.payload.settings);
  }
  override onWillDisappear(ev: WillDisappearEvent<GroupSettings>) { visible.delete(ev.action.id); cfg.delete(ev.action.id); untrack(ev.action.id); forget(ev.action.id); }
  override async onDidReceiveSettings(ev: DidReceiveSettingsEvent<GroupSettings>) {
    if (!ev.action.isKey()) return;
    cfg.set(ev.action.id, ev.payload.settings);
    await refresh(ev.action, ev.payload.settings);
  }
  override onKeyDown(ev: KeyDownEvent<GroupSettings>) {
    if (!ev.action.isKey()) return;
    const a = ev.action, s = ev.payload.settings;
    keyDown(a.id, {
      holdMs: HOLD_MS, required: s.hold === "yes", lockMs: 1500,
      onProgress: (p) => void draw(a, s, "busy", t("keepHolding"), p),
      onCancel: () => void paint(a, s),
      fire: () => fire(a, s),
    });
  }
  override onKeyUp(ev: KeyUpEvent<GroupSettings>) {
    if (!ev.action.isKey()) return;
    const a = ev.action, s = ev.payload.settings;
    keyUp(a.id, () => void paint(a, s));
  }
  override async onSendToPlugin(ev: SendToPluginEvent<any, GroupSettings>) {
    if (await handlePi(ev)) return;
    if ((ev.payload as any)?.event !== "getGroupDevices") return;
    try {
      const list = (await provider.listDevices()).filter((d) => !GATE_RE.test(d.name))
        .sort((x, y) => x.name.localeCompare(y.name, getLang() === "pt" ? "pt-BR" : "en"));
      await streamDeck.ui.sendToPropertyInspector({
        event: "getGroupDevices",
        items: list.flatMap((d) => {
          const off = d.online ? "" : t("offlineTag");
          if (d.channels.length <= 1) return [{ label: `${d.name.trim()}${off}`, value: d.channels[0] ? `${d.id}#${d.channels[0].code}` : d.id }];
          return d.channels.map((c) => ({ label: `${d.name.trim()} - ${c.name ?? c.code}${off}`, value: `${d.id}#${c.code}` }));
        }),
      });
    } catch (e) { await streamDeck.ui.sendToPropertyInspector({ event: "getGroupDevices", items: errorItem(e) }); }
  }
}
