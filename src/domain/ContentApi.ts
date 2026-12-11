import { Schema } from "effect"
import { HttpApi, HttpApiEndpoint, HttpApiGroup, HttpApiSchema } from "effect/http-api"
import { Locale } from "./Locale.ts"
import { ContentUnavailable, Site } from "./Site.ts"

/** The public, read-only content API. Shared by the server and the browser. */
export class ContentApi extends HttpApi.make("content").add(
  HttpApiGroup.make("public").add(
    HttpApiEndpoint.get("health", "/api/health", {
      success: Schema.Struct({ status: Schema.Literal("ok") })
    }),
    HttpApiEndpoint.get("site", "/api/site", {
      query: { locale: Locale },
      success: Site,
      error: ContentUnavailable.pipe(HttpApiSchema.status(503))
    })
  )
) {}
