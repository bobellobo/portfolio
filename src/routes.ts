import { defaultLocale, Locale } from "#domain/Locale"
import { Schema } from "effect"
import { Route } from "effect/ui"

/** The admin's pages under `/admin/<area>`. */
export const AdminArea = Schema.Literals([
  "profile",
  "settings",
  "sections",
  "experiences",
  "projects",
  "skills",
  "pages",
  "media",
  "releases"
])
export type AdminArea = typeof AdminArea.Type

/** Areas whose items open on a page of their own, by position: `/admin/projects/2`. */
export const AdminCollection = Schema.Literals(["experiences", "projects", "pages"])
export type AdminCollection = typeof AdminCollection.Type

// Every public page lives under its locale. A literal segment beats a param,
// so `/en/projects/x` is a project, `/en/x` a Markdown page and `/admin` the admin.
export const AppRoute = Route.union(
  {
    Home: Route.make("/:locale", { params: { locale: Locale } }),
    Project: Route.make("/:locale/projects/:slug", { params: { locale: Locale, slug: Schema.String } }),
    Page: Route.make("/:locale/:slug", { params: { locale: Locale, slug: Schema.String } }),
    Admin: Route.make("/admin"),
    AdminArea: Route.make("/admin/:area", { params: { area: AdminArea } }),
    AdminItem: Route.make("/admin/:area/:index", { params: { area: AdminCollection, index: Schema.Int } }),
    NotFound: Route.make("/*")
  },
  Route.redirect("/", () => ({ _tag: "Home", params: { locale: defaultLocale }, search: {} }))
)
export type AppRoute = typeof AppRoute.Type

export const AdminRoute = AppRoute.subset(["Admin", "AdminArea", "AdminItem"])
export type AdminRoute = typeof AdminRoute.Type

export const isAdminRoute = (route: AppRoute): route is AdminRoute =>
  route._tag === "Admin" || route._tag === "AdminArea" || route._tag === "AdminItem"

export const localeOf = (route: AppRoute): Locale =>
  route._tag === "Home" || route._tag === "Project" || route._tag === "Page" ? route.params.locale : defaultLocale

/** The same page in another locale (the language switch). */
export const withLocale = (route: AppRoute, locale: Locale): string =>
  AppRoute.match(route, {
    Home: () => AppRoute.Home.href({ params: { locale } }),
    Project: ({ params }) => AppRoute.Project.href({ params: { ...params, locale } }),
    Page: ({ params }) => AppRoute.Page.href({ params: { ...params, locale } }),
    Admin: () => AppRoute.Home.href({ params: { locale } }),
    AdminArea: () => AppRoute.Home.href({ params: { locale } }),
    AdminItem: () => AppRoute.Home.href({ params: { locale } }),
    NotFound: () => AppRoute.Home.href({ params: { locale } })
  })

/** A section of the home page, from anywhere. */
export const homeSection = (locale: Locale, id: string) => `${AppRoute.Home.href({ params: { locale } })}#${id}`
