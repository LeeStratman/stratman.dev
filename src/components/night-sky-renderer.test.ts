// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { createNightSkyRenderer } from "@/components/night-sky-renderer"
import { NO_GRAVITY, asContext, fakeContext, fakeGravity } from "@/test/fake-sky"
import type { FakeContext } from "@/test/fake-sky"
import type { GravityProbe } from "@/lib/gravity-field"

const SEED = 7
const LAID_OUT = { width: 800, height: 600 }
const NOT_LAID_OUT = { width: 0, height: 0 }
const SHIFT = { dx: 9, dy: -4 }
const ANIMATED_TIME_S = 2
const MASS = { x: 400, y: 300, strength: 1 }

function laidOutRenderer(ctx: FakeContext, gravity: GravityProbe = NO_GRAVITY) {
  const renderer = createNightSkyRenderer(document.createElement("canvas"), asContext(ctx), {
    seed: SEED,
    tint: null,
    gravity,
  })
  renderer.resize(LAID_OUT, 1)
  return renderer
}

/** Star centers drawn in a frame (the first arc of each star). */
function starCenters(ctx: FakeContext): [number, number][] {
  return ctx.arc.mock.calls.map(([x, y]) => [x, y])
}

beforeEach(() => {
  // Offscreen nebula layers need no real drawing for these behaviors.
  vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue(null)
})

afterEach(() => {
  vi.restoreAllMocks()
})

describe("createNightSkyRenderer", () => {
  it("does not throw when asked to draw before the page has a size", () => {
    const renderer = createNightSkyRenderer(document.createElement("canvas"), asContext(fakeContext()), {
      seed: SEED,
      tint: null,
      gravity: NO_GRAVITY,
    })
    renderer.resize(NOT_LAID_OUT, 1)

    expect(() => renderer.drawFrame(0, 0)).not.toThrow()
  })

  it("draws stars once the page has a size", () => {
    const ctx = fakeContext()

    laidOutRenderer(ctx).drawStill()

    expect(ctx.fill).toHaveBeenCalled()
  })

  it("sizes the canvas for the device pixel ratio so stars stay sharp", () => {
    const canvas = document.createElement("canvas")
    const renderer = createNightSkyRenderer(canvas, asContext(fakeContext()), {
      seed: SEED,
      tint: null,
      gravity: NO_GRAVITY,
    })

    renderer.resize(LAID_OUT, 2)

    expect([canvas.width, canvas.height]).toEqual([LAID_OUT.width * 2, LAID_OUT.height * 2])
  })
})

describe("night sky gravity", () => {
  it("draws every star shifted by the gravity displacement in animated frames", () => {
    const still = fakeContext()
    const bent = fakeContext()
    laidOutRenderer(still).drawFrame(0, ANIMATED_TIME_S)

    laidOutRenderer(bent, fakeGravity({ shift: SHIFT })).drawFrame(0, ANIMATED_TIME_S)

    const expected = starCenters(still).map(([x, y]) => [x + SHIFT.dx, y + SHIFT.dy])
    expect(starCenters(bent)).toEqual(expected)
  })

  it("ignores gravity in still frames under reduced motion", () => {
    const plain = fakeContext()
    const withGravity = fakeContext()
    laidOutRenderer(plain).drawStill()

    laidOutRenderer(withGravity, fakeGravity({ shift: SHIFT, masses: [MASS] })).drawStill()

    expect(starCenters(withGravity)).toEqual(starCenters(plain))
  })

  it("draws a glow for each visible mass", () => {
    const ctx = fakeContext()

    laidOutRenderer(ctx, fakeGravity({ masses: [MASS] })).drawFrame(0, ANIMATED_TIME_S)

    expect(ctx.stroke).toHaveBeenCalledOnce()
  })
})

describe("night sky events", () => {
  const FRAME_S = 0.1
  const TEN_MINUTES_OF_FRAMES = 6_000

  /** Animates frame by frame until a meteor or comet streak is drawn; returns how many frames it took. */
  function framesUntilStreak(ctx: FakeContext): number | null {
    const renderer = laidOutRenderer(ctx)
    for (let frame = 0; frame < TEN_MINUTES_OF_FRAMES; frame++) {
      ctx.createLinearGradient.mockClear()
      renderer.drawFrame(0, frame * FRAME_S)
      if (ctx.createLinearGradient.mock.calls.length > 0) return frame
    }
    return null
  }

  it("draws a meteor or comet within ten minutes of animated viewing", () => {
    expect(framesUntilStreak(fakeContext())).not.toBeNull()
  })

  it("never draws an event in still frames under reduced motion", () => {
    const ctx = fakeContext()
    const renderer = laidOutRenderer(ctx)

    for (let frame = 0; frame < TEN_MINUTES_OF_FRAMES; frame++) renderer.drawStill()

    expect(ctx.createLinearGradient).not.toHaveBeenCalled()
  })
})

describe("night sky discovery hooks", () => {
  const FRAME_S = 0.1
  const TEN_MINUTES_OF_FRAMES = 6_000
  const W_STARS = [
    { x: 0.6, y: 0.14 },
    { x: 0.67, y: 0.22 },
    { x: 0.74, y: 0.15 },
    { x: 0.82, y: 0.23 },
    { x: 0.9, y: 0.13 },
  ]

  it("reports when a cosmic event becomes visible", () => {
    const onActiveEventChange = vi.fn()
    const renderer = createNightSkyRenderer(document.createElement("canvas"), asContext(fakeContext()), {
      seed: SEED,
      tint: null,
      gravity: NO_GRAVITY,
      onActiveEventChange,
    })
    renderer.resize(LAID_OUT, 1)

    for (let frame = 0; frame < TEN_MINUTES_OF_FRAMES && onActiveEventChange.mock.calls.length === 0; frame++) {
      renderer.drawFrame(0, frame * FRAME_S)
    }

    expect(onActiveEventChange.mock.calls[0][0]).toMatchObject({ kind: expect.any(String) })
  })

  it("draws a line through each connected constellation star, even in still frames", () => {
    const ctx = fakeContext()
    const renderer = laidOutRenderer(ctx)
    renderer.setConstellation({ stars: W_STARS, connected: 3 })

    renderer.drawStill()

    expect(ctx.moveTo).toHaveBeenCalledOnce()
    expect(ctx.lineTo).toHaveBeenCalledTimes(2)
  })

  it("draws no constellation once it is hidden", () => {
    const ctx = fakeContext()
    const renderer = laidOutRenderer(ctx)
    renderer.setConstellation({ stars: W_STARS, connected: 3 })
    renderer.setConstellation(null)

    renderer.drawStill()

    expect(ctx.lineTo).not.toHaveBeenCalled()
  })
})
