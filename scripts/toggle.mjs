// uso: npm run toggle -- <deviceId> [on|off]   (sem on/off = inverte)
import { TuyaCloud } from "../lib/tuya.mjs";
const [id, mode] = process.argv.slice(2);
if (!id) { console.error("uso: npm run toggle -- <deviceId> [on|off]"); process.exit(1); }
try {
  const api = new TuyaCloud();
  const status = await api.getStatus(id);
  const sw = status.find((s) => /^switch(_led|_\d+)?$/.test(s.code) && typeof s.value === "boolean");
  if (!sw) throw new Error("Sem codigo de liga/desliga. Status: " + JSON.stringify(status));
  const value = mode ? mode === "on" : !sw.value;
  console.log(`${sw.code}: ${sw.value} -> ${value}`);
  await api.sendCommands(id, [{ code: sw.code, value }]);
  console.log("OK");
} catch (e) { console.error(e.message); process.exit(1); }
