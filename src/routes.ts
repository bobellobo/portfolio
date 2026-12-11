import { Route } from "effect/ui"
import { defaultLocale, Locale } from "./domain/Locale.ts"

// Every public page lives under its locale: `/en`, `/fr/...`.
export const AppRoute = Route.union(
  {
    Home: Route.make("/:locale", { params: { locale: Locale } }),
    NotFound: Route.make("/*")
  },
  Route.redirect("/", () => ({ _tag: "Home", params: { locale: defaultLocale }, search: {} }))
)
export type AppRoute = typeof AppRoute.Type
