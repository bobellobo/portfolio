import { defaultLocale, Locale } from "#domain/Locale"
import { Schema } from "effect"
import { Route } from "effect/ui"

// Every public page lives under its locale. A literal segment beats a param,
// so `/en/projects/x` is a project and `/en/x` a Markdown page.
export const AppRoute = Route.union(
  {
    Home: Route.make("/:locale", { params: { locale: Locale } }),
    Project: Route.make("/:locale/projects/:slug", { params: { locale: Locale, slug: Schema.String } }),
    Page: Route.make("/:locale/:slug", { params: { locale: Locale, slug: Schema.String } }),
    NotFound: Route.make("/*")
  },
  Route.redirect("/", () => ({ _tag: "Home", params: { locale: defaultLocale }, search: {} }))
)
export type AppRoute = typeof AppRoute.Type

export const localeOf = (route: AppRoute): Locale => route._tag === "NotFound" ? defaultLocale : route.params.locale

/** The same page in another locale (the language switch). */
export const withLocale = (route: AppRoute, locale: Locale): string =>
  AppRoute.match(route, {
    Home: () => AppRoute.Home.href({ params: { locale } }),
    Project: ({ params }) => AppRoute.Project.href({ params: { ...params, locale } }),
    Page: ({ params }) => AppRoute.Page.href({ params: { ...params, locale } }),
    NotFound: () => AppRoute.Home.href({ params: { locale } })
  })

/** A section of the home page, from anywhere. */
export const homeSection = (locale: Locale, id: string) => `${AppRoute.Home.href({ params: { locale } })}#${id}`
