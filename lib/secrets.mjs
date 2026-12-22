// Segredos cifrados com DPAPI (escopo: usuario atual do Windows), fora do projeto.
import { spawnSync } from "node:child_process";
import { mkdirSync, readFileSync, writeFileSync, existsSync } from "node:fs";
import { join } from "node:path";

export const SECRETS_DIR = join(process.env.APPDATA ?? "", "HomeDeck");
export const SECRETS_FILE = join(SECRETS_DIR, "secrets.dat");

const PS = (body) =>
  `Add-Type -AssemblyName System.Security; $in=[Console]::In.ReadToEnd().Trim(); ${body}`;

function ps(script, input) {
  const r = spawnSync("powershell.exe", ["-NoProfile", "-NonInteractive", "-Command", script], {
    input, encoding: "utf8",
  });
  if (r.status !== 0) throw new Error("DPAPI falhou: " + (r.stderr || "").trim());
  return r.stdout.trim();
}

const enc = PS(
  "[Convert]::ToBase64String([Security.Cryptography.ProtectedData]::Protect([Convert]::FromBase64String($in),$null,'CurrentUser'))"
);
const dec = PS(
  "[Convert]::ToBase64String([Security.Cryptography.ProtectedData]::Unprotect([Convert]::FromBase64String($in),$null,'CurrentUser'))"
);

export function saveSecrets(obj) {
  const b64 = Buffer.from(JSON.stringify(obj), "utf8").toString("base64");
  mkdirSync(SECRETS_DIR, { recursive: true });
  writeFileSync(SECRETS_FILE, ps(enc, b64), "utf8");
}

export function loadSecrets() {
  if (!existsSync(SECRETS_FILE)) throw new Error("Segredos nao configurados. Rode: npm run setup");
  const b64 = ps(dec, readFileSync(SECRETS_FILE, "utf8"));
  return JSON.parse(Buffer.from(b64, "base64").toString("utf8"));
}
