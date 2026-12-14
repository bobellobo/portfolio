/// <reference types="effect/ui/html/HtmlServerViteDocument" />
import { NodeServices } from "@effect/platform-node"
import { Layer } from "effect"
import type { HtmlServer } from "effect/ui/html"
import { layerHttp } from "effect/ui/html/HtmlServerHttp"
import { document } from "virtual:effect/ui/document"
import { App } from "./App.ts"
import { AppRoute } from "./routes.ts"
import { AdminApiLive, AdminAuthServices } from "./server/AdminApiLive.ts"
import { ContentApiLive } from "./server/ContentApiLive.ts"
import { ContentSourceSql } from "./server/ContentSourceSql.ts"
import { ContentStore } from "./server/ContentStore.ts"
import { DatabaseLive } from "./server/Database.ts"
import { DocumentRoutes, DocumentStore } from "./server/DocumentStore.ts"
import { MediaRoutes, MediaStore } from "./server/MediaStore.ts"
import { RootRedirect, SeoRoutes } from "./server/SeoRoutes.ts"
import { SocialCardRenderer, SocialCardRoutes } from "./server/SocialCards.ts"

/**
 * Pages say their own status: a status screen (not found, unavailable)
 * carries `data-http-status`. A render that failed is a 500.
 */
const status = (_route: AppRoute, rendered: HtmlServer.Rendered<unknown>): number => {
  if (rendered.failures.length > 0) return 500
  const match = /data-http-status="(\d{3})"/.exec(rendered.html)
  return match === null ? 200 : Number(match[1])
}

// The whole server: the JSON APIs, media files, sitemap and robots.txt, link
// preview images, and the server-rendered pages on one HttpRouter. In dev Vite runs it per request; `vite build` bundles it
// into `dist/server/index.js`, which `host/main.ts` serves in production.
export default Layer.mergeAll(
  ContentApiLive,
  AdminApiLive,
  MediaRoutes,
  DocumentRoutes,
  RootRedirect,
  SeoRoutes,
  SocialCardRoutes,
  layerHttp(App, { routes: AppRoute, budget: "300 millis", document, status })
).pipe(
  Layer.provide(ContentSourceSql),
  Layer.provide([
    ContentStore.layer,
    MediaStore.layer,
    DocumentStore.layer,
    SocialCardRenderer.layer,
    AdminAuthServices
  ]),
  Layer.provide(DatabaseLive),
  Layer.provide(NodeServices.layer)
)

// Pages are rendered per request from the database, so nothing is prerendered.
export const prerender: ReadonlyArray<string> = []
