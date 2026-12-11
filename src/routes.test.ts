import { describe, expect, it } from "@effect/vitest"
import { Option } from "effect"
import { AppRoute, homeSection, localeOf, withLocale } from "./routes.ts"

const parse = (url: string) => Option.getOrThrow(AppRoute.parse(url))

describe("routes", () => {
  it("parses locale-prefixed pages", () => {
    expect(parse("/fr")._tag).toBe("Home")
    expect(parse("/en/projects/wb2mx2")).toMatchObject({ _tag: "Project", params: { locale: "en", slug: "wb2mx2" } })
    expect(parse("/en/ensc")).toMatchObject({ _tag: "Page", params: { slug: "ensc" } })
    expect(parse("/de")._tag).toBe("NotFound")
    expect(parse("/")).toMatchObject({ _tag: "Home", params: { locale: "en" } })
  })

  it("switches the locale of the current page", () => {
    expect(withLocale(parse("/en/projects/x"), "fr")).toBe("/fr/projects/x")
    expect(withLocale(parse("/fr/ensc"), "en")).toBe("/en/ensc")
    expect(withLocale(parse("/nope/at/all"), "fr")).toBe("/fr")
    expect(localeOf(parse("/fr/ensc"))).toBe("fr")
    expect(homeSection("fr", "projects")).toBe("/fr#projects")
  })
})
