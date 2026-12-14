import { describe, expect, it } from "@effect/vitest"
import { Effect } from "effect"
import { Story } from "effect/ui/testing"
import { SiteHeader, SiteHeaderMessage } from "./SiteHeader.ts"

const props = {
  locale: "en" as const,
  name: "Ada",
  homeHref: "/en",
  alternateHref: "/fr",
  nav: [{ id: "projects", href: "/en#projects", label: "Projects" }],
  pages: [],
  cvHref: null,
  trackSections: true,
  palette: []
}

describe("mobile menu", () => {
  it.effect("opens, closes, and gives way to the palette", () =>
    Effect.gen(function*() {
      const story = yield* Story.make(SiteHeader, props)
      story.send(SiteHeaderMessage.RequestedMenu())
      expect(story.model).toMatchObject({ menuOpen: true, paletteOpen: false })
      story.send(SiteHeaderMessage.RequestedPalette())
      expect(story.model).toMatchObject({ menuOpen: false, paletteOpen: true })
      story.send(SiteHeaderMessage.ClosedPalette()).send(SiteHeaderMessage.RequestedMenu())
        .send(SiteHeaderMessage.ClosedMenu())
      expect(story.model).toMatchObject({ menuOpen: false, paletteOpen: false })
    }))
})
