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
  "releases",
  "cv"
])
export type AdminArea = typeof AdminArea.Type

/** Areas whose items open on a page of their own, by position: `/admin/projects/2`. */
export const AdminCollection = Schema.Literals(["experiences", "projects", "pages"])
export type AdminCollection = typeof AdminCollection.Type

/**
 * The home page's project list, in the URL so a link, a reload or Back shows
 * the same list: `?category=personal` keeps the projects in that category,
 * `?q=` those matching a search,
 * `?projects=all` shows the whole list instead of the first few.
 */
const homeSearch = {
  category: Schema.optional(Schema.String),
  q: Schema.optional(Schema.String),
  projects: Schema.optional(Schema.Literal("all"))
}

// Every public page lives under its locale. A literal segment beats a param,
// so `/en/projects/x` is a project, `/en/x` a Markdown page and `/admin` the admin.
export const AppRoute = Route.union(
  {
    Home: Route.make("/:locale", { params: { locale: Locale }, search: homeSearch }),
    Project: Route.make("/:locale/projects/:slug", { params: { locale: Locale, slug: Schema.String } }),
    Page: Route.make("/:locale/:slug", { params: { locale: Locale, slug: Schema.String } }),
    Admin: Route.make("/admin"),
    AdminArea: Route.make("/admin/:area", { params: { area: AdminArea } }),
    AdminItem: Route.make("/admin/:area/:index", { params: { area: AdminCollection, index: Schema.Int } }),
    // The public pages, rendered from the saved draft.
    PreviewHome: Route.make("/admin/preview/:locale", { params: { locale: Locale }, search: homeSearch }),
    PreviewProject: Route.make("/admin/preview/:locale/projects/:slug", {
      params: { locale: Locale, slug: Schema.String }
    }),
    PreviewPage: Route.make("/admin/preview/:locale/:slug", { params: { locale: Locale, slug: Schema.String } }),
    NotFound: Route.make("/*")
  },
  Route.redirect("/", () => ({ _tag: "Home", params: { locale: defaultLocale }, search: {} }))
)
export type AppRoute = typeof AppRoute.Type

export const AdminRoute = AppRoute.subset([
  "Admin",
  "AdminArea",
  "AdminItem",
  "PreviewHome",
  "PreviewProject",
  "PreviewPage"
])
export type AdminRoute = typeof AdminRoute.Type

/** The routes that show the home page: the public one and its admin preview. */
export const HomeRoute = AppRoute.subset(["Home", "PreviewHome"])
export type HomeRoute = typeof HomeRoute.Type

export const PreviewRoute = AppRoute.subset(["PreviewHome", "PreviewProject", "PreviewPage"])
export type PreviewRoute = typeof PreviewRoute.Type

export const isAdminRoute: (route: AppRoute) => route is AdminRoute = Schema.is(AdminRoute)

export const isPreviewRoute = (route: AdminRoute): route is PreviewRoute =>
  route._tag === "PreviewHome" || route._tag === "PreviewProject" || route._tag === "PreviewPage"

/**
 * The preview of a public page: `/en/projects/x` → `/admin/preview/en/projects/x`.
 * `undefined` for anything that isn't a public page.
 */
export const previewOf = (href: string): PreviewRoute | undefined => {
  const path = href.split("#")[0]!.split("?")[0]!
  const route = AppRoute.parse(path === "/" ? "/en" : path)
  if (route._tag === "None") return undefined
  const value = route.value
  switch (value._tag) {
    case "Home":
      return { _tag: "PreviewHome", params: value.params, search: {} }
    case "Project":
      return { _tag: "PreviewProject", params: value.params, search: {} }
    case "Page":
      return { _tag: "PreviewPage", params: value.params, search: {} }
    default:
      return undefined
  }
}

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
    PreviewHome: () => AppRoute.PreviewHome.href({ params: { locale } }),
    PreviewProject: ({ params }) => AppRoute.PreviewProject.href({ params: { ...params, locale } }),
    PreviewPage: ({ params }) => AppRoute.PreviewPage.href({ params: { ...params, locale } }),
    NotFound: () => AppRoute.Home.href({ params: { locale } })
  })

/** A section of the home page, from anywhere. */
export const homeSection = (locale: Locale, id: string) => `${AppRoute.Home.href({ params: { locale } })}#${id}`
