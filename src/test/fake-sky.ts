/**
 * Test support for sky renderers: a recording 2D context and a gravity probe
 * with fixed answers.
 */
import { vi } from "vitest"
import type { Displacement, GravityProbe, VisibleMass } from "@/lib/gravity-field"

/** A 2D context that records drawing calls; like browsers, drawing a 0×0 image throws. */
export function fakeContext() {
  return {
    setTransform: vi.fn(),
    clearRect: vi.fn(),
    fillRect: vi.fn(),
    beginPath: vi.fn(),
    closePath: vi.fn(),
    arc: vi.fn<(x: number, y: number, radius: number, start: number, end: number) => void>(),
    ellipse: vi.fn(),
    fill: vi.fn(),
    stroke: vi.fn(),
    save: vi.fn(),
    restore: vi.fn(),
    translate: vi.fn<(x: number, y: number) => void>(),
    scale: vi.fn(),
    createRadialGradient: vi.fn(() => ({ addColorStop: vi.fn() })),
    createLinearGradient: vi.fn(() => ({ addColorStop: vi.fn() })),
    moveTo: vi.fn(),
    lineTo: vi.fn(),
    drawImage: vi.fn((image: HTMLCanvasElement) => {
      if (image.width === 0 || image.height === 0) throw new DOMException("zero-size image", "InvalidStateError")
    }),
    fillStyle: "" as unknown,
    strokeStyle: "" as unknown,
    lineWidth: 1,
    lineCap: "butt" as CanvasLineCap,
  }
}

export type FakeContext = ReturnType<typeof fakeContext>

export function asContext(ctx: FakeContext): CanvasRenderingContext2D {
  return ctx as unknown as CanvasRenderingContext2D
}

/** A probe that shifts every point by `shift` and reports `masses` as visible. */
export function fakeGravity(
  { shift = { dx: 0, dy: 0 }, masses = [] }: { shift?: Displacement; masses?: readonly VisibleMass[] } = {},
): GravityProbe {
  return {
    displacementAt: () => shift,
    visibleMasses: () => masses,
  }
}

export const NO_GRAVITY = fakeGravity()
