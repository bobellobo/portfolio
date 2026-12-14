import { ContentUnavailable, PublishedContent } from "#domain/Content"
import type { Locale } from "#domain/Locale"
import { Context, Effect, Layer, Schema } from "effect"

/**
 * Where published content comes from, with only one locale's text
 * (`forLocale`). The server prepares the latest release directly
 * (`server/ContentSourceSql.ts`); the browser calls the content API.
 * Queries depend on this service, so the same components render on both.
 */
export class ContentSource extends Context.Service<ContentSource, {
  readonly published: (locale: Locale) => Effect.Effect<PublishedContent, ContentUnavailable>
}>()("portfolio/ContentSource") {
  /**
   * The browser's source: `GET /api/content?locale=` (`ContentApi`), with a
   * plain `fetch` and the response decoded by the same Schema. The HttpApi
   * client would add ≈ 50 KB to the public bundle for this one request.
   */
  static readonly layerFetch = Layer.succeed(
    ContentSource,
    ContentSource.of({
      published: (locale) =>
        Effect.tryPromise({
          try: async (signal) => {
            const response = await fetch(`/api/content?locale=${locale}`, { signal })
            if (!response.ok) throw new Error(`HTTP ${response.status}`)
            return await response.json() as unknown
          },
          catch: () => new ContentUnavailable()
        }).pipe(
          Effect.flatMap(Schema.decodeUnknownEffect(PublishedContent)),
          Effect.mapError(() => new ContentUnavailable()),
          Effect.withSpan("ContentSource.published")
        )
    })
  )
}
