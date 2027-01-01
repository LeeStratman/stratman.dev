import { describe, expect, it, vi } from "vitest"
import {
  EVENT_GLOW_MAX_ALPHA,
  distanceToMeteor,
  drawComet,
  drawFlare,
  drawMeteor,
  pulsarBrightness,
  supernovaIntensity,
} from "@/components/cosmic-event-drawing"
import { asContext, fakeContext } from "@/test/fake-sky"
import type { CometEvent, MeteorEvent, PulsarEvent } from "@/lib/cosmic-events"

const VIEWPORT = { width: 1200, height: 800 }
const PROGRESS_SAMPLES = Array.from({ length: 21 }, (_, i) => i / 20)

const METEOR: MeteorEvent = { kind: "meteor", startsAtMs: 0, durationMs: 600, from: { x: 0.3, y: 0.1 }, to: { x: 0.5, y: 0.3 } }
const COMET: CometEvent = { kind: "comet", startsAtMs: 0, durationMs: 15_000, from: { x: 0.1, y: 0.3 }, to: { x: 0.9, y: 0.4 } }
const PULSAR: PulsarEvent = { kind: "pulsar", startsAtMs: 0, durationMs: 20_000, starIndex: 3, periodMs: 1_000 }

/** A context whose gradients record every color stop's alpha. */
function alphaRecordingContext() {
  const alphas: number[] = []
  const recordStop = (_offset: number, color: string) => {
    const match = color.match(/, ([\d.]+)\)$/)
    if (match) alphas.push(Number(match[1]))
  }
  const ctx = fakeContext()
  ctx.createLinearGradient.mockImplementation(() => ({ addColorStop: vi.fn(recordStop) }))
  ctx.createRadialGradient.mockImplementation(() => ({ addColorStop: vi.fn(recordStop) }))
  return { ctx, alphas }
}

describe("event glow cap", () => {
  it.each([
    ["meteor", (ctx: ReturnType<typeof fakeContext>, p: number) => drawMeteor(asContext(ctx), METEOR, p, VIEWPORT)],
    ["comet", (ctx: ReturnType<typeof fakeContext>, p: number) => drawComet(asContext(ctx), COMET, p, VIEWPORT)],
    ["supernova flare", (ctx: ReturnType<typeof fakeContext>, p: number) => drawFlare(asContext(ctx), 100, 100, supernovaIntensity(p))],
  ] as const)("never draws a %s brighter than the contrast cap", (_name, draw) => {
    const { ctx, alphas } = alphaRecordingContext()

    PROGRESS_SAMPLES.forEach((progress) => draw(ctx, progress))

    expect(Math.max(...alphas)).toBeLessThanOrEqual(EVENT_GLOW_MAX_ALPHA)
  })
})

describe("pulsarBrightness", () => {
  it("alternates between exactly two brightness levels", () => {
    // Sample every quarter period so the samples can't all land on the same phase.
    const quarterPeriods = PULSAR.durationMs / (PULSAR.periodMs / 4)
    const samples = Array.from({ length: quarterPeriods }, (_, i) => (i + 0.5) / quarterPeriods)

    const levels = new Set(samples.map((p) => pulsarBrightness(PULSAR, p)))

    expect(levels.size).toBe(2)
  })

  it("blinks at a steady rhythm: one full period later it is in the same state", () => {
    const quarterPeriod = PULSAR.periodMs / 4 / PULSAR.durationMs
    const onePeriod = PULSAR.periodMs / PULSAR.durationMs

    expect(pulsarBrightness(PULSAR, quarterPeriod)).toBe(pulsarBrightness(PULSAR, quarterPeriod + onePeriod))
  })

  it("is in the opposite state half a period later", () => {
    const quarterPeriod = PULSAR.periodMs / 4 / PULSAR.durationMs
    const halfPeriod = PULSAR.periodMs / 2 / PULSAR.durationMs

    expect(pulsarBrightness(PULSAR, quarterPeriod)).not.toBe(pulsarBrightness(PULSAR, quarterPeriod + halfPeriod))
  })
})

describe("supernovaIntensity", () => {
  it.each([0, 1])("is dark at progress %d", (progress) => {
    expect(supernovaIntensity(progress)).toBe(0)
  })

  it("reaches full brightness early, then fades", () => {
    const peak = Math.max(...PROGRESS_SAMPLES.map(supernovaIntensity))
    const nearEnd = supernovaIntensity(0.9)

    expect(peak).toBeGreaterThan(0.95)
    expect(nearEnd).toBeLessThan(0.1)
  })

  it("brightens faster than it fades", () => {
    expect(supernovaIntensity(0.1)).toBeGreaterThan(supernovaIntensity(0.9))
  })
})

describe("distanceToMeteor", () => {
  // The path runs (360, 80) → (600, 240) px; at progress 0.5 the head is at (480, 160).
  const HALFWAY = 0.5

  it("is zero for a point on the path the meteor has covered", () => {
    expect(distanceToMeteor({ x: 438, y: 132 }, METEOR, HALFWAY, VIEWPORT)).toBeCloseTo(0)
  })

  it("still reaches the start of the path after the faded tail has moved on", () => {
    expect(distanceToMeteor({ x: 360, y: 80 }, METEOR, HALFWAY, VIEWPORT)).toBeCloseTo(0)
  })

  it("measures to the head for a point past where the meteor has reached", () => {
    expect(distanceToMeteor({ x: 480, y: 200 }, METEOR, HALFWAY, VIEWPORT)).toBeCloseTo(40)
  })

  it("stops at the end of the path once the meteor has finished", () => {
    expect(distanceToMeteor({ x: 600, y: 280 }, METEOR, 1.4, VIEWPORT)).toBeCloseTo(40)
  })

  it("grows for points farther from the path", () => {
    const near = distanceToMeteor({ x: 470, y: 140 }, METEOR, HALFWAY, VIEWPORT)
    const far = distanceToMeteor({ x: 600, y: 140 }, METEOR, HALFWAY, VIEWPORT)

    expect(far).toBeGreaterThan(near)
  })
})
