import { ContentUnavailable, PublishedContent } from "#domain/Content"
import { Locale } from "#domain/Locale"
import { Effect } from "effect"
import { Query } from "effect/ui"
import { ContentSource } from "./ContentSource.ts"

/**
 * The published site content in one locale. One cache entry per locale,
 * shared by every component on the page.
 */
export class GetContent extends Query.Service<GetContent>()("content/GetContent", {
  args: { locale: Locale },
  success: PublishedContent,
  error: ContentUnavailable,
  staleTime: "5 minutes"
}) {
  static readonly layer = this.toLayer(
    Effect.gen(function*() {
      const source = yield* ContentSource
      return ({ locale }) => source.published(locale)
    })
  )
}
