import streamDeck, {
  action, SingletonAction,
  type DidReceiveSettingsEvent, type KeyAction, type KeyDownEvent, type KeyUpEvent,
  type SendToPluginEvent, type WillAppearEvent, type WillDisappearEvent,
} from "@elgato/streamdeck";
import { onLangChange, t } from "../core/i18n.js";
import { handlePi } from "../core/pi.js";
import { forget, keyDown, keyUp } from "../core/hold.js";
import { renderKey } from "../core/render.js";
import { triggerMonkey, VoiceMonkeyError } from "../voicemonkey/client.js";

export type MonkeySettings = {
  /** ID do Routine Trigger no console do Voice Monkey. */
  device?: string;
  label?: string;
  icon?: string;
  hold?: "yes" | "no";
};

const HOLD_MS = 1000;
const live = new Map<string, { a: KeyAction<MonkeySettings>; s: MonkeySettings }>();

const idle = (a: KeyAction<MonkeySettings>, s: MonkeySettings, p?: number) =>
  a.setImage(renderKey({ icon: s.icon || "speaker", look: s.device ? "idle" : "unknown", name: s.label || "Voice Monkey", sub: s.device ? (s.hold === "yes" ? t("hold") : t("tap")) : t("setup"), progress: p }));

async function fire(a: KeyAction<MonkeySettings>, s: MonkeySettings) {
  if (!s.device) return idle(a, s);
  await a.setImage(renderKey({ icon: s.icon || "speaker", look: "busy", name: s.label || "Voice Monkey", sub: t("sending") }));
  try {
    await triggerMonkey(s.device);
    await a.setImage(renderKey({ icon: s.icon || "speaker", look: "ok", name: s.label || "Voice Monkey", sub: t("sent") }));
  } catch (e) {
    streamDeck.logger.error(`voicemonkey: ${e instanceof Error ? e.message : e}`);
    await a.showAlert();
    await a.setImage(renderKey({ icon: s.icon || "speaker", look: "error", name: s.label || "Voice Monkey", sub: e instanceof VoiceMonkeyError ? e.short : t("err") }));
  }
  setTimeout(() => void idle(a, s), 2500);
}

onLangChange(() => live.forEach(({ a, s }) => void idle(a, s)));

@action({ UUID: "com.andre.homedeck.voicemonkey" })
export class VoiceMonkey extends SingletonAction<MonkeySettings> {
  override async onWillAppear(ev: WillAppearEvent<MonkeySettings>) {
    if (!ev.action.isKey()) return;
    live.set(ev.action.id, { a: ev.action, s: ev.payload.settings });
    await idle(ev.action, ev.payload.settings);
  }
  override onWillDisappear(ev: WillDisappearEvent<MonkeySettings>) { live.delete(ev.action.id); forget(ev.action.id); }
  override async onDidReceiveSettings(ev: DidReceiveSettingsEvent<MonkeySettings>) {
    if (!ev.action.isKey()) return;
    live.set(ev.action.id, { a: ev.action, s: ev.payload.settings });
    await idle(ev.action, ev.payload.settings);
  }
  override onKeyDown(ev: KeyDownEvent<MonkeySettings>) {
    if (!ev.action.isKey()) return;
    const a = ev.action, s = ev.payload.settings;
    keyDown(a.id, {
      holdMs: HOLD_MS, required: s.hold === "yes", lockMs: 1500,
      onProgress: (p) => void idle(a, s, p),
      onCancel: () => void idle(a, s),
      fire: () => fire(a, s),
    });
  }
  override async onSendToPlugin(ev: SendToPluginEvent<any, MonkeySettings>) {
    await handlePi(ev);
  }
  override onKeyUp(ev: KeyUpEvent<MonkeySettings>) {
    if (!ev.action.isKey()) return;
    const a = ev.action, s = ev.payload.settings;
    keyUp(a.id, () => void idle(a, s));
  }
}
