import { ContentSource } from "#content/ContentSource"
import { emptySiteContent, type SiteContent } from "#domain/Content"
import { NodeServices } from "@effect/platform-node"
import { assert, describe, it } from "@effect/vitest"
import { ConfigProvider, Effect, Layer, Option } from "effect"
import { SqlClient } from "effect/sql"
import { mkdtempSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { ContentSourceSql } from "./ContentSourceSql.ts"
import { ContentStore } from "./ContentStore.ts"
import { layerDatabase } from "./Database.ts"
import { MediaStore } from "./MediaStore.ts"

const TestStore = ContentStore.layer.pipe(Layer.provideMerge(layerDatabase(":memory:")))
const TestMedia = MediaStore.layer.pipe(
  Layer.provide(NodeServices.layer),
  Layer.provide(ConfigProvider.layer(ConfigProvider.fromUnknown({
    MEDIA_DIR: mkdtempSync(join(tmpdir(), "portfolio-media-"))
  })))
)
const TestSource = ContentSourceSql.pipe(Layer.provide(TestMedia), Layer.provideMerge(TestStore))

const named = (name: string): SiteContent => ({
  ...emptySiteContent,
  profile: { ...emptySiteContent.profile, name }
})

describe("ContentStore", () => {
  it.effect("starts from an empty draft and no release", () =>
    Effect.gen(function*() {
      const store = yield* ContentStore
      const draft = yield* store.draft
      assert.strictEqual(draft.info.revision, 0)
      assert.isFalse(draft.info.hasUnpublishedChanges)
      assert.deepStrictEqual(draft.content, emptySiteContent)
      assert.isTrue(Option.isNone(yield* store.published))
    }).pipe(Effect.provide(TestStore)))

  it.effect("saves drafts with optimistic revisions", () =>
    Effect.gen(function*() {
      const store = yield* ContentStore
      const first = yield* store.saveDraft(0, named("A"))
      assert.strictEqual(first.revision, 1)
      assert.isTrue(first.hasUnpublishedChanges)

      const stale = yield* Effect.flip(store.saveDraft(0, named("B")))
      assert.strictEqual(stale._tag, "RevisionConflict")

      yield* store.saveDraft(1, named("B"))
      assert.strictEqual((yield* store.draft).content.profile.name, "B")
    }).pipe(Effect.provide(TestStore)))

  it.effect("publishes snapshots and tracks unpublished changes", () =>
    Effect.gen(function*() {
      const store = yield* ContentStore
      const source = yield* ContentSource
      assert.strictEqual((yield* Effect.flip(source.published("en")))._tag, "ContentUnavailable")

      yield* store.saveDraft(0, named("A"))
      const release = yield* store.publish("first")
      assert.strictEqual(release.note, "first")
      assert.isFalse((yield* store.draft).info.hasUnpublishedChanges)
      assert.strictEqual((yield* source.published("en")).profile.name, "A")

      // Editing the draft doesn't change what is published.
      yield* store.saveDraft(1, named("B"))
      assert.isTrue((yield* store.draft).info.hasUnpublishedChanges)
      assert.strictEqual((yield* source.published("en")).profile.name, "A")

      yield* store.publish(null)
      assert.strictEqual((yield* source.published("en")).profile.name, "B")
      assert.deepStrictEqual((yield* store.releases).map((r) => r.id), [2, 1])
    }).pipe(Effect.provide(TestSource)))

  it.effect("treats content stored under an older model as equal to the same content now", () =>
    Effect.gen(function*() {
      const store = yield* ContentStore
      const sql = yield* SqlClient.SqlClient
      const content = named("Ada")
      // A release written before `cv` and `profile.availability` existed.
      const { cv: _cv, ...rest } = content
      const { availability: _availability, ...profile } = content.profile
      yield* sql`INSERT INTO releases (content, note, created_at)
        VALUES (${JSON.stringify({ ...rest, profile })}, ${null}, ${"2026-01-01T00:00:00.000Z"})`
      const info = yield* store.saveDraft(0, content)
      assert.isFalse(info.hasUnpublishedChanges)
      const changed = yield* store.saveDraft(1, named("Bo"))
      assert.isTrue(changed.hasUnpublishedChanges)
    }).pipe(Effect.provide(TestStore)))

  it.effect("restores a release into the draft", () =>
    Effect.gen(function*() {
      const store = yield* ContentStore
      yield* store.saveDraft(0, named("A"))
      const { id } = yield* store.publish(null)
      yield* store.saveDraft(1, named("B"))

      const restored = yield* store.restore(id)
      assert.strictEqual(restored.revision, 3)
      assert.isFalse(restored.hasUnpublishedChanges)
      assert.strictEqual((yield* store.draft).content.profile.name, "A")

      assert.strictEqual((yield* Effect.flip(store.restore(99)))._tag, "ReleaseNotFound")
    }).pipe(Effect.provide(TestStore)))

  it.effect("rejects content that breaks the model", () =>
    Effect.gen(function*() {
      const store = yield* ContentStore
      const duplicate: SiteContent = {
        ...emptySiteContent,
        sections: [...emptySiteContent.sections, ...emptySiteContent.sections]
      }
      const error = yield* Effect.flip(store.saveDraft(0, duplicate))
      assert.strictEqual(error._tag, "ContentStoreError")
      assert.strictEqual((yield* store.draft).info.revision, 0)
    }).pipe(Effect.provide(TestStore)))
})
