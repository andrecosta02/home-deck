import streamDeck, {
  action, SingletonAction,
  type KeyAction, type KeyDownEvent, type SendToPluginEvent, type WillAppearEvent, type WillDisappearEvent,
} from "@elgato/streamdeck";
import { loadSecrets, saveSecrets } from "../../lib/secrets.mjs";
import { renderKey, type Look } from "../core/render.js";
import { provider } from "../providers/tuya-cloud.js";

type Secrets = { tuyaEndpoint?: string; tuyaAccessId?: string; tuyaAccessSecret?: string; voiceMonkeyToken?: string };
const DEFAULT_ENDPOINT = "https://openapi.tuyaus.com";

const visible = new Map<string, KeyAction<Record<string, never>>>();

function read(): Secrets { try { return loadSecrets(); } catch { return {}; } }

/** Nunca devolve valores de segredo ao painel: so se existem. */
function status() {
  const s = read();
  return {
    endpoint: s.tuyaEndpoint ?? DEFAULT_ENDPOINT,
    hasId: !!s.tuyaAccessId, hasSecret: !!s.tuyaAccessSecret, hasToken: !!s.voiceMonkeyToken,
  };
}

function draw(a: KeyAction<Record<string, never>>, look?: Look, sub?: string) {
  const st = status();
  const ok = st.hasId && st.hasSecret;
  return a.setImage(renderKey({ icon: "power", look: look ?? (ok ? "ok" : "warn"), name: "Configurar", sub: sub ?? (ok ? "Chaves ok" : "Faltam chaves") }));
}

async function testConnection(): Promise<{ ok: boolean; message: string }> {
  provider.reset();
  try {
    const n = (await provider.listDevices()).length;
    return { ok: true, message: `Conexão OK: ${n} dispositivos ligáveis encontrados.` };
  } catch (e) { return { ok: false, message: `Falhou: ${e instanceof Error ? e.message : String(e)}` }; }
}

@action({ UUID: "com.andre.homedeck.setup" })
export class Setup extends SingletonAction {
  override async onWillAppear(ev: WillAppearEvent) {
    if (!ev.action.isKey()) return;
    const a = ev.action as KeyAction<Record<string, never>>;
    visible.set(a.id, a); await draw(a);
  }
  override onWillDisappear(ev: WillDisappearEvent) { visible.delete(ev.action.id); }

  /** Tocar na tecla testa a conexao com a Tuya. */
  override async onKeyDown(ev: KeyDownEvent) {
    if (!ev.action.isKey()) return;
    const a = ev.action as KeyAction<Record<string, never>>;
    await a.setImage(renderKey({ icon: "power", look: "busy", name: "Configurar", sub: "Testando" }));
    const r = await testConnection();
    await draw(a, r.ok ? "ok" : "error", r.ok ? "Conexão OK" : "Falhou");
    if (!r.ok) await a.showAlert();
    setTimeout(() => void draw(a), 3000);
  }

  override async onSendToPlugin(ev: SendToPluginEvent<any, Record<string, never>>) {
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
          visible.forEach((a) => void draw(a));
          return void (await streamDeck.ui.sendToPropertyInspector({ event: "saveSecrets", ok: true, message: "Chaves salvas (cifradas no seu usuário do Windows).", ...status() }));
        } catch (e) {
          return void (await streamDeck.ui.sendToPropertyInspector({ event: "saveSecrets", ok: false, message: `Erro ao salvar: ${e instanceof Error ? e.message : e}` }));
        }
      }
      case "testConnection": {
        const r = await testConnection();
        return void (await streamDeck.ui.sendToPropertyInspector({ event: "testConnection", ...r }));
      }
    }
  }
}
