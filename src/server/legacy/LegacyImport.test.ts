import { assert, describe, it } from "@effect/vitest"
import { Effect } from "effect"
import { MediaId } from "../../domain/Media.ts"
import { fromLegacy, type Legacy, legacyImages, parsePeriod } from "./LegacyImport.ts"

const text = (en: string, fr: string) => ({ en, fr })

const overview = (location: string) => ({
  currentLocation: location,
  phoneLabel: "Phone",
  emailLabel: "Email",
  linkedinLabel: "LinkedIn",
  githubLabel: "GitHub",
  spokenLanguages: [{ code: "GB", level: "fluent" }]
})

const legacy: Legacy = {
  profile: {
    contact: { email: "me@example.com", phone: "+330000", linkedin: "https://l.example", github: "https://g.example" },
    content: {
      en: {
        fullName: "Ada",
        roles: ["Engineer"],
        universityLabel: "School",
        skillsTitle: "Skills",
        exportRole: "Engineer",
        photoAlt: "Portrait",
        footerCopyright: "©",
        exportDescription: "Trained at {university}.",
        overview: overview("Paris")
      },
      fr: {
        fullName: "Ada",
        roles: ["Ingénieure"],
        universityLabel: "École",
        skillsTitle: "Compétences",
        exportRole: "Ingénieure",
        photoAlt: "Portrait",
        footerCopyright: "©",
        exportDescription: "Formée à {university}.",
        overview: overview("Paris")
      }
    },
    experiences: [{
      content: {
        en: {
          period: "Sept 2022 — Now",
          role: "Dev",
          company: "Acme Corp",
          languages: ["GB"],
          sections: [{ title: "A", description: "line\\nbreak", technologies: ["TS"] }]
        },
        fr: {
          period: "Septembre 2022 — Aujourd'hui",
          role: "Dév",
          company: "Acme Corp",
          sections: [{ title: "A-fr", description: "x" }]
        }
      }
    }],
    skills: [{
      id: "softSkills",
      content: {
        en: { title: "Soft", items: [{ text: "Kind" }, { text: "Fast", isJoke: true }] },
        fr: { title: "Savoir-être", items: [{ text: "Gentille" }, { text: "Rapide" }] }
      }
    }]
  },
  projects: [{
    slug: "demo",
    content: {
      en: { title: "Demo", description: "Intro", shortDescription: "Short", article: "Body" },
      fr: { title: "Démo", description: "Intro FR", shortDescription: "Court", article: "Corps" }
    },
    location: text("Here", "Ici"),
    icon: "cpu",
    thumbnail: "images/cover.webp",
    gallery: ["cover.webp", ""],
    technologies: [" TS "],
    keywords: [],
    links: [{ label: text("Site", "Site"), url: "#" }, { label: text("Repo", "Dépôt"), url: "https://r.example" }]
  }],
  ensc: {
    website: "https://school.example",
    content: {
      en: { title: "School", description: "d", article: "a", location: "L", founded: "2009", programs: ["P"] },
      fr: { title: "École", description: "d", article: "a", location: "L", founded: "2009", programs: ["P"] }
    }
  },
  messages: {
    en: { experience: { title: "Experience" }, projects: { title: "Projects" } },
    fr: { experience: { title: "Expériences" }, projects: { title: "Projets" } }
  }
}

describe("LegacyImport", () => {
  it.effect("parses legacy periods", () =>
    Effect.gen(function*() {
      assert.deepStrictEqual(yield* parsePeriod("Sept 2022 —  Aug 2023"), { start: "2022-09", end: "2023-08" })
      assert.deepStrictEqual(yield* parsePeriod("May 2022 - Now"), { start: "2022-05", end: null })
      assert.strictEqual((yield* Effect.flip(parsePeriod("sometime"))).reason, "Unreadable period \"sometime\"")
    }))

  it.effect("maps legacy content onto the model", () =>
    Effect.gen(function*() {
      assert.deepStrictEqual(legacyImages(legacy), ["bibi.jpeg", "cover.webp"])
      const media = new Map([
        ["bibi.jpeg", MediaId.make("aaaaaaaaaa")],
        ["cover.webp", MediaId.make("bbbbbbbbbb")]
      ])
      const content = yield* fromLegacy(legacy, media)

      assert.strictEqual(content.profile.bio.fr, "Formée à [École](https://school.example).")
      assert.deepStrictEqual(content.profile.languages.map((l) => l.code), ["en"])

      const [experience] = content.experiences
      assert.strictEqual(experience?.id, "acme-corp-2022-09")
      assert.strictEqual(experience?.end, null)
      assert.strictEqual(experience?.highlights[0]?.description.en, "line\nbreak")
      assert.strictEqual(experience?.highlights[0]?.title.fr, "A-fr")

      const [project] = content.projects
      assert.strictEqual(project?.body.en, "Intro\n\nBody")
      assert.deepStrictEqual(project?.gallery, [MediaId.make("bbbbbbbbbb")])
      assert.deepStrictEqual(project?.technologies, ["TS"])
      assert.deepStrictEqual(project?.links.map((l) => l.href), ["https://r.example"])

      assert.strictEqual(content.skillGroups[0]?.id, "soft-skills")
      assert.isTrue(content.skillGroups[0]?.items[1]?.joke)
      assert.deepStrictEqual(content.sections.map((s) => s.id), ["home", "experience", "projects", "skills"])
    }))

  it.effect("fails on a missing image", () =>
    Effect.gen(function*() {
      const error = yield* Effect.flip(fromLegacy(legacy, new Map()))
      assert.strictEqual(error._tag, "LegacyImportError")
    }))
})
