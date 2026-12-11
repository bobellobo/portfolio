import { describe, expect, it } from "@effect/vitest"
import { filterIcons } from "./IconPicker.ts"

describe("filterIcons", () => {
  it("lists every icon for an empty search and matches every word", () => {
    expect(filterIcons("").length).toBeGreaterThan(80)
    expect(filterIcons("arrow up")).toEqual(["arrow-up", "arrow-up-right"])
    expect(filterIcons("ARROW-up-right")).toEqual(["arrow-up-right"])
    expect(filterIcons("nothing-like-this")).toEqual([])
  })
})
