import { build, context } from "esbuild";
const opts = {
  entryPoints: ["src/plugin.ts"], outfile: "com.andre.homedeck.sdPlugin/bin/plugin.js",
  bundle: true, platform: "node", target: "node24", format: "esm", sourcemap: true,
  banner: { js: "import { createRequire as __cr } from 'node:module'; const require = __cr(import.meta.url);" },
};
if (process.argv.includes("--watch")) { await (await context(opts)).watch(); console.log("watching..."); }
else { await build(opts); console.log("build ok"); }
