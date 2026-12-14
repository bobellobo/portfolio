/**
 * The public pages, rendered from the saved draft: what the site will look
 * like once published.
 *
 * The real page components read `GetContent` as on the site. Here it's
 * provided again, fed from `/api/admin/preview`, with its own query cache
 * (`Query.layer()`, built per instance), so draft content never reaches the
 * public site's cache. The admin keys this component by the draft revision:
 * every save mounts a fresh one, which fetches the new draft.
 *
 * Links to public pages inside the preview stay in the preview.
 */
import { Icon } from "#components/Icon"
import { SiteFooter } from "#components/SiteFooter"
import { ContentSource } from "#content/ContentSource"
import { GetContent } from "#content/GetContent"
import { ContentUnavailable } from "#domain/Content"
import type { Locale } from "#domain/Locale"
import { AppRoute, previewOf, PreviewRoute, withLocale } from "#routes"
import { Effect, Layer, Queue, Schema, Stream } from "effect"
import { AsyncResult } from "effect/reactivity"
import { Command, Component, Mount, Query, Router, UiSchema } from "effect/ui"
import { Html } from "effect/ui/html"
import { HomePage } from "../pages/HomePage.ts"
import { MarkdownPage } from "../pages/MarkdownPage.ts"
import { ProjectPage } from "../pages/projects/ProjectPage.ts"
import { AdminClient } from "./requests.ts"

/** Clicks on links to site paths inside the node, taken over before the Router sees them. */
const PreviewLinks = Mount.makeStream(
  "admin/PreviewLinks",
  {},
  (node: HTMLElement) =>
    Stream.callback<string>((queue) =>
      Effect.acquireRelease(
        Effect.sync(() => {
          const onClick = (event: MouseEvent) => {
            if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
            const link = event.target instanceof Element ? event.target.closest("a[href]") : null
            if (!(link instanceof HTMLAnchorElement) || !node.contains(link)) return
            const href = link.getAttribute("href") ?? ""
            if (!href.startsWith("/") || href.startsWith("//") || href.startsWith("/media/")) return
            event.preventDefault()
            event.stopPropagation()
            Queue.offerUnsafe(queue, href)
          }
          // Capture: runs before the Router's own link handling.
          node.addEventListener("click", onClick, true)
          return onClick
        }),
        (onClick) => Effect.sync(() => node.removeEventListener("click", onClick, true))
      )
    )
)

export const PreviewPaneMessage = UiSchema.TaggedEnum({ ClickedLink: { href: Schema.String } })

/** The site's content, from the saved draft. */
const PreviewContentSource = Layer.effect(
  ContentSource,
  Effect.gen(function*() {
    const client = yield* AdminClient
    return ContentSource.of({
      // The draft with both locales: the preview is small and switches language often.
      published: () => client.admin.preview().pipe(Effect.mapError(() => new ContentUnavailable()))
    })
  })
).pipe(Layer.provide(AdminClient.layer))

export const PreviewPane = Html.component({
  name: "PreviewPane",
  props: Schema.Struct({ route: PreviewRoute }),
  model: Schema.Struct({}),
  message: PreviewPaneMessage,
  queries: { content: { query: GetContent, args: ({ props }) => ({ locale: props.route.params.locale }) } }
}).make({
  init: () => ({}),
  update: {
    // Site links open their preview; anything else (a hash on the same page) is left alone.
    ClickedLink: ($, { href }) => {
      const target = previewOf(href)
      return target === undefined ? $.model : $.run(Router.push(AppRoute, target).pipe(Command.asNoop))
    }
  },
  view: (h) => {
    const { route } = h.props
    const locale: Locale = route.params.locale
    const key = AppRoute.printPath(route)
    const content = AsyncResult.isSuccess(h.queries.content) ? h.queries.content.value : undefined
    return h.div
      .class("bg-grid flex min-h-dvh flex-col")
      .onMount(PreviewLinks({}).pipe(Mount.map((href) => PreviewPaneMessage.ClickedLink({ href }))))
      .children(
        h.main.class("flex-1").children(
          PreviewRoute.match(route, {
            PreviewHome: () => HomePage(h, { key, props: { locale } }),
            PreviewProject: (r) => ProjectPage(h, { key, props: { locale, slug: r.params.slug } }),
            PreviewPage: (r) => MarkdownPage(h, { key, props: { locale, slug: r.params.slug } })
          })
        ),
        content === undefined
          ? null
          : SiteFooter(h, { locale, text: content.settings.footer[locale], links: content.profile.links })
      )
  }
}).pipe(Component.provide(
  Layer.mergeAll(
    Query.layer(),
    // `fresh`: App already built `GetContent.layer` (on the published content),
    // and a provide reuses what an ancestor built from the same Layer.
    Layer.fresh(GetContent.layer.pipe(Layer.provide(PreviewContentSource)))
  ),
  { local: true }
))

/** The bar above the preview: back to the admin, language, and the live page. */
export const PreviewBar = <M>(
  h: Html.H<M>,
  options: { readonly route: PreviewRoute; readonly back: string; readonly dirty: boolean }
) => {
  const { route } = options
  const locale = route.params.locale
  const live = PreviewRoute.match(route, {
    PreviewHome: () => AppRoute.Home.href({ params: { locale } }),
    PreviewProject: (r) => AppRoute.Project.href({ params: r.params }),
    PreviewPage: (r) => AppRoute.Page.href({ params: r.params })
  })
  const languageLink = (target: Locale) =>
    h.a
      .attr("href", withLocale(route, target))
      .attr("aria-current", target === locale ? "true" : undefined)
      .class(
        `rounded-md px-2 py-0.5 font-mono text-xs uppercase ${
          target === locale ? "bg-raised text-fg" : "text-subtle hover:text-fg"
        }`
      )
      .children(target)
  return h.div
    .class(
      "sticky top-0 z-50 flex flex-wrap items-center gap-x-4 gap-y-2 border-b border-accent/30 bg-surface/95 px-4 py-2 text-sm backdrop-blur-md"
    )
    .children(
      h.a
        .attr("href", options.back)
        .class("inline-flex items-center gap-1.5 text-muted hover:text-fg")
        .children(Icon(h, "arrow-left", "size-4"), "Admin"),
      h.span.class("inline-flex items-center gap-2 font-mono text-xs text-accent").children(
        Icon(h, "eye", "size-3.5"),
        "Preview of the saved draft"
      ),
      options.dirty
        ? h.span.class("text-xs text-subtle").children("Unsaved edits show once saved.")
        : null,
      h.div.class("ml-auto flex items-center gap-3").children(
        h.span.class("flex items-center gap-0.5 rounded-control border border-border p-0.5").children(
          languageLink("en"),
          languageLink("fr")
        ),
        h.a
          .attr("href", live)
          .attr("target", "_blank")
          .attr("rel", "noopener")
          .class("inline-flex items-center gap-1.5 text-xs text-muted hover:text-fg")
          .children("Live page", Icon(h, "external-link", "size-3.5"))
      )
    )
}
