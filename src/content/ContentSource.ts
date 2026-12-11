import { Context, Effect, Layer } from "effect"
import { HttpApiClient } from "effect/http-api"
import { ContentApi } from "../domain/ContentApi.ts"
import type { Locale } from "../domain/Locale.ts"
import { ContentUnavailable, type Site } from "../domain/Site.ts"

/**
 * Where published content comes from. The server reads SQLite directly
 * (`server/ContentSourceSql.ts`); the browser calls the content API.
 * Queries depend on this service, so the same components render on both.
 */
export class ContentSource extends Context.Service<ContentSource, {
  site(locale: Locale): Effect.Effect<Site, ContentUnavailable>
}>()("portfolio/ContentSource") {
  static readonly layerHttp = Layer.effect(
    ContentSource,
    Effect.gen(function*() {
      const client = yield* HttpApiClient.make(ContentApi)
      return ContentSource.of({
        site: Effect.fn("ContentSource.site")(
          (locale) => client.public.site({ query: { locale } }),
          Effect.mapError(() => new ContentUnavailable())
        )
      })
    })
  )
}
