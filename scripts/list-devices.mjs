import { TuyaCloud } from "../lib/tuya.mjs";
try {
  const devs = await new TuyaCloud().listDevices();
  console.table(devs.map((d) => ({ nome: d.name, id: d.id, categoria: d.category, online: d.online, subdisp: !!d.sub })));
  console.log(devs.length, "dispositivos");
} catch (e) { console.error(e.message); process.exit(1); }
