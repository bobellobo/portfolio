import type { Published } from "#domain/Content"
import { describe, expect, it } from "vitest"
import { careerFacts, cityOf } from "./shared.ts"

const job = (city: string, start: string, end: string | null) =>
  ({
    location: { en: `${city}, Somewhere`, fr: `${city}, Quelque part` },
    start,
    end
  }) as unknown as Published.Experience

describe("careerFacts", () => {
  it("measures the career: places in order, whole years, positions", () => {
    const experiences = [
      job("Bordeaux", "2026-09", null),
      job("Catania", "2024-01", "2026-01"),
      job("Bordeaux", "2022-09", "2023-08"),
      job("Bordeaux", "2022-05", "2022-08")
    ]
    expect(careerFacts(experiences, "en")).toEqual(["Bordeaux ⇄ Catania", "4 years", "4 positions"])
    expect(careerFacts(experiences, "fr")).toEqual(["Bordeaux ⇄ Catania", "4 ans", "4 postes"])
  })

  it("handles one place, a short career and none at all", () => {
    expect(careerFacts([job("Lyon", "2025-01", "2025-03")], "en")).toEqual(["Lyon", "1 year", "1 position"])
    expect(careerFacts([job("A", "2020-01", "2021-01"), job("B", "2021-01", null), job("C", "2022-01", null)], "en")[0])
      .toBe("A → B → C")
    expect(careerFacts([], "en")).toEqual([])
  })

  it("keeps the city of a location", () => {
    expect(cityOf("Catania, Italy")).toBe("Catania")
  })
})
