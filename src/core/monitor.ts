import { provider } from "../providers/tuya-cloud.js";
import type { DeviceStatus, RawDevice } from "../providers/provider.js";
import { onGlobal, pollMinutes } from "./settings.js";

/**
 * Ciclo de leitura unico: UMA chamada lista o estado e o online/offline de todos os dispositivos.
 * Teclas de estado, sensores, alerta offline e sensor do portao leem daqui (sem chamada por tecla).
 */
const snaps = new Map<string, RawDevice>();
let at = 0;
let inflight: Promise<void> | null = null;
let lastError: unknown = null;
const subs = new Set<() => void>();
const keys = new Set<string>();

export const snap = (id: string) => snaps.get(id);
export const lastFailure = () => lastError;
export const onSnapshot = (fn: () => void) => { subs.add(fn); return () => subs.delete(fn); };
const notify = () => subs.forEach((fn) => fn());

/** Atualiza tudo, salvo se o ultimo dado tiver menos de `maxAgeMs`. Nunca lanca: veja `lastFailure()`. */
export function refreshSnapshot(maxAgeMs = 0): Promise<void> {
  if (!lastError && Date.now() - at < maxAgeMs) return Promise.resolve();
  if (inflight) return inflight;
  inflight = (async () => {
    try {
      const all = await provider.getAll();
      snaps.clear();
      for (const d of all) snaps.set(d.id, d);
      at = Date.now(); lastError = null;
    } catch (e) { lastError = e; }
    finally { inflight = null; }
    notify();
  })();
  return inflight;
}

/** Grava a leitura de um unico dispositivo (ex.: sensor do portao depois do pulso). */
export function put(id: string, st: DeviceStatus) {
  const cur = snaps.get(id);
  snaps.set(id, { id, name: cur?.name ?? "", category: cur?.category ?? "", online: st.online, status: st.status });
  notify();
}

/** Teclas visiveis; sem nenhuma, o ciclo nao consulta. */
export const track = (ctx: string) => { keys.add(ctx); };
export const untrack = (ctx: string) => { keys.delete(ctx); };

let timer: NodeJS.Timeout | undefined;
function schedule() {
  clearTimeout(timer);
  timer = setTimeout(async () => { if (keys.size) await refreshSnapshot(0); schedule(); }, pollMinutes() * 60_000);
}
schedule();
onGlobal(schedule);
