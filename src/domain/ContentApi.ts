import { Schema } from "effect"
import { HttpApi, HttpApiEndpoint, HttpApiGroup, HttpApiSchema } from "effect/http-api"
import { PublishedContent } from "./Content.ts"

/** Nothing has been published yet, or the published content can't be read. */
export class ContentUnavailable extends Schema.TaggedError<ContentUnavailable>()("ContentUnavailable", {}) {}

/** The public, read-only content API. Shared by the server and the browser. */
export class ContentApi extends HttpApi.make("content").add(
  HttpApiGroup.make("public").add(
    HttpApiEndpoint.get("health", "/api/health", {
      success: Schema.Struct({ status: Schema.Literal("ok") })
    }),
    HttpApiEndpoint.get("content", "/api/content", {
      success: PublishedContent,
      error: ContentUnavailable.pipe(HttpApiSchema.status(503))
    })
  )
) {}
