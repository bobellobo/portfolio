import { DevToolsVite } from "@effect/ui-devtools/node"
import tailwindcss from "@tailwindcss/vite"
import { plugin as htmlServer } from "effect/ui/html/HtmlServerVite"
import { existsSync } from "node:fs"
import { defineConfig } from "vite"

// Server settings such as ADMIN_PASSWORD_HASH, for the dev server. Node's
// loader, not Vite's: Vite expands `$` inside values, and hashes contain it.
if (existsSync(".env")) process.loadEnvFile(".env")

export default defineConfig({
  plugins: [
    tailwindcss(),
    // Renders pages on the server in dev and builds `dist/server/index.js`.
    htmlServer({ entry: "/src/entry.server.ts", serverOutDir: "dist/server" }),
    // Inspector overlay in dev; workbench of `*.cases.ts` at /__workbench/.
    DevToolsVite.plugin({
      workbench: { cases: "/src/**/*.cases.ts", setup: "/src/styles.css" }
    })
  ],
  build: { outDir: "dist/client" },
  server: { port: 5173 }
})
