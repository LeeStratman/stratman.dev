import { describe, expect, it } from 'vitest'
import {
  CONSTELLATION_HIT_RADIUS_PX,
  CONSTELLATION_STARS,
  NO_CONSTELLATION_PROGRESS,
  clickConstellation,
} from '@/lib/constellation'
import type { ConstellationProgress } from '@/lib/constellation'

const VIEWPORT = { width: 1440, height: 900 }
/** The hero's text column on desktop sits left of this fraction of the width. */
const TEXT_COLUMN_RIGHT_EDGE = 0.55

function starAt(index: number) {
  const star = CONSTELLATION_STARS[index]
  return { x: star.x * VIEWPORT.width, y: star.y * VIEWPORT.height }
}

function clickStars(indices: readonly number[], start: ConstellationProgress = NO_CONSTELLATION_PROGRESS) {
  return indices.reduce(
    (last, index) => clickConstellation(last.progress, starAt(index), VIEWPORT),
    { progress: start, isClaimed: false, isComplete: false },
  )
}

describe('clickConstellation', () => {
  it('completes when all five stars are clicked in order', () => {
    const result = clickStars([0, 1, 2, 3, 4])

    expect(result.isComplete).toBe(true)
  })

  it('connects one more star per correct click and claims it', () => {
    const result = clickStars([0, 1])

    expect(result).toMatchObject({ progress: { connected: 2 }, isClaimed: true, isComplete: false })
  })

  it('accepts a click just inside the hit radius', () => {
    const star = starAt(0)

    const result = clickConstellation(NO_CONSTELLATION_PROGRESS, { x: star.x + CONSTELLATION_HIT_RADIUS_PX - 1, y: star.y }, VIEWPORT)

    expect(result.progress.connected).toBe(1)
  })

  it('resets and still claims the click when the wrong star is hit', () => {
    const result = clickStars([0, 1, 3])

    expect(result).toMatchObject({ progress: { connected: 0 }, isClaimed: true, isComplete: false })
  })

  it('restarts from the first star when it is clicked out of turn', () => {
    const result = clickStars([0, 1, 0])

    expect(result.progress.connected).toBe(1)
  })

  it('resets without claiming when the click misses every star', () => {
    const { progress } = clickStars([0, 1])

    const result = clickConstellation(progress, { x: 10, y: VIEWPORT.height - 10 }, VIEWPORT)

    expect(result).toMatchObject({ progress: { connected: 0 }, isClaimed: false })
  })
})

describe('CONSTELLATION_STARS', () => {
  it('has five stars', () => {
    expect(CONSTELLATION_STARS).toHaveLength(5)
  })

  it('sits inside the viewport and clear of the hero text column', () => {
    const misplaced = CONSTELLATION_STARS.filter(
      ({ x, y }) => x <= TEXT_COLUMN_RIGHT_EDGE || x >= 1 || y <= 0 || y >= 1,
    )

    expect(misplaced).toEqual([])
  })
})
