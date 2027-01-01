import { describe, expect, it, vi } from "vitest"
import { EVENT_GLOW_MAX_ALPHA } from "@/components/cosmic-event-drawing"
import { NIGHT_MASS_GLOW, drawMassGlows } from "@/components/mass-glow"
import { asContext, fakeContext } from "@/test/fake-sky"

const FULL = { x: 50, y: 60, strength: 1 }
const HALF = { x: 50, y: 60, strength: 0.5 }

/** Alpha of the solid core, the last fill style set for a mass. */
function coreAlpha(ctx: ReturnType<typeof fakeContext>): number {
  const match = String(ctx.fillStyle).match(/, ([\d.]+)\)$/)
  if (!match) throw new Error(`core fill style not an rgba(): ${String(ctx.fillStyle)}`)
  return Number(match[1])
}

describe("drawMassGlows", () => {
  it("draws nothing when no masses are visible", () => {
    const ctx = fakeContext()

    drawMassGlows(asContext(ctx), [], NIGHT_MASS_GLOW)

    expect(ctx.fill).not.toHaveBeenCalled()
  })

  it("draws one Einstein ring per mass", () => {
    const ctx = fakeContext()

    drawMassGlows(asContext(ctx), [FULL, { ...FULL, x: 300 }], NIGHT_MASS_GLOW)

    expect(ctx.stroke).toHaveBeenCalledTimes(2)
  })

  it("draws a fading mass fainter than a fresh one", () => {
    const fresh = fakeContext()
    const fading = fakeContext()
    drawMassGlows(asContext(fresh), [FULL], NIGHT_MASS_GLOW)

    drawMassGlows(asContext(fading), [HALF], NIGHT_MASS_GLOW)

    expect(coreAlpha(fading)).toBeLessThan(coreAlpha(fresh))
  })

  it("keeps the halo and ring within the contrast cap", () => {
    const ctx = fakeContext()
    const alphas: number[] = []
    const recordStop = (_offset: number, color: string) => alphas.push(Number(color.match(/, ([\d.]+)\)$/)?.[1]))
    ctx.createRadialGradient.mockImplementation(() => ({ addColorStop: vi.fn(recordStop) }))

    drawMassGlows(asContext(ctx), [FULL], NIGHT_MASS_GLOW)

    const ringAlpha = Number(String(ctx.strokeStyle).match(/, ([\d.]+)\)$/)?.[1])
    expect(Math.max(...alphas, ringAlpha)).toBeLessThanOrEqual(EVENT_GLOW_MAX_ALPHA)
  })
})
