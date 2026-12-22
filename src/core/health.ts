// Estado global da API (ex.: assinatura expirada), compartilhado entre as acoes.
type Listener = () => void;
let expired = false;
const listeners = new Set<Listener>();
export const health = {
  get expired() { return expired; },
  setExpired(v: boolean) { if (v !== expired) { expired = v; listeners.forEach((l) => l()); } },
  onChange(l: Listener) { listeners.add(l); return () => listeners.delete(l); },
};
