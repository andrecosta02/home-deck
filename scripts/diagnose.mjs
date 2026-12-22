// Testa varios endpoints de listagem (somente leitura).
import { TuyaCloud } from "../lib/tuya.mjs";
const api = new TuyaCloud();
const tries = [
  ["iot-03 devices", "/v1.3/iot-03/devices", { page_size: 20 }],
  ["thing device v2", "/v2.0/cloud/thing/device", { page_size: 20 }],
  ["associated-users", "/v1.0/iot-01/associated-users/devices", { size: 20 }],
];
for (const [name, path, q] of tries) {
  try {
    const r = await api.request("GET", path, q);
    const list = Array.isArray(r) ? r : r.list ?? r.devices ?? [];
    console.log(`OK   ${name}: ${list.length} itens`);
    for (const d of list.slice(0, 20)) console.log("   ", d.name ?? d.custom_name, d.id, d.category, "online=" + d.online);
  } catch (e) { console.log(`ERRO ${name}: ${e.message}`); }
}
