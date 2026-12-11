import { describe, expect, it } from "@effect/vitest"
import { Option } from "effect"
import { transitionOf } from "./App.ts"
import { AppRoute } from "./routes.ts"

const route = (url: string) => Option.getOrThrow(AppRoute.parse(url))

describe("page transitions", () => {
  it("slides forward into detail pages and back home", () => {
    expect(transitionOf(route("/en"), route("/en/projects/x"))).toEqual(["forward"])
    expect(transitionOf(route("/en/projects/x"), route("/en"))).toEqual(["back"])
    expect(transitionOf(route("/en/projects/x"), route("/en/ensc"))).toEqual([])
  })

  it("cross-fades a language switch and skips same-page updates", () => {
    expect(transitionOf(route("/en"), route("/fr"))).toEqual([])
    expect(transitionOf(route("/en"), route("/en"))).toBeUndefined()
  })
})
