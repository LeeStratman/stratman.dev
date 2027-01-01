import { describe, expect, it } from "vitest"
import {
  TWIN_OFFSET_DEG,
  bobPositions,
  degreesApart,
  energy,
  pendulum,
  stepPendulum,
  twinOf,
} from "@/lib/double-pendulum"
import type { PendulumState } from "@/lib/double-pendulum"

const DT = 1 / 600

function run(state: PendulumState, seconds: number): PendulumState {
  let current = state
  for (let t = 0; t < seconds; t += DT) current = stepPendulum(current, DT)
  return current
}

describe("stepPendulum", () => {
  it("leaves a pendulum hanging straight down at rest", () => {
    const resting = pendulum(0, 0)

    const later = run(resting, 2)

    expect(later.theta1).toBeCloseTo(0, 12)
    expect(later.theta2).toBeCloseTo(0, 12)
  })

  it("conserves energy through a chaotic swing", () => {
    const start = pendulum(150, -30)

    const later = run(start, 10)

    expect(Math.abs((energy(later) - energy(start)) / energy(start))).toBeLessThan(1e-5)
  })
})

describe("twinOf", () => {
  it("starts the twin exactly the offset apart", () => {
    const original = pendulum(120)

    expect(degreesApart(twinOf(original).theta1, original.theta1)).toBeCloseTo(TWIN_OFFSET_DEG, 9)
  })

  it("lets a tiny offset grow into a visible difference on a big swing", () => {
    const original = pendulum(170, 170)

    const a = run(original, 10)
    const b = run(twinOf(original), 10)

    expect(degreesApart(a.theta2, b.theta2)).toBeGreaterThan(10)
  })

  it("keeps the twins together on a gentle swing", () => {
    const original = pendulum(30, 30)

    const a = run(original, 10)
    const b = run(twinOf(original), 10)

    expect(degreesApart(a.theta2, b.theta2)).toBeLessThan(0.1)
  })
})

describe("bobPositions", () => {
  it("places a horizontal first arm level with the pivot", () => {
    const { x1, y1, x2, y2 } = bobPositions(pendulum(90, 0), 10)

    expect([x1, y1, x2, y2].map((v) => Number(v.toFixed(9)))).toEqual([10, 0, 10, 10])
  })
})

describe("degreesApart", () => {
  it("measures the short way around the circle", () => {
    expect(degreesApart((350 * Math.PI) / 180, (10 * Math.PI) / 180)).toBeCloseTo(20, 9)
  })
})
