import { describe, expect, it } from "@effect/vitest"
import { Option } from "effect"
import { AppRoute, homeSection, isAdminRoute, localeOf, previewOf, withLocale } from "./routes.ts"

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

  it("parses admin and preview pages apart from public ones", () => {
    expect(parse("/admin")._tag).toBe("Admin")
    expect(parse("/admin/projects")).toMatchObject({ _tag: "AdminArea", params: { area: "projects" } })
    expect(parse("/admin/projects/2")).toMatchObject({ _tag: "AdminItem", params: { area: "projects", index: 2 } })
    expect(parse("/admin/preview/fr/projects/x")).toMatchObject({ _tag: "PreviewProject", params: { locale: "fr" } })
    expect(parse("/admin/nope")._tag).toBe("NotFound")
    expect(isAdminRoute(parse("/admin/preview/en"))).toBe(true)
    expect(isAdminRoute(parse("/en"))).toBe(false)
  })

  it("maps site links to their preview", () => {
    expect(previewOf("/en/projects/x#top")).toMatchObject({ _tag: "PreviewProject", params: { slug: "x" } })
    expect(previewOf("/fr#projects")).toMatchObject({ _tag: "PreviewHome", params: { locale: "fr" } })
    expect(previewOf("/admin")).toBeUndefined()
  })
})
