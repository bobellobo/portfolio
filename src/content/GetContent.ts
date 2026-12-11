import { PublishedContent } from "#domain/Content"
import { ContentUnavailable } from "#domain/ContentApi"
import { Effect } from "effect"
import { Query } from "effect/ui"
import { ContentSource } from "./ContentSource.ts"

/** The published site content. One cache entry shared by every component. */
export class GetContent extends Query.Service<GetContent>()("content/GetContent", {
  args: {},
  success: PublishedContent,
  error: ContentUnavailable,
  staleTime: "5 minutes"
}) {
  static readonly layer = this.toLayer(
    Effect.gen(function*() {
      const source = yield* ContentSource
      return () => source.published
    })
  )
}
