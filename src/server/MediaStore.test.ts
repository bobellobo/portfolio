import { NodeServices } from "@effect/platform-node"
import { assert, describe, it } from "@effect/vitest"
import { ConfigProvider, Effect, Layer, Option } from "effect"
import { mkdtempSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import sharp from "sharp"
import { layerDatabase } from "./Database.ts"
import { MediaStore } from "./MediaStore.ts"

const TestMedia = () =>
  MediaStore.layer.pipe(
    Layer.provide(layerDatabase(":memory:")),
    Layer.provide(NodeServices.layer),
    Layer.provide(ConfigProvider.layer(ConfigProvider.fromUnknown({
      MEDIA_DIR: mkdtempSync(join(tmpdir(), "portfolio-media-"))
    })))
  )

const png = (width: number, height: number) =>
  Effect.promise(() =>
    sharp({ create: { width, height, channels: 3, background: { r: 10, g: 200, b: 120 } } }).png().toBuffer()
  )

describe("MediaStore", () => {
  it.effect("stores images as resized WebP, once per content", () =>
    Effect.gen(function*() {
      const media = yield* MediaStore
      const stored = yield* media.put(yield* png(3000, 1500), "wide.png")
      assert.strictEqual(stored.width, 1920)
      assert.strictEqual(stored.height, 960)

      const again = yield* media.put(yield* png(3000, 1500), "copy.png")
      assert.strictEqual(again.id, stored.id)
      assert.strictEqual((yield* media.list).length, 1)

      const bytes = yield* media.read(stored.id)
      assert.isTrue(Option.isSome(bytes))
      const meta = yield* Effect.promise(() => sharp(Option.getOrThrow(bytes)).metadata())
      assert.strictEqual(meta.format, "webp")
    }).pipe(Effect.provide(TestMedia())))
})
