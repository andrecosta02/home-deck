// Sondagem somente leitura: casas e cenas (Tap-to-Run) da conta vinculada.
import { TuyaCloud } from "../lib/tuya.mjs";
const api = new TuyaCloud();
const devs = await api.listDevices();
const uid = devs.find((d) => d.uid)?.uid;
console.log("uid presente:", !!uid);
const t = async (label, path, q) => {
  try { const r = await api.request("GET", path, q); console.log("OK  ", label, JSON.stringify(r).slice(0, 1500)); return r; }
  catch (e) { console.log("ERRO", label, e.message); }
};
const homes = await t("homes", `/v1.0/users/${uid}/homes`);
for (const h of homes ?? []) {
  console.log("casa:", h.name, h.home_id ?? h.id);
  const hid = h.home_id ?? h.id;
  await t("scenes v1.1", `/v1.1/homes/${hid}/scenes`);
  await t("rule v2.0", `/v2.0/cloud/scene/rule`, { space_id: hid, page_no: 1, page_size: 50 });
}
