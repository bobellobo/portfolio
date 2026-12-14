import { NodeServices } from "@effect/platform-node"
import { assert, describe, it } from "@effect/vitest"
import { Effect, Layer, Option } from "effect"
import sharp from "sharp"
import { SocialCardRenderer, truncate } from "./SocialCards.ts"

const card = {
  path: "/social/fr/projects/x.jpg",
  prompt: "~/projects/x",
  title: "Étude d'impact <musique & émotion>",
  subtitle: "Un résumé. ".repeat(40),
  name: "Ada",
  image: null
}

describe("social cards", () => {
  it("cuts long text at a word", () => {
    assert.strictEqual(truncate("short", 10), "short")
    assert.strictEqual(truncate("one two, three four", 12), "one two…")
  })

  it.effect("draws a 1200 × 630 JPEG, with or without a picture", () =>
    Effect.gen(function*() {
      const renderer = yield* SocialCardRenderer
      const picture = yield* Effect.promise(() =>
        sharp({ create: { width: 300, height: 900, channels: 3, background: "#0a8" } }).webp().toBuffer()
      )
      for (const image of [Option.none(), Option.some(picture)]) {
        const bytes = yield* renderer.render(card, image)
        const meta = yield* Effect.promise(() => sharp(bytes).metadata())
        assert.deepStrictEqual([meta.format, meta.width, meta.height], ["jpeg", 1200, 630])
      }
    }).pipe(Effect.provide(SocialCardRenderer.layer.pipe(Layer.provide(NodeServices.layer)))))
})
