/// <reference types="effect/ui/html/HtmlServerViteDocument" />
import { Layer } from "effect"
import { layerHttp } from "effect/ui/html/HtmlServerHttp"
import { document } from "virtual:effect/ui/document"
import { App } from "./App.ts"
import { AppRoute } from "./routes.ts"
import { ContentApiLive } from "./server/ContentApiLive.ts"
import { ContentSourceSql } from "./server/ContentSourceSql.ts"
import { DatabaseLive } from "./server/Database.ts"

// The whole server: the JSON API and the server-rendered pages on one
// HttpRouter. In dev Vite runs it per request; `vite build` bundles it into
// `dist/server/index.js`, which `host/main.ts` serves in production.
export default Layer.mergeAll(
  ContentApiLive,
  layerHttp(App, { routes: AppRoute, budget: "300 millis", document })
).pipe(
  Layer.provide(ContentSourceSql),
  Layer.provide(DatabaseLive)
)

// Pages are rendered per request from the database, so nothing is prerendered.
export const prerender: ReadonlyArray<string> = []
