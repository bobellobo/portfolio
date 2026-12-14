import { newProject } from "#admin/draft"
import { publishContent } from "#server/publishContent"
import { describe, expect, it } from "@effect/vitest"
import { Schema } from "effect"
import { emptySiteContent, forLocale, Link, PublishedContent, type SiteContent } from "./Content.ts"

const site: SiteContent = {
  ...emptySiteContent,
  settings: { description: { en: "Hello", fr: "Bonjour" }, footer: { en: "Foot", fr: "Pied" } },
  profile: {
    ...emptySiteContent.profile,
    name: "Ada",
    roles: { en: ["Engineer"], fr: ["Ingénieure"] },
    bio: { en: "A **bio** with [a link](https://example.com \"Title\")", fr: "Une **bio**" }
  },
  projects: [{ ...newProject(emptySiteContent), title: { en: "Engine", fr: "Moteur" } }]
}

describe("forLocale", () => {
  const content = publishContent(site, new Map())
  const en = forLocale(content, "en")

  it("keeps one locale's text and empties the other's", () => {
    expect(en.settings.description).toEqual({ en: "Hello", fr: "" })
    expect(en.profile.roles).toEqual({ en: ["Engineer"], fr: [] })
    expect(en.profile.bio.en).toEqual(content.profile.bio.en)
    expect(en.profile.bio.fr.blocks).toEqual([])
    expect(en.projects[0]!.title).toEqual({ en: "Engine", fr: "" })
    expect(en.profile.name).toBe("Ada")
  })

  it("still decodes as published content", () => {
    const encoded = Schema.encodeSync(PublishedContent)(en)
    expect(Schema.decodeSync(PublishedContent)(encoded)).toEqual(en)
  })
})

describe("Link", () => {
  it("loads a link stored before the profile flag with it off", () => {
    const link = Schema.decodeSync(Link)({ label: { en: "Mail", fr: "Mail" }, href: "mailto:a@b.c", icon: null })
    expect(link.profile).toBe(false)
  })
})
