import { describe, expect, it } from "@effect/vitest"
import { bentoSpans } from "./bento.ts"

const rowsOf = (spans: ReadonlyArray<number>) => {
  const rows: Array<Array<number>> = [[]]
  let sum = 0
  for (const span of spans) {
    if (sum + span > 6) {
      rows.push([])
      sum = 0
    }
    rows.at(-1)!.push(span)
    sum += span
  }
  return rows
}

const none = (n: number) => Array.from({ length: n }, () => false)

describe("bentoSpans", () => {
  it("fills every row exactly, for any number of cards", () => {
    for (let n = 0; n <= 20; n++) {
      const spans = bentoSpans(none(n))
      expect(spans).toHaveLength(n)
      for (const row of rowsOf(spans)) {
        if (n > 0) expect(row.reduce((a, b) => a + b, 0)).toBe(6)
      }
    }
  })

  it("varies the rhythm and handles the remainder", () => {
    expect(bentoSpans(none(8))).toEqual([4, 2, 2, 2, 2, 2, 2, 2])
    expect(bentoSpans(none(4))).toEqual([4, 2, 3, 3])
    expect(bentoSpans(none(1))).toEqual([6])
  })

  it("never leaves a single card alone on the last row (except a lone card)", () => {
    for (let n = 2; n <= 20; n++) {
      expect(rowsOf(bentoSpans(none(n))).at(-1)!.length).toBeGreaterThan(1)
    }
  })

  it("gives featured cards the wide slot of their row", () => {
    expect(bentoSpans([false, true, false, false])).toEqual([2, 4, 3, 3])
  })
})
