import { describe, expect, it } from "vitest"
import { figureVisualizations } from "@/components/article/figure-registry"
import { isVizId, vizIds } from "@/lib/vizzes"

describe("vizIds", () => {
  it("lists exactly the figures that have a component", () => {
    expect([...vizIds].sort()).toEqual(Object.keys(figureVisualizations).sort())
  })
})

describe("isVizId", () => {
  it("rejects an unknown id", () => {
    expect(isVizId("not-a-viz")).toBe(false)
  })
})
