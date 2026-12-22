type Ctx = { timer?: NodeJS.Timeout; tick?: NodeJS.Timeout; fired: boolean; busy: boolean; lockUntil: number };
const ctxs = new Map<string, Ctx>();
const get = (id: string) => {
  let c = ctxs.get(id);
  if (!c) ctxs.set(id, (c = { fired: false, busy: false, lockUntil: 0 }));
  return c;
};

export type HoldOptions = {
  holdMs: number;
  /** Verdadeiro: precisa segurar; toque rapido nao faz nada. Falso: toque aciona. */
  required: boolean;
  /** Bloqueio apos o disparo (ms), usado no portao. */
  lockMs?: number;
  onProgress: (p: number) => void;
  onCancel: () => void;
  fire: () => Promise<void>;
};

async function run(c: Ctx, o: HoldOptions) {
  if (c.busy || Date.now() < c.lockUntil) return;
  c.busy = true; c.fired = true;
  try { await o.fire(); } finally { c.busy = false; c.lockUntil = Date.now() + (o.lockMs ?? 0); }
}

export function keyDown(id: string, o: HoldOptions) {
  const c = get(id);
  c.fired = false;
  if (c.busy || Date.now() < c.lockUntil) return;
  if (!o.required) { void run(c, o); return; }
  const start = Date.now();
  c.tick = setInterval(() => o.onProgress(Math.min((Date.now() - start) / o.holdMs, 1)), 200);
  c.timer = setTimeout(() => {
    clearInterval(c.tick); c.timer = undefined;
    void run(c, o); // dispara uma unica vez; continuar segurando nao repete
  }, o.holdMs);
}

export function keyUp(id: string, onCancel: () => void) {
  const c = get(id);
  if (c.timer) { clearTimeout(c.timer); clearInterval(c.tick); c.timer = undefined; onCancel(); }
}

export function forget(id: string) {
  const c = ctxs.get(id);
  if (c) { clearTimeout(c.timer); clearInterval(c.tick); ctxs.delete(id); }
}
