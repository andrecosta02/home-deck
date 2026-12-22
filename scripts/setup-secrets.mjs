import { saveSecrets, loadSecrets, SECRETS_FILE } from "../lib/secrets.mjs";

// Le uma linha do teclado. Com hide=true nao mostra o que e digitado.
function ask(question, hide = false) {
  return new Promise((resolve) => {
    process.stdout.write(question);
    const stdin = process.stdin;
    let buf = "";
    stdin.setRawMode?.(true);
    stdin.resume();
    stdin.setEncoding("utf8");
    const onData = (chunk) => {
      for (const ch of chunk) {
        if (ch === "\r" || ch === "\n") {
          stdin.setRawMode?.(false); stdin.pause(); stdin.off("data", onData);
          process.stdout.write("\n");
          return resolve(buf.trim());
        }
        if (ch === "\u0003") { process.stdout.write("\n"); process.exit(1); }
        if (ch === "\u007f" || ch === "\b") { if (buf) { buf = buf.slice(0, -1); if (!hide) process.stdout.write("\b \b"); } continue; }
        buf += ch;
        if (!hide) process.stdout.write(ch);
      }
    };
    stdin.on("data", onData);
  });
}

let cur = {};
try { cur = loadSecrets(); } catch {}
const keep = cur.tuyaAccessId ? " (Enter = manter o atual)" : "";
console.log("Configuracao dos segredos" + keep);
const defEndpoint = cur.tuyaEndpoint ?? "https://openapi.tuyaus.com";
const next = {
  tuyaEndpoint: (await ask(`Endpoint Tuya [${defEndpoint}]: `)) || defEndpoint,
  tuyaAccessId: (await ask("Access ID: ")) || cur.tuyaAccessId,
  tuyaAccessSecret: (await ask("Access Secret (nao aparece ao digitar): ", true)) || cur.tuyaAccessSecret,
  voiceMonkeyToken: (await ask("Token Voice Monkey v3 (opcional, Enter para pular): ", true)) || cur.voiceMonkeyToken,
};
if (!next.tuyaAccessId || !next.tuyaAccessSecret) { console.error("Access ID e Secret sao obrigatorios."); process.exit(1); }
saveSecrets(next);
console.log("Gravado e cifrado em", SECRETS_FILE);
