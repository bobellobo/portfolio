import { assert, describe, expect, it } from "@effect/vitest"
import { Effect } from "effect"
import { Story } from "effect/ui/testing"
import { ScrollIntoView } from "./browser.ts"
import { CommandPalette, CommandPaletteMessage, filterItems, type PaletteItem } from "./CommandPalette.ts"

const items: ReadonlyArray<PaletteItem> = [
  {
    id: "p1",
    group: "Projects",
    label: "Serveur multimédia",
    keywords: "Docker Linux",
    icon: "server",
    target: { _tag: "Link", href: "/fr/projects/media" }
  },
  {
    id: "p2",
    group: "Projects",
    label: "Card game",
    keywords: "React Native",
    icon: "gamepad-2",
    target: { _tag: "Link", href: "/en/projects/cards" }
  },
  {
    id: "copy",
    group: "Actions",
    label: "Copy email",
    keywords: "mail",
    icon: "copy",
    target: { _tag: "Copy", text: "a@b.c", done: "Copied" }
  }
]

describe("CommandPalette", () => {
  it("matches every word, ignoring case and accents", () => {
    expect(filterItems(items, "").map((i) => i.id)).toEqual(["p1", "p2", "copy"])
    expect(filterItems(items, "multimedia docker").map((i) => i.id)).toEqual(["p1"])
    expect(filterItems(items, "PROJECTS react").map((i) => i.id)).toEqual(["p2"])
    expect(filterItems(items, "nothing")).toEqual([])
  })

  it.effect("moves the highlight, wraps around and resets on typing", () =>
    Effect.gen(function*() {
      const story = yield* Story.make(CommandPalette, { locale: "en", items })
      // Each move also scrolls the new highlight into view.
      story.send(CommandPaletteMessage.PressedUp()).resolve(ScrollIntoView, undefined)
      assert.strictEqual(story.model.highlighted, 2)
      story.send(CommandPaletteMessage.PressedDown()).resolve(ScrollIntoView, undefined)
      assert.strictEqual(story.model.highlighted, 0)
      story.send(CommandPaletteMessage.PressedDown()).resolve(ScrollIntoView, undefined)
        .send(CommandPaletteMessage.TypedQuery({ query: "card" }))
      assert.strictEqual(story.model.highlighted, 0)
      assert.strictEqual(story.model.query, "card")
    }))
})
