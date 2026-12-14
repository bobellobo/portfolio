import { SpotlightPointer } from "#components/browser"
import type { PaletteItem } from "#components/CommandPalette"
import { cvHref } from "#components/sections/Hero"
import { noindex, shareTags, siteTags, socialImage } from "#components/seo"
import { SiteFooter } from "#components/SiteFooter"
import { SiteHeader } from "#components/SiteHeader"
import { NotFoundScreen } from "#components/states"
import { GetContent } from "#content/GetContent"
import type { PublishedContent } from "#domain/Content"
import type { Locale } from "#domain/Locale"
import { homeCard } from "#domain/SocialCard"
import { uiText } from "#domain/UiText"
import { Schema } from "effect"
import { AsyncResult } from "effect/reactivity"
import { Command, Component, Head, Router, UiSchema } from "effect/ui"
import { Html, HtmlHead } from "effect/ui/html"
import { HomePage } from "./pages/HomePage.ts"
import { MarkdownPage } from "./pages/MarkdownPage.ts"
import { ProjectPage } from "./pages/projects/ProjectPage.ts"
import { AppRoute, homeSection, isAdminRoute, localeOf, withLocale } from "./routes.ts"

// The admin loads in its own chunk on its first visit: the public site never
// downloads it. Nothing may import "#admin/AdminApp" statically.
const AdminApp = Component.lazy(
  "AdminApp",
  () => import("#admin/AdminApp").then((module) => module.AdminApp)
)

export const AppMessage = UiSchema.TaggedEnum({
  ChangedRoute: { route: AppRoute },
  /** The content `route`'s pages need is loaded (or took over a second). */
  LoadedRoute: { route: AppRoute }
})

/**
 * View transition types for a navigation (see motion.css). Into a detail
 * page is `forward`, back home is `back`; a language switch cross-fades.
 */
export const transitionOf = (from: AppRoute, to: AppRoute): ReadonlyArray<string> | undefined => {
  if (AppRoute.printPath(from) === AppRoute.printPath(to)) return undefined
  // The admin is a tool: its pages switch instantly.
  if (isAdminRoute(from) || isAdminRoute(to)) return undefined
  if (localeOf(from) !== localeOf(to)) return []
  if (from._tag === "Home" && to._tag !== "Home") return ["forward"]
  if (from._tag !== "Home" && to._tag === "Home") return ["back"]
  return []
}

/** Palette entries: sections, projects, listed pages, then actions. */
const paletteItems = (content: PublishedContent, locale: Locale): ReadonlyArray<PaletteItem> => {
  const t = uiText(locale)
  const email = content.profile.links.find((link) => link.href.startsWith("mailto:"))
  const sections = content.sections.filter((section) => section.visible)
  return [
    ...sections.map((section): PaletteItem => ({
      id: `section-${section.id}`,
      group: t.paletteSections,
      label: section._tag === "Hero" ? t.home : section.title[locale],
      keywords: section.id,
      icon:
        { Hero: "house", Experience: "briefcase", Projects: "folder-git-2", Skills: "sparkles", Markdown: "file-text" }[
          section._tag
        ],
      target: { _tag: "Link", href: homeSection(locale, section.id) }
    })),
    ...content.projects.map((project): PaletteItem => ({
      id: `project-${project.id}`,
      group: t.paletteProjects,
      label: project.title[locale],
      keywords: [...project.technologies, ...project.tags].join(" "),
      icon: project.icon,
      target: { _tag: "Link", href: AppRoute.Project.href({ params: { locale, slug: project.slug } }) }
    })),
    ...content.pages.filter((page) => page.listed).map((page): PaletteItem => ({
      id: `page-${page.id}`,
      group: t.palettePages,
      label: page.title[locale],
      keywords: page.slug,
      icon: "file-text",
      target: { _tag: "Link", href: AppRoute.Page.href({ params: { locale, slug: page.slug } }) }
    })),
    ...(content.cv[locale]
      ? [{
        id: "download-cv",
        group: t.paletteActions,
        label: t.downloadCv,
        keywords: "cv resume pdf curriculum",
        icon: "download",
        target: { _tag: "Download" as const, href: cvHref(locale) }
      }]
      : []),
    ...(email === undefined ? [] : [{
      id: "copy-email",
      group: t.paletteActions,
      label: t.copyEmail,
      keywords: "mail contact",
      icon: "copy",
      target: { _tag: "Copy" as const, text: email.href.replace(/^mailto:/, ""), done: t.emailCopied }
    }]),
    {
      id: "theme",
      group: t.paletteActions,
      label: t.switchTheme,
      keywords: "dark light mode theme",
      icon: "sun",
      target: { _tag: "ToggleTheme" }
    }
  ]
}

/** Shown while the admin's chunk loads, and by the server (the admin is browser-only). */
const AdminPlaceholder = <M>(h: Html.H<M>) =>
  h.div
    .class("flex min-h-dvh items-center justify-center font-mono text-sm text-subtle")
    .children("Loading the admin…")

