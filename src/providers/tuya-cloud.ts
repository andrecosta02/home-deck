import { TuyaCloud, TuyaError } from "../../lib/tuya.mjs";
import { health } from "../core/health.js";
import { ProviderError, type DeviceInfo, type DeviceProvider, type DeviceState, type SceneInfo, type SceneProvider } from "./provider.js";

const SWITCH_RE = /^switch(_led|_\d+)?$/;
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

function translate(e: unknown): ProviderError {
  if (e instanceof ProviderError) return e;
  if (e instanceof TuyaError) {
    const c = String(e.code);
    if (c === "28841002") { health.setExpired(true); return new ProviderError("expired", "API expirada"); }
    if (c === "NETWORK") return new ProviderError("network", "Sem internet");
    if (c === "1106") return new ProviderError("permission", "Sem permissao");
    if (/quota/i.test(e.message)) return new ProviderError("quota", "Cota esgotada");
    return new ProviderError("other", e.message);
  }
  const msg = e instanceof Error ? e.message : String(e);
  if (/Segredos nao configurados/i.test(msg)) return new ProviderError("secrets", "Configurar chaves");
  return new ProviderError("other", msg);
}

export class TuyaCloudProvider implements DeviceProvider, SceneProvider {
  #api: TuyaCloud | null = null;

  #client() { return (this.#api ??= new TuyaCloud()); }
  /** Recarrega as chaves (apos `npm run setup`). */
  reset() { this.#api = null; }

  async #run<T>(fn: (api: TuyaCloud) => Promise<T>): Promise<T> {
    try { const r = await fn(this.#client()); health.setExpired(false); return r; }
    catch (e) { throw translate(e); }
  }

  listDevices(): Promise<DeviceInfo[]> {
    return this.#run(async (a) => {
      const raw = await a.listDevices();
      const out: DeviceInfo[] = [];
      for (const d of raw) {
        const status: any[] = d.status ?? [];
        const codes = status.filter((s) => SWITCH_RE.test(s.code) && typeof s.value === "boolean").map((s) => s.code as string);
        if (status.length > 0 && codes.length === 0) continue; // sensores, controles IR etc.: nada para ligar
        let names: Record<string, string> = {};
        if (codes.length > 1) { try { names = await a.getChannelNames(d.id); } catch { /* usa o codigo */ } }
        out.push({ id: d.id, name: d.name, category: d.category, online: !!d.online, channels: codes.map((code) => ({ code, name: names[code] })) });
      }
      return out;
    });
  }

  listScenes(): Promise<SceneInfo[]> { return this.#run((a) => a.listScenes()); }
  async triggerScene(id: string) { await this.#run((a) => a.triggerScene(id)); }

  getState(id: string, code?: string): Promise<DeviceState> {
    return this.#run(async (a) => {
      const d = await a.getDevice(id);
      const sw = (d.status ?? []).find((s: any) => (code ? s.code === code : SWITCH_RE.test(s.code)) && typeof s.value === "boolean");
      return { online: !!d.online, on: sw ? (sw.value as boolean) : null };
    });
  }

  async #code(id: string, code?: string) {
    if (code) return code;
    const d = await this.#run((a) => a.getDevice(id));
    return (d.status ?? []).find((s: any) => SWITCH_RE.test(s.code))?.code ?? "switch_1";
  }

  async setSwitch(id: string, on: boolean, ch?: string) {
    const code = await this.#code(id, ch);
    await this.#run((a) => a.sendCommands(id, [{ code, value: on }]));
  }

  async pulse(id: string, ms: number, ch?: string) {
    const code = await this.#code(id, ch);
    let failure: unknown = null;
    try { await this.#run((a) => a.sendCommands(id, [{ code, value: true }])); }
    catch (e) { failure = e; }
    // Mesmo se o "ligar" falhou, tenta deixar o contato aberto; nunca repete o "ligar".
    await sleep(failure ? 0 : ms);
    try { await this.#run((a) => a.sendCommands(id, [{ code, value: false }])); }
    catch (e) { failure ??= e; }
    if (failure) throw failure;
  }
}

export const provider = new TuyaCloudProvider();
