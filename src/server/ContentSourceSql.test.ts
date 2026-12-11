import { assert, describe, it } from "@effect/vitest"
import { Effect, Layer } from "effect"
import { ContentSource } from "../content/ContentSource.ts"
import { ContentSourceSql } from "./ContentSourceSql.ts"
import { layerDatabase } from "./Database.ts"

const TestContent = ContentSourceSql.pipe(Layer.provide(layerDatabase(":memory:")))

describe("ContentSourceSql", () => {
  it.effect("migrates a fresh database and resolves the site per locale", () =>
    Effect.gen(function*() {
      const source = yield* ContentSource
      const en = yield* source.site("en")
      const fr = yield* source.site("fr")
      assert.strictEqual(en.name, fr.name)
      assert.notStrictEqual(en.tagline, fr.tagline)
    }).pipe(Effect.provide(TestContent)))
})
