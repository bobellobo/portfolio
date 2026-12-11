import { Effect } from "effect"
import { Query } from "effect/ui"
import { Locale } from "../domain/Locale.ts"
import { ContentUnavailable, Site } from "../domain/Site.ts"
import { ContentSource } from "./ContentSource.ts"

export class GetSite extends Query.Service<GetSite>()("content/GetSite", {
  args: { locale: Locale },
  success: Site,
  error: ContentUnavailable,
  staleTime: "5 minutes"
}) {
  static readonly layer = this.toLayer(
    Effect.gen(function*() {
      const source = yield* ContentSource
      return ({ locale }) => source.site(locale)
    })
  )
}
