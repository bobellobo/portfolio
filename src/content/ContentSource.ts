import type { PublishedContent } from "#domain/Content"
import { ContentApi, ContentUnavailable } from "#domain/ContentApi"
import { Context, Effect, Layer } from "effect"
import { HttpApiClient } from "effect/http-api"

/**
 * Where published content comes from. The server prepares the latest release
 * directly (`server/ContentSourceSql.ts`); the browser calls the content API.
 * Queries depend on this service, so the same components render on both.
 */
export class ContentSource extends Context.Service<ContentSource, {
  readonly published: Effect.Effect<PublishedContent, ContentUnavailable>
}>()("portfolio/ContentSource") {
  static readonly layerHttp = Layer.effect(
    ContentSource,
    Effect.gen(function*() {
      const client = yield* HttpApiClient.make(ContentApi)
      return ContentSource.of({
        published: client.public.content().pipe(
          Effect.mapError(() => new ContentUnavailable()),
          Effect.withSpan("ContentSource.published")
        )
      })
    })
  )
}
