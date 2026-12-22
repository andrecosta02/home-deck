import streamDeck from "@elgato/streamdeck";
import { onGlobal, settings } from "./settings.js";

export type Lang = "en" | "pt";

/** [ingles, portugues]. Textos curtos: precisam caber na tecla (144 px). */
const D = {
  choose: ["Choose", "Escolher"],
  chooseScene: ["Pick scene", "Escolher cena"],
  chooseSensor: ["Pick sensor", "Escolher sensor"],
  chooseGroup: ["Group", "Grupo"],
  chooseLight: ["Pick light", "Escolher luz"],
  setup: ["Setup", "Configurar"],
  hold: ["Hold", "Segurar"],
  tap: ["Tap", "Toque"],
  keepHolding: ["Keep holding…", "Segure…"],
  on: ["On", "Ligado"],
  off: ["Off", "Desligado"],
  offline: ["Offline", "Offline"],
  sending: ["Sending", "Enviando"],
  triggered: ["Triggered", "Acionado"],
  done: ["Done", "Executado"],
  sent: ["Sent", "Enviado"],
  expired: ["Expired", "Expirado"],
  noNet: ["No internet", "Sem internet"],
  noPerm: ["No permission", "Sem permissao"],
  quota: ["Quota used up", "Cota esgotada"],
  cfgKeys: ["Set up keys", "Configurar chaves"],
  err: ["Error", "Erro"],
  noToken: ["No token", "Sem token"],
  badToken: ["Bad token", "Token invalido"],
  limit: ["Limit", "Limite"],
  apiName: ["Tuya API", "API Tuya"],
  setDate: ["Set date", "Informar data"],
  badDate: ["Invalid date", "Data invalida"],
  daysLeft1: ["1 day left", "expira em 1 dia"],
  daysLeftN: ["{n} days left", "expira em {n} dias"],
  keysOk: ["Keys OK", "Chaves ok"],
  keysMissing: ["Keys missing", "Faltam chaves"],
  testing: ["Testing", "Testando"],
  connOk: ["Connected", "Conexão OK"],
  failed: ["Failed", "Falhou"],
  open: ["Open", "Aberto"],
  closed: ["Closed", "Fechado"],
  sensorOff: ["Sensor off", "Sensor off"],
  lowBat: ["Low battery", "Bateria fraca"],
  battery: ["Battery", "Bateria"],
  humidity: ["Humidity", "Umidade"],
  temperature: ["Temperature", "Temperatura"],
  brightness: ["Brightness", "Brilho"],
  colorTemp: ["Color temp", "Temp. cor"],
  noData: ["No data", "Sem dados"],
  nOn: ["{a}/{b} on", "{a}/{b} ligados"],
  partial: ["{a}/{b} ok", "{a}/{b} ok"],
  noMembers: ["Pick devices", "Escolher itens"],
  // Mensagens do painel de configuracao
  msgSaved: ["Keys saved (encrypted for your Windows user).", "Chaves salvas (cifradas no seu usuário do Windows)."],
  msgSaveErr: ["Could not save: {e}", "Erro ao salvar: {e}"],
  msgConnOk: ["Connection OK: {n} switchable devices found.", "Conexão OK: {n} dispositivos ligáveis encontrados."],
  msgConnFail: ["Failed: {e}", "Falhou: {e}"],
  msgRenewed: ["Expiry set to {d}.", "Validade definida para {d}."],
  // Listas dos paineis
  iconAuto: ["Automatic (state symbol)", "Automático (símbolo do estado)"],
  holdYes: ["Yes, press and hold to activate", "Sim, apertar e segurar para acionar"],
  holdNo: ["No, a tap activates", "Não, um toque aciona"],
  holdAuto: ["Automatic (yes for gates, no for the rest)", "Automático (sim no portão, não nos demais)"],
  modeToggle: ["On/off (lamp, outlet)", "Liga/desliga (lâmpada, tomada)"],
  modePulse: ["Pulse (gate)", "Pulso (portão)"],
  alertAuto: ["Automatic (on for gates)", "Automático (ligado no portão)"],
  alertYes: ["Yes, turn red when offline", "Sim, ficar vermelha se offline"],
  alertNo: ["No", "Não"],
  noSensor: ["None", "Nenhum"],
  showAuto: ["Automatic", "Automático"],
  langAuto: ["Automatic (follow Stream Deck)", "Automático (segue o Stream Deck)"],
  propBright: ["Brightness", "Brilho"],
  propTemp: ["Color temperature", "Temperatura da luz"],
  dimSteps: ["Steps (each tap goes up, then off)", "Etapas (cada toque sobe, depois desliga)"],
  dimUp: ["Increase (+)", "Aumentar (+)"],
  dimDown: ["Decrease (−)", "Diminuir (−)"],
  slotNone: ["Empty", "Vazio"],
  slotExpiry: ["API validity", "Validade da API"],
  slotSensor: ["Sensor reading", "Leitura de sensor"],
  slotDevice: ["Device on/off", "Dispositivo ligado/desligado"],
  errPrefix: ["Error: {e}", "Erro: {e}"],
  offlineTag: [" (offline)", " (offline)"],
} as const satisfies Record<string, readonly [string, string]>;

export type Key = keyof typeof D;

let lang: Lang = "en";
const listeners = new Set<() => void>();

function resolve(setting?: string): Lang {
  if (setting === "en") return "en";
  if (setting === "pt") return "pt";
  const app = String((streamDeck.info as any)?.application?.language ?? "en").toLowerCase();
  return app.startsWith("pt") ? "pt" : "en";
}

export const getLang = () => lang;

export function t(key: Key, vars?: Record<string, string | number>): string {
  let s: string = D[key][lang === "pt" ? 1 : 0];
  if (vars) for (const [k, v] of Object.entries(vars)) s = s.replace(`{${k}}`, String(v));
  return s;
}

/** Chama `fn` quando o idioma efetivo muda (para redesenhar as teclas). */
export const onLangChange = (fn: () => void) => { listeners.add(fn); return () => listeners.delete(fn); };

/** Redesenha as teclas quando o idioma ou as cores mudam. */
let sig = "";
onGlobal(() => {
  lang = resolve(settings.language);
  const next = `${lang}|${settings.colorOn}|${settings.colorOff}|${settings.colorBg}`;
  if (next !== sig) { sig = next; listeners.forEach((l) => l()); }
});
