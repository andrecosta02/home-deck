import { createHash, createHmac, randomUUID } from "node:crypto";
import { loadSecrets } from "./secrets.mjs";

const sha256 = (s) => createHash("sha256").update(s).digest("hex");

export class TuyaError extends Error {
  constructor(code, msg) { super(`Tuya ${code}: ${msg}`); this.code = code; }
}

export class TuyaCloud {
  constructor(s = loadSecrets()) { this.s = s; this.token = null; this.exp = 0; }

  async #call(method, path, query = {}, body, withToken = true) {
    const qs = Object.keys(query).sort().map((k) => `${k}=${query[k]}`).join("&");
    const url = qs ? `${path}?${qs}` : path;
    const t = Date.now().toString(), nonce = randomUUID();
    const payload = body ? JSON.stringify(body) : "";
    const stringToSign = [method, sha256(payload), "", url].join("\n");
    const tok = withToken ? this.token : "";
    const sign = createHmac("sha256", this.s.tuyaAccessSecret)
      .update(this.s.tuyaAccessId + tok + t + nonce + stringToSign).digest("hex").toUpperCase();
    const headers = { client_id: this.s.tuyaAccessId, sign, t, nonce, sign_method: "HMAC-SHA256" };
    if (withToken) headers.access_token = tok;
    if (body) headers["Content-Type"] = "application/json";
    let res;
    try { res = await fetch(this.s.tuyaEndpoint + url, { method, headers, body: payload || undefined, signal: AbortSignal.timeout(10_000) }); }
    catch (e) { throw new TuyaError("NETWORK", e?.message ?? "sem rede"); }
    const j = await res.json();
    if (!j.success) throw new TuyaError(j.code, j.msg);
    return j.result;
  }

  async #ensureToken() {
    if (this.token && Date.now() < this.exp - 60_000) return;
    this.token = null;
    const r = await this.#call("GET", "/v1.0/token", { grant_type: 1 }, undefined, false);
    this.token = r.access_token; this.exp = Date.now() + r.expire_time * 1000;
  }

  async request(method, path, query, body) { await this.#ensureToken(); return this.#call(method, path, query, body); }

  async listDevices() {
    const all = []; let last = "";
    do {
      const r = await this.request("GET", "/v1.0/iot-01/associated-users/devices", last ? { last_row_key: last, size: 50 } : { size: 50 });
      all.push(...(r.devices ?? [])); last = r.has_more ? r.last_row_key : "";
    } while (last);
    return all;
  }
  getDevice(id) { return this.request("GET", `/v1.0/devices/${id}`); }
  async #uid() {
    if (!this.uid) this.uid = (await this.listDevices()).find((d) => d.uid)?.uid;
    if (!this.uid) throw new Error("UID da conta nao encontrado (sem dispositivos vinculados?)");
    return this.uid;
  }
  /** Cenas Tap-to-Run de todas as casas: [{ id, name, homeId, homeName }] */
  async listScenes() {
    const homes = await this.request("GET", `/v1.0/users/${await this.#uid()}/homes`);
    const out = [];
    for (const h of homes ?? []) {
      const hid = h.home_id ?? h.id;
      const scenes = await this.request("GET", `/v1.1/homes/${hid}/scenes`);
      for (const s of scenes ?? []) if (s.enabled !== false) out.push({ id: s.scene_id, name: s.name, homeId: hid, homeName: h.name });
    }
    return out;
  }
  triggerScene(sceneId) { return this.request("POST", `/v2.0/cloud/scene/rule/${sceneId}/actions/trigger`, {}, {}); }
  async getChannelNames(id) {
    const r = await this.request("GET", `/v2.0/cloud/thing/${id}/shadow/properties`);
    return Object.fromEntries((r.properties ?? []).filter((p) => p.custom_name).map((p) => [p.code, p.custom_name]));
  }
  /** Especificacao do dispositivo: { codigo: { min, max, scale, step, unit, ... } } (so os numericos). */
  async getSpecs(id) {
    const r = await this.request("GET", `/v1.0/devices/${id}/specifications`);
    const out = {};
    for (const f of [...(r.functions ?? []), ...(r.status ?? [])]) {
      try { out[f.code] = typeof f.values === "string" ? JSON.parse(f.values || "{}") : (f.values ?? {}); } catch { /* ignora */ }
    }
    return out;
  }
  getStatus(id) { return this.request("GET", `/v1.0/devices/${id}/status`); }
  sendCommands(id, commands) { return this.request("POST", `/v1.0/devices/${id}/commands`, {}, { commands }); }
}
