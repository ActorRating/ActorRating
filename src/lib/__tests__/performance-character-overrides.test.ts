/**
 * @jest-environment node
 */

import {
  PERFORMANCE_CHARACTER_OVERRIDES,
  resolvePerformanceCharacter,
} from "@/lib/performance-character-overrides"

describe("performance character overrides", () => {
  it("corrects Theron / Odyssey Circe → Calypso", () => {
    expect(
      PERFORMANCE_CHARACTER_OVERRIDES["charlize-theron::the-odyssey-2026"],
    ).toBe("Calypso")
    expect(
      resolvePerformanceCharacter(
        "charlize-theron",
        "the-odyssey-2026",
        "Circe",
      ),
    ).toBe("Calypso")
  })

  it("leaves unrelated credits untouched", () => {
    expect(
      resolvePerformanceCharacter("anne-hathaway", "the-odyssey-2026", "Penelope"),
    ).toBe("Penelope")
    expect(resolvePerformanceCharacter(null, "the-odyssey-2026", "Circe")).toBe(
      "Circe",
    )
  })
})
