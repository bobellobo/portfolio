import { DevToolsVite } from "@effect/ui-devtools/node"
import tailwindcss from "@tailwindcss/vite"
import { plugin as htmlServer } from "effect/ui/html/HtmlServerVite"
import { defineConfig } from "vite"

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
