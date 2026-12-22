export const SECRETS_DIR: string;
export const SECRETS_FILE: string;
export function saveSecrets(obj: Record<string, string | undefined>): void;
export function loadSecrets(): Record<string, string>;
