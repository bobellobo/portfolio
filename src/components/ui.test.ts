import { describe, expect, it } from "@effect/vitest"
import { iconNames, icons } from "./Icon.ts"
import { isExternal } from "./primitives.ts"
import { localizeHref } from "./Prose.ts"

describe("ui helpers", () => {
  it("prints internal links under the locale and leaves others alone", () => {
    expect(localizeHref("/projects/x", "fr")).toBe("/fr/projects/x")
    expect(localizeHref("https://example.com", "fr")).toBe("https://example.com")
    expect(localizeHref("mailto:a@b.c", "en")).toBe("mailto:a@b.c")
    expect(localizeHref("//evil.example", "en")).toBe("//evil.example")
  })

  it("detects external links", () => {
    expect(isExternal("https://example.com")).toBe(true)
    expect(isExternal("/en/projects")).toBe(false)
    expect(isExternal("mailto:a@b.c")).toBe(false)
  })

  it("lists every bundled icon, sorted", () => {
    expect(iconNames.length).toBe(Object.keys(icons).length)
    expect([...iconNames].sort()).toEqual(iconNames)
  })
})
