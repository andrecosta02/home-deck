import streamDeck, {
  action, SingletonAction,
  type DidReceiveSettingsEvent, type KeyAction, type KeyDownEvent, type KeyUpEvent,
  type SendToPluginEvent, type WillAppearEvent, type WillDisappearEvent,
} from "@elgato/streamdeck";
import { failLook } from "../core/failure.js";
import { getLang, onLangChange, t } from "../core/i18n.js";
import { errorItem, handlePi } from "../core/pi.js";
import { forget, keyDown, keyUp } from "../core/hold.js";
import { renderKey, type Look } from "../core/render.js";
import { provider } from "../providers/tuya-cloud.js";

export type SceneSettings = {
  sceneId?: string;
  sceneName?: string;
  nameFor?: string;
  icon?: string;
  label?: string;
  hold?: "yes" | "no";
};

const HOLD_MS = 1000;
const live = new Map<string, { a: KeyAction<SceneSettings>; s: SceneSettings }>();

const draw = (a: KeyAction<SceneSettings>, s: SceneSettings, look: Look, sub?: string, progress?: number) =>
  a.setImage(renderKey({ look, name: s.label?.trim() || s.sceneName || t("chooseScene"), sub, progress, icon: s.icon || "play" }));

const idle = (a: KeyAction<SceneSettings>, s: SceneSettings) =>
  s.sceneId ? draw(a, s, "idle", s.hold === "yes" ? t("hold") : t("tap")) : draw(a, s, "unknown", t("setup"));

/** O inspector so grava o ID; guarda o nome para exibir na tecla. */
async function ensureName(a: KeyAction<SceneSettings>, s: SceneSettings): Promise<SceneSettings> {
  if (!s.sceneId || s.nameFor === s.sceneId) return s;
  try {
    const sc = (await provider.listScenes()).find((x) => x.id === s.sceneId);
    const next = { ...s, sceneName: sc?.name.trim() ?? s.sceneName, nameFor: s.sceneId };
    await a.setSettings(next);
    return next;
  } catch { return s; }
}

async function fire(a: KeyAction<SceneSettings>, s: SceneSettings) {
  if (!s.sceneId) return idle(a, s);
  await draw(a, s, "busy", t("sending"));
  try {
    await provider.triggerScene(s.sceneId); // sem retry
    await draw(a, s, "ok", t("done"));
  } catch (e) {
    streamDeck.logger.error(`scene: ${e instanceof Error ? e.message : e}`);
    const f = failLook(e);
    await a.showAlert();
    await draw(a, s, f.look, f.sub);
  }
  setTimeout(() => void idle(a, s), 2500);
}

onLangChange(() => live.forEach(({ a, s }) => void idle(a, s)));

@action({ UUID: "com.andre.homedeck.scene" })
export class TuyaScene extends SingletonAction<SceneSettings> {
  override async onWillAppear(ev: WillAppearEvent<SceneSettings>) {
    if (!ev.action.isKey()) return;
    live.set(ev.action.id, { a: ev.action, s: ev.payload.settings });
    await idle(ev.action, ev.payload.settings);
  }
  override onWillDisappear(ev: WillDisappearEvent<SceneSettings>) { live.delete(ev.action.id); forget(ev.action.id); }
  override async onDidReceiveSettings(ev: DidReceiveSettingsEvent<SceneSettings>) {
    if (!ev.action.isKey()) return;
    const s = await ensureName(ev.action, ev.payload.settings);
    live.set(ev.action.id, { a: ev.action, s });
    await idle(ev.action, s);
  }
  override onKeyDown(ev: KeyDownEvent<SceneSettings>) {
    if (!ev.action.isKey()) return;
    const a = ev.action, s = ev.payload.settings;
    keyDown(a.id, {
      holdMs: HOLD_MS, required: s.hold === "yes", lockMs: 1500,
      onProgress: (p) => void draw(a, s, "busy", t("keepHolding"), p),
      onCancel: () => void idle(a, s),
      fire: () => fire(a, s),
    });
  }
  override onKeyUp(ev: KeyUpEvent<SceneSettings>) {
    if (!ev.action.isKey()) return;
    const a = ev.action, s = ev.payload.settings;
    keyUp(a.id, () => void idle(a, s));
  }
  override async onSendToPlugin(ev: SendToPluginEvent<any, SceneSettings>) {
    if (await handlePi(ev)) return;
    if ((ev.payload as any)?.event !== "getScenes") return;
    try {
      const list = await provider.listScenes();
      const manyHomes = new Set(list.map((x) => x.homeId)).size > 1;
      list.sort((x, y) => x.name.localeCompare(y.name, getLang() === "pt" ? "pt-BR" : "en"));
      await streamDeck.ui.sendToPropertyInspector({
        event: "getScenes",
        items: list.map((x) => ({ label: manyHomes ? `${x.homeName} - ${x.name}` : x.name, value: x.id })),
      });
    } catch (e) {
      await streamDeck.ui.sendToPropertyInspector({ event: "getScenes", items: errorItem(e) });
    }
  }
}
