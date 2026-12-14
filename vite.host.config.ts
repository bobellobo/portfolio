import { builtinModules } from "node:module"
import { defineConfig } from "vite"

// The production server as one bundle: `host/main.ts`, the server entry it
// imports (`dist/server/index.js`, from the main build) and every JS
// dependency, tree-shaken. Runs after `vite build`. The Docker image then
// needs `dist/` and `sharp` only, not the whole `node_modules`.
//
// `sharp` stays external: it loads a native binary (libvips).
export default defineConfig({
  // Not the app's config: no Tailwind, no server-rendering plugin.
  configFile: false,
  publicDir: false,
  logLevel: "warn",
  ssr: {
    noExternal: true,
    external: ["sharp"]
  },
  build: {
    ssr: "host/main.ts",
    outDir: "dist/host",
    emptyOutDir: true,
    target: "node24",
    minify: false,
    sourcemap: false,
    rollupOptions: {
      external: ["sharp", ...builtinModules, ...builtinModules.map((name) => `node:${name}`)],
      output: { entryFileNames: "main.js", chunkFileNames: "chunks/[name]-[hash].js" }
    }
  }
})
