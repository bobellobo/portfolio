import { Schema } from "effect"
import { HttpApi, HttpApiEndpoint, HttpApiGroup, HttpApiSchema } from "effect/http-api"
import { ContentUnavailable, PublishedContent } from "./Content.ts"
import { Locale } from "./Locale.ts"

/** The public, read-only content API. Shared by the server and the browser. */
export class ContentApi extends HttpApi.make("content").add(
  HttpApiGroup.make("public").add(
    HttpApiEndpoint.get("health", "/api/health", {
      success: Schema.Struct({ status: Schema.Literal("ok") })
    }),
    /** The published content with one locale's text: `/api/content?locale=en`. */
    HttpApiEndpoint.get("content", "/api/content", {
      query: { locale: Locale },
      success: PublishedContent,
      error: ContentUnavailable.pipe(HttpApiSchema.status(503))
    })
  )
) {}
