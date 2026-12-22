import streamDeck, {
  action, SingletonAction,
  type KeyAction, type KeyDownEvent, type SendToPluginEvent, type WillAppearEvent, type WillDisappearEvent,
} from "@elgato/streamdeck";
import { loadSecrets, saveSecrets } from "../../lib/secrets.mjs";
import { onLangChange, t } from "../core/i18n.js";
import { handlePi } from "../core/pi.js";
import { renderKey, type Look } from "../core/render.js";
import { saveGlobal } from "../core/settings.js";
import { provider } from "../providers/tuya-cloud.js";

type Secrets = { tuyaEndpoint?: string; tuyaAccessId?: string; tuyaAccessSecret?: string; voiceMonkeyToken?: string };
const DEFAULT_ENDPOINT = "https://openapi.tuyaus.com";

type K = KeyAction<Record<string, never>>;
const visible = new Map<string, K>();

function read(): Secrets { try { return loadSecrets(); } catch { return {}; } }

/** Nunca devolve valores de segredo ao painel: so se existem. */
function status() {
  const s = read();
  return {
    endpoint: s.tuyaEndpoint ?? DEFAULT_ENDPOINT,
    hasId: !!s.tuyaAccessId, hasSecret: !!s.tuyaAccessSecret, hasToken: !!s.voiceMonkeyToken,
  };
}

function draw(a: K, look?: Look, sub?: string) {
  const st = status();
  const ok = st.hasId && st.hasSecret;
  return a.setImage(renderKey({ icon: "power", look: look ?? (ok ? "ok" : "warn"), name: t("setup"), sub: sub ?? (ok ? t("keysOk") : t("keysMissing")) }));
}

async function testConnection(): Promise<{ ok: boolean; message: string }> {
  provider.reset();
  try {
    const n = (await provider.listDevices()).length;
    return { ok: true, message: t("msgConnOk", { n }) };
  } catch (e) { return { ok: false, message: t("msgConnFail", { e: e instanceof Error ? e.message : String(e) }) }; }
}

const redrawAll = () => visible.forEach((a) => void draw(a));
onLangChange(redrawAll);

/** Hoje + 6 meses (a extensao do periodo de teste da Tuya), como AAAA-MM-DD. */
function sixMonthsFromToday(): string {
  const d = new Date();
  d.setMonth(d.getMonth() + 6);
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

@action({ UUID: "com.andre.homedeck.setup" })
export class Setup extends SingletonAction {
  override async onWillAppear(ev: WillAppearEvent) {
    if (!ev.action.isKey()) return;
    const a = ev.action as K;
    visible.set(a.id, a); await draw(a);
  }
  override onWillDisappear(ev: WillDisappearEvent) { visible.delete(ev.action.id); }

  /** Tocar na tecla testa a conexao com a Tuya. */
  override async onKeyDown(ev: KeyDownEvent) {
    if (!ev.action.isKey()) return;
    const a = ev.action as K;
    await a.setImage(renderKey({ icon: "power", look: "busy", name: t("setup"), sub: t("testing") }));
    const r = await testConnection();
    await draw(a, r.ok ? "ok" : "error", r.ok ? t("connOk") : t("failed"));
    if (!r.ok) await a.showAlert();
    setTimeout(() => void draw(a), 3000);
  }

  override async onSendToPlugin(ev: SendToPluginEvent<any, Record<string, never>>) {
    if (await handlePi(ev)) return;
    const p = ev.payload as any;
    switch (p?.event) {
      case "getSecretsStatus":
        return void (await streamDeck.ui.sendToPropertyInspector({ event: "getSecretsStatus", ...status() }));
      case "saveSecrets": {
        try {
          const cur = read();
          const next: Secrets = { ...cur };
          if (p.endpoint) next.tuyaEndpoint = String(p.endpoint);
          if (p.accessId) next.tuyaAccessId = String(p.accessId).trim();
          if (p.accessSecret) next.tuyaAccessSecret = String(p.accessSecret).trim();
          if (p.token) next.voiceMonkeyToken = String(p.token).trim();
          if (!next.tuyaEndpoint) next.tuyaEndpoint = DEFAULT_ENDPOINT;
          saveSecrets(next);
          provider.reset();
          redrawAll();
          return void (await streamDeck.ui.sendToPropertyInspector({ event: "saveSecrets", ok: true, message: t("msgSaved"), ...status() }));
        } catch (e) {
          return void (await streamDeck.ui.sendToPropertyInspector({ event: "saveSecrets", ok: false, message: t("msgSaveErr", { e: e instanceof Error ? e.message : String(e) }) }));
        }
      }
      case "testConnection": {
        const r = await testConnection();
        return void (await streamDeck.ui.sendToPropertyInspector({ event: "testConnection", ...r }));
      }
      case "resetColors": {
        await saveGlobal({ colorOn: "", colorOff: "", colorBg: "" });
        return void (await streamDeck.ui.sendToPropertyInspector({ event: "resetColors", ok: true }));
      }
      case "renewedToday": {
        const d = sixMonthsFromToday();
        await saveGlobal({ expiryDate: d });
        return void (await streamDeck.ui.sendToPropertyInspector({ event: "renewedToday", ok: true, date: d, message: t("msgRenewed", { d }) }));
      }
    }
  }
}
