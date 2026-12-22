import {
  action, SingletonAction,
  type KeyAction, type SendToPluginEvent, type WillAppearEvent, type WillDisappearEvent,
} from "@elgato/streamdeck";
import { expiryInfo } from "../core/expiry.js";
import { health } from "../core/health.js";
import { onLangChange, t } from "../core/i18n.js";
import { handlePi } from "../core/pi.js";
import { renderKey } from "../core/render.js";
import { onGlobal } from "../core/settings.js";

type K = KeyAction<Record<string, never>>;
const visible = new Map<string, K>();

function draw(a: K) {
  const info = expiryInfo();
  return a.setImage(renderKey({ icon: "bell", look: info.look, name: t("apiName"), sub: info.sub }));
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
