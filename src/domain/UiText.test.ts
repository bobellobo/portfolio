import { describe, expect, it } from "@effect/vitest"
import { formatMonth, formatPeriod, languageName } from "./UiText.ts"

describe("formatting", () => {
  it("formats months and periods per locale", () => {
    expect(formatMonth("2022-09", "en")).toBe("Sep 2022")
    expect(formatMonth("2024-08", "fr")).toBe("août 2024")
    expect(formatPeriod("2026-09", null, "fr")).toBe("sept. 2026 — Aujourd'hui")
    expect(formatPeriod("2022-05", "2022-08", "en")).toBe("May 2022 — Aug 2022")
  })

  it("names languages", () => {
    expect(languageName("it", "fr")).toBe("Italien")
    expect(languageName("xx", "en")).toBe("XX")
  })
})
