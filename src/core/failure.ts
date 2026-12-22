import { ProviderError } from "../providers/provider.js";
import { t } from "./i18n.js";
import type { Look } from "./render.js";

/** Aparencia de uma tecla quando a chamada falhou. */
export function failLook(e: unknown): { look: Look; sub: string } {
  if (e instanceof ProviderError) {
    if (e.kind === "expired") return { look: "danger", sub: t("expired") };
    if (e.kind === "network") return { look: "offline", sub: t("noNet") };
    return { look: "error", sub: e.message.slice(0, 14) };
  }
  return { look: "error", sub: t("err") };
}
