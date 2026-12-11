import { defaultAvailability, emptyCv, emptySiteContent, SiteContent } from "#domain/Content"
import { describe, expect, it } from "@effect/vitest"
import { Schema } from "effect"
import { missingLocale, moveItem, newProject, newSection, problemsOf, slugify, unusedId } from "./draft.ts"
import { addTags } from "./TagsField.ts"

describe("draft helpers", () => {
  it("moves list items and ignores moves out of range", () => {
    expect(moveItem(["a", "b", "c"], 0, 2)).toEqual(["b", "c", "a"])
    expect(moveItem(["a", "b", "c"], 2, 0)).toEqual(["c", "a", "b"])
    expect(moveItem(["a", "b"], 1, 2)).toEqual(["a", "b"])
  })

  it("finds unused ids and slugs", () => {
    expect(unusedId("about", [])).toBe("about")
    expect(unusedId("about", ["about", "about-2"])).toBe("about-3")
    expect(slugify("  Hello, Wörld! 2 ")).toBe("hello-world-2")
  })

  it("creates new items that don't clash with existing ones", () => {
    const first = newProject(emptySiteContent)
    const content: SiteContent = { ...emptySiteContent, projects: [first] }
    expect(newProject(content).id).toBe("new-project-2")
    expect(newSection(emptySiteContent, "Hero").id).toBe("home-2")
    expect(newSection(emptySiteContent, "Markdown")).toMatchObject({ _tag: "Markdown", id: "about" })
  })

  it("flags a text written in only one language", () => {
    expect(missingLocale({ en: "Hi", fr: "" })).toBe("fr")
    expect(missingLocale({ en: " ", fr: "Salut" })).toBe("en")
    expect(missingLocale({ en: "", fr: "" })).toBeNull()
    expect(missingLocale({ en: "Hi", fr: "Salut" })).toBeNull()
  })

  it("explains what keeps a draft from saving, with a link to fix it", () => {
    expect(problemsOf(emptySiteContent)).toEqual([])
    const project = { ...newProject(emptySiteContent), slug: "Bad Slug" }
    expect(problemsOf({ ...emptySiteContent, projects: [project] })).toEqual([{
      href: "/admin/projects/0",
      where: "Projects › new-project › slug",
      message: "Use lowercase letters, digits and dashes"
    }])
    // Duplicates are checked once every item is valid.
    const twins: SiteContent = { ...emptySiteContent, projects: [{ ...project, slug: "a" }, { ...project, slug: "b" }] }
    expect(problemsOf(twins).map((p) => p.message)).toEqual(["Duplicate project id \"new-project\""])
  })
})

describe("tags", () => {
  it("adds comma-separated tags, skipping blanks and duplicates", () => {
    expect(addTags(["React"], " Vue, ,React,  Svelte ")).toEqual(["React", "Vue", "Svelte"])
  })
})

describe("content model", () => {
  it("decodes content stored before the CV existed with the empty CV", () => {
    const { cv: _, ...stored } = emptySiteContent
    expect(Schema.decodeSync(SiteContent)(stored).cv).toEqual(emptyCv)
  })

  it("decodes a profile stored before availability existed with the badge off", () => {
    const { availability: _, ...profile } = emptySiteContent.profile
    expect(Schema.decodeSync(SiteContent)({ ...emptySiteContent, profile }).profile.availability).toEqual(
      defaultAvailability
    )
  })

  it("decodes a CV stored before it had links with the profile's links (none of its own)", () => {
    const { links: _, ...storedCv } = emptyCv
    const decoded = Schema.decodeSync(SiteContent)({ ...emptySiteContent, cv: { ...storedCv, projects: ["x"] } })
    expect(decoded.cv.links).toEqual([])
    expect(decoded.cv.projects).toEqual(["x"])
  })
})
