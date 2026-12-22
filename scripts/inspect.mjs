// uso: node scripts/inspect.mjs <deviceId>  (somente leitura: status + funcoes)
import { TuyaCloud } from "../lib/tuya.mjs";
const api = new TuyaCloud();
for (const id of process.argv.slice(2)) {
  console.log("==", id);
  for (const [n, p] of [["status", `/v1.0/devices/${id}/status`], ["funcoes", `/v1.0/devices/${id}/functions`], ["info", `/v1.0/devices/${id}`]]) {
    try {
      const r = await api.request("GET", p);
      if (n === "info") console.log("info:", { name: r.name, product: r.product_name, online: r.online, category: r.category });
      else console.log(n + ":", JSON.stringify(r));
    } catch (e) { console.log(n, "ERRO", e.message); }
  }
}
