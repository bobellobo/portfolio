import { Effect, Layer, Schema } from "effect"
import { SqlClient } from "effect/sql"
import { ContentSource } from "../content/ContentSource.ts"
import { Localized } from "../domain/Locale.ts"
import { ContentUnavailable } from "../domain/Site.ts"

const StoredSite = Schema.fromJsonString(Schema.Struct({
  name: Schema.String,
  tagline: Localized(Schema.String)
}))
const decodeStoredSite = Schema.decodeUnknownEffect(StoredSite)

/** Server-side content: reads SQLite directly, no HTTP round trip. */
export const ContentSourceSql = Layer.effect(
  ContentSource,
  Effect.gen(function*() {
    const sql = yield* SqlClient.SqlClient
    return ContentSource.of({
      site: Effect.fn("ContentSourceSql.site")(
        function*(locale) {
          const rows = yield* sql<{ value: string }>`SELECT value FROM settings WHERE key = 'site'`
          const stored = yield* decodeStoredSite(rows[0]?.value)
          return { name: stored.name, tagline: stored.tagline[locale] }
        },
        Effect.mapError(() => new ContentUnavailable())
      )
    })
  })
)
