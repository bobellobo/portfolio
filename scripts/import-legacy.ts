// Imports the old Vue site's content into the database.
//
//   pnpm content:import <path/to/resume/content> [--publish] [--force]
//
// Reads `json/*.json` and `images/*` (read-only), stores every image through
// MediaStore, replaces the draft with the imported content and, with
// `--publish`, publishes it. Refuses to overwrite a draft that has content
// unless `--force` is given. Uses DATABASE_PATH and MEDIA_DIR like the server.
import { NodeRuntime, NodeServices } from "@effect/platform-node"
import { Console, Effect, FileSystem, Layer, Path, Schema } from "effect"
import type { MediaId } from "../src/domain/Media.ts"
import { ContentStore } from "../src/server/ContentStore.ts"
import { DatabaseLive } from "../src/server/Database.ts"
import {
  fromLegacy,
  LegacyEnsc,
  legacyImages,
  LegacyImportError,
  LegacyMessages,
  LegacyProfile,
  LegacyProjects
} from "../src/server/legacy/LegacyImport.ts"
import { MediaStore } from "../src/server/MediaStore.ts"

const args = process.argv.slice(2)
const dir = args.find((arg) => !arg.startsWith("--"))
const publish = args.includes("--publish")
const force = args.includes("--force")

const program = Effect.gen(function*() {
  if (dir === undefined) {
    return yield* new LegacyImportError({
      reason: "Usage: pnpm content:import <path/to/content> [--publish] [--force]"
    })
  }
  const fs = yield* FileSystem.FileSystem
  const path = yield* Path.Path
  const readJson = <S extends Schema.Top>(schema: S, file: string) =>
    fs.readFileString(path.join(dir, "json", file)).pipe(
      Effect.flatMap(Schema.decodeUnknownEffect(Schema.fromJsonString(schema))),
      Effect.mapError((error) => new LegacyImportError({ reason: `${file}: ${error.message}` }))
    )

  const legacy = {
    profile: yield* readJson(LegacyProfile, "profile.json"),
    projects: yield* readJson(LegacyProjects, "projects.json"),
    ensc: yield* readJson(LegacyEnsc, "ensc.json"),
    messages: {
      en: yield* readJson(LegacyMessages, "i18n/en.json"),
      fr: yield* readJson(LegacyMessages, "i18n/fr.json")
    }
  }

  const store = yield* ContentStore
  const draft = yield* store.draft
  if (draft.info.revision > 0 && !force) {
    return yield* new LegacyImportError({
      reason: `The draft already has content (revision ${draft.info.revision}). Re-run with --force to replace it.`
    })
  }

  const mediaStore = yield* MediaStore
  const media = new Map<string, MediaId>()
  for (const name of legacyImages(legacy)) {
    const bytes = yield* fs.readFile(path.join(dir, "images", name))
    const stored = yield* mediaStore.put(bytes, name)
    media.set(name, stored.id)
    yield* Console.log(`image  ${name} -> ${stored.id}.webp (${stored.width}x${stored.height}, ${stored.bytes} B)`)
  }

  const content = yield* fromLegacy(legacy, media)
  const saved = yield* store.saveDraft(draft.info.revision, content)
  yield* Console.log(
    `draft  revision ${saved.revision}: ${content.sections.length} sections, ${content.experiences.length} experiences, ` +
      `${content.projects.length} projects, ${content.skillGroups.length} skill groups, ${content.pages.length} pages`
  )
  if (publish) {
    const release = yield* store.publish("Imported from the legacy site")
    yield* Console.log(`publish release #${release.id}`)
  }
})

program.pipe(
  Effect.catchTag("LegacyImportError", (error) =>
    Console.error(`import failed: ${error.reason}`).pipe(
      Effect.andThen(Effect.sync(() => {
        process.exitCode = 1
      }))
    )),
  Effect.provide(
    Layer.mergeAll(ContentStore.layer, MediaStore.layer).pipe(
      Layer.provideMerge(DatabaseLive),
      Layer.provideMerge(NodeServices.layer)
    )
  ),
  NodeRuntime.runMain
)
