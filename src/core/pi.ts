import streamDeck from "@elgato/streamdeck";
import { iconItems } from "./icons.js";
import { getLang, t } from "./i18n.js";

type Item = { label: string; value: string };

/** Listas dos menus dos paineis (datasource): nome do evento -> itens ja traduzidos. */
const LISTS: Record<string, () => Item[]> = {
  getIcons: iconItems,
  getHold: () => [{ label: t("holdNo"), value: "no" }, { label: t("holdYes"), value: "yes" }],
  getHoldAuto: () => [{ label: t("holdAuto"), value: "" }, { label: t("holdYes"), value: "yes" }, { label: t("holdNo"), value: "no" }],
  getTuyaMode: () => [{ label: t("modeToggle"), value: "toggle" }, { label: t("modePulse"), value: "pulse" }],
  getAlert: () => [{ label: t("alertAuto"), value: "" }, { label: t("alertYes"), value: "yes" }, { label: t("alertNo"), value: "no" }],
  getProperty: () => [{ label: t("propBright"), value: "brightness" }, { label: t("propTemp"), value: "colortemp" }],
  getDimMode: () => [{ label: t("dimSteps"), value: "steps" }, { label: t("dimUp"), value: "up" }, { label: t("dimDown"), value: "down" }],
  getShow: () => [
    { label: t("showAuto"), value: "auto" }, { label: t("temperature"), value: "temp" },
    { label: t("humidity"), value: "humidity" }, { label: t("open") + " / " + t("closed"), value: "door" },
    { label: t("battery"), value: "battery" },
  ],
  getSlotType: () => [
    { label: t("slotNone"), value: "" }, { label: t("slotExpiry"), value: "expiry" },
    { label: t("slotSensor"), value: "sensor" }, { label: t("slotDevice"), value: "device" },
  ],
  getLanguages: () => [{ label: t("langAuto"), value: "auto" }, { label: "English", value: "en" }, { label: "Português", value: "pt" }],
};

/** Responde aos pedidos comuns do painel. Devolve true se tratou o evento. */
export async function handlePi(ev: { payload?: unknown }): Promise<boolean> {
  const e = (ev.payload as any)?.event as string | undefined;
  if (!e) return false;
  if (e === "getLang") { await streamDeck.ui.sendToPropertyInspector({ event: "getLang", lang: getLang() }); return true; }
  const list = LISTS[e];
  if (!list) return false;
  await streamDeck.ui.sendToPropertyInspector({ event: e, items: list() });
  return true;
}

/** Mensagem de erro para dentro de um menu suspenso. */
export const errorItem = (e: unknown) => [{ label: t("errPrefix", { e: e instanceof Error ? e.message : String(e) }), value: "", disabled: true }];
