import { build } from "esbuild";

/**
 * Empaqueta `sw/service-worker.ts` → `public/sw.js` antes de `next build`.
 * La versión cambia en cada build: el navegador ve un SW distinto, lo instala
 * y precachea el shell nuevo.
 */
const version = `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;

await build({
  entryPoints: ["sw/service-worker.ts"],
  outfile: "public/sw.js",
  bundle: true,
  minify: true,
  format: "iife",
  target: "es2020",
  legalComments: "none",
  define: { __SW_VERSION__: JSON.stringify(version) },
  logLevel: "warning",
});

console.log(`[sw] public/sw.js · versión ${version}`);
