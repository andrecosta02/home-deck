/** Um canal ligavel de um dispositivo (ex.: switch_1, switch_2, tomada). */
export type Channel = { code: string; name?: string };
export type DeviceInfo = { id: string; name: string; category: string; online: boolean; channels: Channel[] };
export type DeviceState = { online: boolean; on: boolean | null };

/**
 * Camada de comunicacao: troque nuvem por local implementando esta interface.
 * `code` e o canal; se omitido, o provider escolhe o primeiro interruptor do dispositivo.
 */
export interface DeviceProvider {
  listDevices(): Promise<DeviceInfo[]>;
  getState(id: string, code?: string): Promise<DeviceState>;
  setSwitch(id: string, on: boolean, code?: string): Promise<void>;
  /** Pulso: liga e desliga em seguida (desliga sempre, mesmo em erro). Sem retry. */
  pulse(id: string, ms: number, code?: string): Promise<void>;
}

export type SceneInfo = { id: string; name: string; homeId: number; homeName: string };

export interface SceneProvider {
  listScenes(): Promise<SceneInfo[]>;
  /** Dispara uma cena (Tap-to-Run). Sem retry. */
  triggerScene(id: string): Promise<void>;
}

export type FailureKind = "expired" | "network" | "permission" | "secrets" | "quota" | "other";
export class ProviderError extends Error {
  constructor(public kind: FailureKind, message: string) { super(message); }
}