/** The root: site chrome around the page for the current route. */
export const App = Html.component({
  name: "App",
  props: Schema.Struct({ route: AppRoute }),
  /** `next`: the route navigated to, shown once its content is loaded. */
  model: Schema.Struct({ route: AppRoute, next: Schema.NullOr(AppRoute) }),
  message: AppMessage,
  // The admin reads the draft, not the published content.
  queries: {
    content: {
      query: GetContent,
      args: ({ model }) => (isAdminRoute(model.route) ? undefined : { locale: localeOf(model.route) })
    }
  }
}).make({
  init: ($) => ({ route: $.props.route, next: null }),
  update: {
    // The current page stays until the next one's content is in the cache:
    // content is per locale, so a language switch would otherwise flash a
    // loading screen. Pages already cached switch at once.
    ChangedRoute: ($, { route }) =>
      $.evolve({ next: () => route }).run(
        Router.awaitPrefetch(AppRoute, route, { timeout: "1 second" }).pipe(
          Command.map(() => AppMessage.LoadedRoute({ route }))
        )
      ),
    LoadedRoute: ($, { route }) => {
      // A later navigation replaced this one.
      if ($.model.next === null || AppRoute.print($.model.next) !== AppRoute.print(route)) return $.model
      const types = transitionOf($.model.route, route)
      const next = $.set({ route, next: null })
      return types === undefined ? next : next.viewTransition(types)
    }
  },
  subscriptions: ({ model }) => [
    Router.subscription(AppRoute, model.next ?? model.route, (route) => AppMessage.ChangedRoute({ route })),
    model.next !== null && Router.unsettled,
    // Fetches a page's content on link hover, focus or touch, and on navigation.
    Router.prefetch(AppRoute, {
      Home: ({ params }) => [Router.page(HomePage, { locale: params.locale })],
      Project: ({ params }) => [Router.page(ProjectPage, { locale: params.locale, slug: params.slug })],
      Page: ({ params }) => [Router.page(MarkdownPage, { locale: params.locale, slug: params.slug })],
      Admin: () => [],
      AdminArea: () => [],
      AdminItem: () => [],
      PreviewHome: () => [],
      PreviewProject: () => [],
      PreviewPage: () => [],
      NotFound: () => []
    })
  ],
  head: ({ model, queries }) => {
    if (isAdminRoute(model.route)) {
      return [HtmlHead.lang("en"), Head.title("Admin"), HtmlHead.meta({ name: "robots", content: "noindex, nofollow" })]
    }
    const locale = localeOf(model.route)
    if (!AsyncResult.isSuccess(queries.content)) return [HtmlHead.lang(locale)]
    const content = queries.content.value
    const { profile, settings } = content
    const route = model.route
    return [
      HtmlHead.lang(locale),
      Head.titleTemplate((title) => title === profile.name ? title : `${title} · ${profile.name}`),
      Head.title(profile.name),
      HtmlHead.meta({ name: "description", content: settings.description[locale] }),
      ...(route._tag === "NotFound"
        ? [noindex]
        : siteTags(content, locale, { en: withLocale(route, "en"), fr: withLocale(route, "fr") })),
      shareTags(socialImage(homeCard(content, locale)))
    ]
  },
  view: (h, { route }) => {
    if (isAdminRoute(route)) {
      return h.div.class("min-h-dvh bg-bg").children(
        AdminApp(h, { key: "admin", props: { route }, fallback: () => AdminPlaceholder(h) })
      )
    }
    const locale = localeOf(route)
    const home = AppRoute.Home.href({ params: { locale } })
    const content = AsyncResult.isSuccess(h.queries.content) ? h.queries.content.value : undefined
    const nav = (content?.sections ?? [])
      .filter((section) => section.visible && section._tag !== "Hero")
      .map((section) => ({
        id: section.id,
        href: homeSection(locale, section.id),
        label: "title" in section ? section.title[locale] : section.id
      }))

    return h.div
      .class("bg-grid flex min-h-dvh flex-col")
      .onMount(SpotlightPointer({}))
      .children(
        SiteHeader(h, {
          props: {
            locale,
            name: content?.profile.name ?? "",
            homeHref: home,
            alternateHref: withLocale(route, locale === "en" ? "fr" : "en"),
            nav,
            pages: (content?.pages ?? []).filter((page) => page.listed).map((page) => ({
              id: page.id,
              href: AppRoute.Page.href({ params: { locale, slug: page.slug } }),
              label: page.title[locale]
            })),
            cvHref: content?.cv[locale] === true ? cvHref(locale) : null,
            trackSections: route._tag === "Home",
            palette: content === undefined ? [] : paletteItems(content, locale)
          }
        }),
        h.main
          .attr("id", "main")
          .attr("tabindex", "-1")
          .class("flex-1 outline-none")
          .children(
            // Keyed by path: a new page mounts fresh, a hash change doesn't.
            AppRoute.match(route, {
              Home: (r) => HomePage(h, { key: AppRoute.printPath(r), props: { locale } }),
              Project: (r) => ProjectPage(h, { key: AppRoute.printPath(r), props: { locale, slug: r.params.slug } }),
              Page: (r) => MarkdownPage(h, { key: AppRoute.printPath(r), props: { locale, slug: r.params.slug } }),
              // Admin routes return early above.
              Admin: () => null,
              AdminArea: () => null,
              AdminItem: () => null,
              PreviewHome: () => null,
              PreviewProject: () => null,
              PreviewPage: () => null,
              NotFound: () => NotFoundScreen(h, locale, home)
            })
          ),
        content === undefined
          ? null
          : SiteFooter(h, { locale, text: content.settings.footer[locale], links: content.profile.links })
      )
  }
}).pipe(Component.provide(GetContent.layer))
