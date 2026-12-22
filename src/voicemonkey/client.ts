import { loadSecrets } from "../../lib/secrets.mjs";
import { t } from "../core/i18n.js";

export class VoiceMonkeyError extends Error {
  constructor(public short: string, message: string) { super(message); }
}

/** Dispara um Routine Trigger. API v3; token no header (nunca na URL). Sem retry. */
export async function triggerMonkey(device: string): Promise<void> {
  let token: string | undefined;
  try { token = loadSecrets().voiceMonkeyToken; } catch { /* tratado abaixo */ }
  if (!token) throw new VoiceMonkeyError(t("noToken"), "Token Voice Monkey nao configurado (npm run setup)");
  let res: Response;
  try {
    res = await fetch("https://api-v3.voicemonkey.io/trigger", {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
      body: JSON.stringify({ device }),
      signal: AbortSignal.timeout(10_000),
    });
  } catch (e) { throw new VoiceMonkeyError(t("noNet"), String(e)); }
  if (res.ok) return;
  const body = await res.text().catch(() => "");
  if (res.status === 401) throw new VoiceMonkeyError(t("badToken"), body);
  if (res.status === 429) throw new VoiceMonkeyError(t("limit"), body);
  throw new VoiceMonkeyError(`${t("err")} ${res.status}`, body);
}
