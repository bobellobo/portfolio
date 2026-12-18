import type { Published } from "#domain/Content"
import { describe, expect, it } from "@effect/vitest"
import { collapsedCount, usedCategories, visibleProjects } from "./ProjectsSection.ts"

const text = (en: string) => ({ en, fr: "" })

// Only these fields matter to the filter.
const project = (id: string, categories: ReadonlyArray<string>, title = id, technologies: Array<string> = []) =>
  ({
    id,
    categories,
    title: text(title),
    summary: text(""),
    context: text(""),
    technologies,
    tags: []
  }) as unknown as Published.Project

const categories: ReadonlyArray<Published.ProjectCategory> = [
  { id: "work", title: text("Work") },
  { id: "homelab", title: text("") },
  { id: "unused", title: text("Unused") },
  { id: "personal", title: text("Personal") }
]

const projects = [
  project("media", ["personal", "homelab"], "Self-hosted média server", ["Docker"]),
  project("none", []),
  project("gone", ["deleted-category"]),
  ...Array.from({ length: 7 }, (_, i) => project(`w${i}`, ["work"]))
]

const all = { category: undefined, query: "", all: false }

describe("project filter", () => {
  it("offers the used categories, in their order, counting projects in several", () => {
    expect(usedCategories(projects, categories, "en")).toEqual([
      { id: "work", title: "Work", count: 7 },
      // No name in this language: the id.
      { id: "homelab", title: "homelab", count: 1 },
      { id: "personal", title: "Personal", count: 1 }
    ])
  })

  it("keeps the projects in the category, then the first few unless all", () => {
    const work = visibleProjects(projects, { ...all, category: "work" }, "en")
    expect(work.category).toBe("work")
    expect(work.matching).toHaveLength(7)
    expect(work.shown).toHaveLength(collapsedCount)
    expect(visibleProjects(projects, { ...all, category: "work", all: true }, "en").shown).toHaveLength(7)
    expect(visibleProjects(projects, { ...all, category: "homelab" }, "en").shown.map((p) => p.id)).toEqual(["media"])
  })

  it("ignores a category no project is in", () => {
    const unknown = visibleProjects(projects, { ...all, category: "unused", all: true }, "en")
    expect(unknown.category).toBeUndefined()
    expect(unknown.matching).toHaveLength(projects.length)
  })

  it("searches every word, ignoring case and accents, and shows every match", () => {
    expect(visibleProjects(projects, { ...all, query: "MEDIA docker" }, "en").shown.map((p) => p.id)).toEqual([
      "media"
    ])
    expect(visibleProjects(projects, { ...all, query: "w" }, "en").shown).toHaveLength(7)
    expect(visibleProjects(projects, { ...all, category: "work", query: "media" }, "en").matching).toEqual([])
  })
})
