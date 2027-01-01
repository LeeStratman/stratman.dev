/**
 * The hidden constellation on the home page: five stars clicked in order.
 * Pure — positions are viewport fractions and clicks are checked by distance.
 */
import type { UnitPoint } from '@/lib/cosmic-events'
import type { Point } from '@/lib/gravity-field'
import type { Viewport } from '@/lib/sky-scene'

/**
 * Cassiopeia's "W", left to right, in the band above the hero and right of
 * its text so the stars sit on open background.
 */
export const CONSTELLATION_STARS: readonly UnitPoint[] = [
  { x: 0.6, y: 0.14 },
  { x: 0.67, y: 0.22 },
  { x: 0.74, y: 0.15 },
  { x: 0.82, y: 0.23 },
  { x: 0.9, y: 0.13 },
]

export const CONSTELLATION_HIT_RADIUS_PX = 16

export interface ConstellationProgress {
  /** Stars connected so far, 0–5. */
  readonly connected: number
}

export const NO_CONSTELLATION_PROGRESS: ConstellationProgress = { connected: 0 }

export interface ConstellationClick {
  readonly progress: ConstellationProgress
  /** A constellation star was hit (right or wrong), so the click must not drop a mass. */
  readonly isClaimed: boolean
  /** This click connected the final star. */
  readonly isComplete: boolean
}

function hitStar(point: Point, viewport: Viewport): number | null {
  const index = CONSTELLATION_STARS.findIndex(
    (star) =>
      Math.hypot(star.x * viewport.width - point.x, star.y * viewport.height - point.y) <= CONSTELLATION_HIT_RADIUS_PX,
  )
  return index === -1 ? null : index
}

/**
 * The next state after a click: the expected star connects; any other
 * constellation star restarts the sequence (counting as its first star when it
 * is one); a click away from every star resets without claiming.
 */
export function clickConstellation(
  progress: ConstellationProgress,
  point: Point,
  viewport: Viewport,
): ConstellationClick {
  const hit = hitStar(point, viewport)
  if (hit === null) return { progress: NO_CONSTELLATION_PROGRESS, isClaimed: false, isComplete: false }
  if (hit !== progress.connected) {
    return { progress: { connected: hit === 0 ? 1 : 0 }, isClaimed: true, isComplete: false }
  }
  const connected = progress.connected + 1
  return { progress: { connected }, isClaimed: true, isComplete: connected === CONSTELLATION_STARS.length }
}
