export type Status = Record<string, unknown>;

const num = (v: unknown) => (typeof v === "number" && Number.isFinite(v) ? v : null);

/** Codigos conhecidos (primeiro encontrado vence) e escala padrao se a especificacao nao disser. */
export const TEMP_CODES: [string, number][] = [["va_temperature", 1], ["temp_current", 0], ["temp_value", 0]];
export const HUM_CODES: [string, number][] = [["va_humidity", 1], ["humidity_value", 0], ["humidity_current", 0], ["humidity", 0]];
export const DOOR_CODES = ["doorcontact_state"];
export const BATTERY_CODES = ["battery_percentage", "va_battery"];

const find = (st: Status, list: [string, number][]) => list.find(([c]) => c in st);

/** `scales`: escala vinda da especificacao do dispositivo (valor real = bruto / 10^escala). */
export function readTemp(st: Status, scales: Record<string, number> = {}): number | null {
  const f = find(st, TEMP_CODES); if (!f) return null;
  const v = num(st[f[0]]); return v === null ? null : v / 10 ** (scales[f[0]] ?? f[1]);
}
export function readHumidity(st: Status, scales: Record<string, number> = {}): number | null {
  const f = find(st, HUM_CODES); if (!f) return null;
  const v = num(st[f[0]]); return v === null ? null : v / 10 ** (scales[f[0]] ?? f[1]);
}
/** true = aberto. */
export function readDoorOpen(st: Status): boolean | null {
  const c = DOOR_CODES.find((x) => x in st);
  return c && typeof st[c] === "boolean" ? (st[c] as boolean) : null;
}
/** Porcentagem da bateria; "low" vira 10 e "normal"/"high" ficam nulos (sem numero). */
export function readBattery(st: Status): { pct: number | null; low: boolean } {
  const c = BATTERY_CODES.find((x) => x in st);
  if (c) { const p = num(st[c]); if (p !== null) return { pct: p, low: p <= 20 }; }
  if (st.battery_state === "low") return { pct: null, low: true };
  return { pct: null, low: false };
}

/** Dispositivo tem algum dado de sensor que sabemos ler? */
export const isSensor = (st: Status) =>
  !!(find(st, TEMP_CODES) || find(st, HUM_CODES) || DOOR_CODES.some((c) => c in st));
export const isDoorSensor = (st: Status) => DOOR_CODES.some((c) => c in st);
