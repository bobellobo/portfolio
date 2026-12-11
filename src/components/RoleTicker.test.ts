import { assert, describe, it } from "@effect/vitest"
import { Effect } from "effect"
import { Story } from "effect/ui/testing"
import { RoleTicker, RoleTickerMessage } from "./RoleTicker.ts"

describe("RoleTicker", () => {
  it.effect("cycles through the roles and wraps around", () =>
    Effect.gen(function*() {
      const story = yield* Story.make(RoleTicker, { roles: ["a", "b", "c"] })
      assert.strictEqual(story.model.index, 0)
      story.send(RoleTickerMessage.Ticked()).send(RoleTickerMessage.Ticked())
      assert.strictEqual(story.model.index, 2)
      story.send(RoleTickerMessage.Ticked())
      assert.strictEqual(story.model.index, 0)
    }))
})
