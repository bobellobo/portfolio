import { ContentSource } from "#content/ContentSource"
import { ContentUnavailable, forLocale, type MediaSize, type PublishedContent } from "#domain/Content"
import { type Locale, locales } from "#domain/Locale"
import { Effect, Layer, Option, Ref } from "effect"
import { ContentStore } from "./ContentStore.ts"
import { MediaStore } from "./MediaStore.ts"
import { publishContent } from "./publishContent.ts"

/**
 * Server-side content: the latest release, prepared for the public site once
 * per release, one copy per locale, and kept in memory.
 */
export const ContentSourceSql = Layer.effect(
  ContentSource,
  Effect.gen(function*() {
    const store = yield* ContentStore
    const mediaStore = yield* MediaStore
    const prepared = yield* Ref.make<
      { readonly id: number; readonly content: Record<Locale, PublishedContent> } | undefined
    >(undefined)

    const prepare = Effect.gen(function*() {
      const release = yield* store.published
      if (Option.isNone(release)) return yield* new ContentUnavailable()
      const { info, content } = release.value
      const cached = yield* Ref.get(prepared)
      if (cached?.id === info.id) return cached.content
      const sizes = new Map<string, MediaSize>(
        (yield* mediaStore.list).map((media) => [media.id, { width: media.width, height: media.height }])
      )
      const full = publishContent(content, sizes)
      const result = Object.fromEntries(locales.map((locale) => [locale, forLocale(full, locale)])) as Record<
        Locale,
        PublishedContent
      >
      yield* Ref.set(prepared, { id: info.id, content: result })
      return result
    }).pipe(Effect.catchTags({
      ContentStoreError: () => Effect.fail(new ContentUnavailable()),
      MediaError: () => Effect.fail(new ContentUnavailable())
    }))

    return ContentSource.of({ published: (locale) => Effect.map(prepare, (content) => content[locale]) })
  })
)
