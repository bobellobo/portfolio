import { SpotlightPointer } from "#components/browser"
import type { PaletteItem } from "#components/CommandPalette"
import { SiteFooter } from "#components/SiteFooter"
import { SiteHeader } from "#components/SiteHeader"
import { NotFoundScreen } from "#components/states"
import { GetContent } from "#content/GetContent"
import type { PublishedContent } from "#domain/Content"
import type { Locale } from "#domain/Locale"
import { uiText } from "#domain/UiText"
import { Schema } from "effect"
import { AsyncResult } from "effect/reactivity"
import { Component, Head, Router, UiSchema } from "effect/ui"
import { Html, HtmlHead } from "effect/ui/html"
import { HomePage } from "./pages/HomePage.ts"
import { MarkdownPage } from "./pages/MarkdownPage.ts"
import { ProjectPage } from "./pages/projects/ProjectPage.ts"
import { AppRoute, homeSection, localeOf, withLocale } from "./routes.ts"

export const AppMessage = UiSchema.TaggedEnum({
  ChangedRoute: { route: AppRoute }
})

/**
 * View transition types for a navigation (see motion.css). Into a detail
 * page is `forward`, back home is `back`; a language switch cross-fades.
 */
export const transitionOf = (from: AppRoute, to: AppRoute): ReadonlyArray<string> | undefined => {
  if (AppRoute.printPath(from) === AppRoute.printPath(to)) return undefined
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

/** The root: site chrome around the page for the current route. */
export const App = Html.component({
  name: "App",
  props: Schema.Struct({ route: AppRoute }),
  model: Schema.Struct({ route: AppRoute }),
  message: AppMessage,
  queries: { content: { query: GetContent, args: () => ({}) } }
}).make({
  init: ($) => ({ route: $.props.route }),
  update: {
    ChangedRoute: ($, { route }) => {
      const types = transitionOf($.model.route, route)
      return types === undefined ? $.set({ route }) : $.set({ route }).viewTransition(types)
    }
  },
  subscriptions: ({ model }) => [
    Router.subscription(AppRoute, model.route, (route) => AppMessage.ChangedRoute({ route }))
  ],
  head: ({ model, queries }) => {
    const locale = localeOf(model.route)
    if (!AsyncResult.isSuccess(queries.content)) return [HtmlHead.lang(locale)]
    const { profile, settings } = queries.content.value
    return [
      HtmlHead.lang(locale),
      Head.titleTemplate((title) => title === profile.name ? title : `${title} · ${profile.name}`),
      Head.title(profile.name),
      HtmlHead.meta({ name: "description", content: settings.description[locale] })
    ]
  },
  view: (h, { route }) => {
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
              NotFound: () => NotFoundScreen(h, locale, home)
            })
          ),
        content === undefined
          ? null
          : SiteFooter(h, { locale, text: content.settings.footer[locale], links: content.profile.links })
      )
  }
}).pipe(Component.provide(GetContent.layer))
