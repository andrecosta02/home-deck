export class TuyaError extends Error { code: number | string; }
export class TuyaCloud {
  constructor(secrets?: Record<string, string>);
  request(method: string, path: string, query?: Record<string, unknown>, body?: unknown): Promise<any>;
  listDevices(): Promise<any[]>;
  getDevice(id: string): Promise<any>;
  listScenes(): Promise<{ id: string; name: string; homeId: number; homeName: string }[]>;
  triggerScene(sceneId: string): Promise<any>;
  getChannelNames(id: string): Promise<Record<string, string>>;
  getSpecs(id: string): Promise<Record<string, { min?: number; max?: number; scale?: number; step?: number; unit?: string }>>;
  getStatus(id: string): Promise<{ code: string; value: unknown }[]>;
  sendCommands(id: string, commands: { code: string; value: unknown }[]): Promise<any>;
}
