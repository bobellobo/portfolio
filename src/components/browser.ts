/**
 * Browser effects used by the site chrome: Commands (one-shot) and Mounts
 * (tied to an element's life). None of them run on the server.
 */
import { Effect, Queue, Schema, Stream } from "effect"
import { Command, Mount } from "effect/ui"

/** Flips `data-theme` on <html> and remembers the choice (read by index.html). */
export const ToggleTheme = Command.make("ToggleTheme", {}, () =>
  Effect.sync(() => {
    const root = document.documentElement
    const next = root.dataset["theme"] === "light" ? "dark" : "light"
    root.dataset["theme"] = next
    try {
      localStorage.setItem("theme", next)
    } catch {
      // Private mode: the choice lasts for this page only.
    }
  }))

/** Copies text to the clipboard. Succeeds with whether it worked. */
export const CopyText = Command.make(
  "CopyText",
  { args: { text: Schema.String } },
  ({ text }) =>
    Effect.tryPromise(() => navigator.clipboard.writeText(text)).pipe(
      Effect.as(true),
      Effect.orElseSucceed(() => false)
    )
)

/**
 * Clicks the element matching `selector`. Used to activate the highlighted
 * palette entry with Enter exactly as a click would: links go through the
 * Router, buttons through their own handlers.
 */
export const ClickElement = Command.make(
  "ClickElement",
  { args: { selector: Schema.String } },
  ({ selector }) =>
    Effect.sync(() => {
      const element = document.querySelector(selector)
      if (element instanceof HTMLElement) element.click()
    })
)

/**
 * Scrolls the element matching `selector` into view within its scroll
 * container, after the next paint (so the highlight has moved first).
 */
export const ScrollIntoView = Command.make(
  "ScrollIntoView",
  { args: { selector: Schema.String } },
  ({ selector }) =>
    Effect.callback<void>((resume) => {
      requestAnimationFrame(() => {
        document.querySelector(selector)?.scrollIntoView({ block: "nearest" })
        resume(Effect.void)
      })
    })
)

/**
 * Where each history entry was scrolled to, by its Navigation API key. The
 * Router keeps positions too, but privately, and applies them after the view
 * transition. Without the API, Back works with the Router's scroll alone.
 */
const scrollPositions = new Map<string, number>()
const entryKey = () => ("navigation" in window ? window.navigation.currentEntry?.key : undefined)

/**
 * Puts a freshly mounted page where it belongs before the view transition
 * captures it: where the reader left it (back and forward), else at the
 * `#hash` target if there is one, else (with `top`) at the top. Instant, so
 * the shared elements morph to their real place instead of off screen while
 * the Router scrolls afterwards. While mounted, it records the position.
 */
export const PlaceScroll = Mount.make(
  "PlaceScroll",
  { args: { top: Schema.Boolean } },
  (_node: Element, { top }) =>
    Effect.acquireRelease(
      Effect.sync(() => {
        const key = entryKey()
        const saved = key === undefined ? undefined : scrollPositions.get(key)
        const target = location.hash === "" ? null : document.getElementById(decodeURIComponent(location.hash.slice(1)))
        if (saved !== undefined) window.scrollTo({ top: saved, behavior: "instant" })
        else if (target !== null) target.scrollIntoView({ behavior: "instant", block: "start" })
        else if (top) window.scrollTo({ top: 0, behavior: "instant" })

        // This page stays on screen for a moment after a navigation has moved
        // to the next entry: its scrolling must not count for that one.
        const path = location.pathname
        const record = () => {
          const key = entryKey()
          if (key !== undefined && location.pathname === path) scrollPositions.set(key, window.scrollY)
        }
        window.addEventListener("scroll", record, { passive: true })
        return record
      }),
      (record) => Effect.sync(() => window.removeEventListener("scroll", record))
    ).pipe(Effect.andThen(Effect.never))
)

/**
 * Types a `typing-on-view` prompt out once it scrolls into view: hides it
 * while it's below the fold, then starts the animation (see motion.css).
 * Does nothing under `prefers-reduced-motion`, so the text simply shows.
 */
export const TypeOnView = Mount.make("TypeOnView", {}, (node: HTMLElement) =>
  Effect.acquireRelease(
    Effect.sync(() => {
      if (matchMedia("(prefers-reduced-motion: reduce)").matches) return undefined
      node.dataset["typing"] = "waiting"
      const observer = new IntersectionObserver(
        (entries) => {
          if (!entries.some((entry) => entry.isIntersecting)) return
          node.dataset["typing"] = "run"
          observer.disconnect()
        },
        // A fifth of the way up the screen: its heading (`reveal`) has faded in by then.
        { rootMargin: "0px 0px -20% 0px" }
      )
      observer.observe(node)
      return observer
    }),
    (observer) => Effect.sync(() => observer?.disconnect())
  ).pipe(Effect.andThen(Effect.never)))

/**
 * Pointer spotlight: while the pointer moves over a `[data-spotlight]`
 * element inside this one, sets `--mx` / `--my` on it (see `spotlight` in
 * motion.css). One listener for the whole page; touch input is ignored.
 */
export const SpotlightPointer = Mount.make("SpotlightPointer", {}, (node: HTMLElement) =>
  Effect.acquireRelease(
    Effect.sync(() => {
      const onMove = (event: PointerEvent) => {
        if (event.pointerType === "touch") return
        const target = (event.target as Element | null)?.closest<HTMLElement>("[data-spotlight]")
        if (target === null || target === undefined) return
        const box = target.getBoundingClientRect()
        target.style.setProperty("--mx", `${event.clientX - box.left}px`)
        target.style.setProperty("--my", `${event.clientY - box.top}px`)
      }
      node.addEventListener("pointermove", onMove, { passive: true })
      return onMove
    }),
    (onMove) => Effect.sync(() => node.removeEventListener("pointermove", onMove))
  ).pipe(Effect.andThen(Effect.never)))

/**
 * Reports which of the sections with these ids is under the middle of the
 * viewport, as the page scrolls. Emits `""` above the first one.
 */
export const TrackSections = Mount.makeStream(
  "TrackSections",
  { args: { ids: Schema.Array(Schema.String) } },
  (_node: Element, { ids }) =>
    Stream.callback<string>((queue) =>
      Effect.acquireRelease(
        Effect.sync(() => {
          const visible = new Set<string>()
          const observer = new IntersectionObserver(
            (entries) => {
              for (const entry of entries) {
                if (entry.isIntersecting) visible.add(entry.target.id)
                else visible.delete(entry.target.id)
              }
              // The first section, in page order, that crosses the band.
              Queue.offerUnsafe(queue, ids.find((id) => visible.has(id)) ?? "")
            },
            // A thin horizontal band across the middle of the viewport.
            { rootMargin: "-45% 0px -54% 0px" }
          )
          for (const id of ids) {
            const element = document.getElementById(id)
            if (element !== null) observer.observe(element)
          }
          return observer
        }),
        (observer) => Effect.sync(() => observer.disconnect())
      )
    ).pipe(Stream.changes)
)
