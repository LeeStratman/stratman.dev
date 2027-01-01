import { describe, expect, it } from 'vitest'
import {
  LAYER_PARALLAX,
  STARS_PER_MEGAPIXEL,
  generateSkyScene,
  kelvin,
  layerOffset,
} from '@/lib/sky-scene'
import type { Kelvin, SkyScene, Viewport } from '@/lib/sky-scene'

const DESKTOP: Viewport = { width: 1920, height: 1080 }
const PHONE: Viewport = { width: 375, height: 812 }
const SEED = 42
const SCROLL_DISTANCE = 1000

type TemperatureBand = 'orange-red' | 'yellow-white' | 'blue-white' | 'other'

function bandOf(temperature: Kelvin): TemperatureBand {
  if (temperature <= 4_500) return 'orange-red'
  if (temperature >= 5_000 && temperature <= 7_000) return 'yellow-white'
  if (temperature >= 8_000) return 'blue-white'
  return 'other'
}

function bandsIn(scene: SkyScene): Set<TemperatureBand> {
  return new Set(scene.stars.map((star) => bandOf(star.temperature)))
}

function expectedStarCount(viewport: Viewport): number {
  return ((viewport.width * viewport.height) / 1_000_000) * STARS_PER_MEGAPIXEL
}

describe('generateSkyScene', () => {
  it.each([DESKTOP, PHONE])(
    'draws a star count proportional to viewport area ($width×$height)',
    (viewport) => {
      const scene = generateSkyScene(viewport, SEED)

      expect(scene.stars.length).toBe(Math.round(expectedStarCount(viewport)))
    },
  )

  it('draws fewer stars on a phone than on a desktop', () => {
    const phone = generateSkyScene(PHONE, SEED)
    const desktop = generateSkyScene(DESKTOP, SEED)

    expect(phone.stars.length).toBeLessThan(desktop.stars.length)
  })

  it.each([1, 7, 42, 1234])(
    'includes orange-red, yellow-white, and blue-white stars (seed %i)',
    (seed) => {
      const scene = generateSkyScene(DESKTOP, seed)

      const bands = bandsIn(scene)

      expect(bands).toEqual(new Set(['orange-red', 'yellow-white', 'blue-white']))
    },
  )

  it('produces the same scene for the same viewport and seed', () => {
    const first = generateSkyScene(DESKTOP, SEED)

    const second = generateSkyScene(DESKTOP, SEED)

    expect(second).toEqual(first)
  })

  it('produces a different scene for a different seed', () => {
    const first = generateSkyScene(DESKTOP, SEED)

    const second = generateSkyScene(DESKTOP, SEED + 1)

    expect(second.stars[0]).not.toEqual(first.stars[0])
  })

  it.each([DESKTOP, PHONE])(
    'centers at least one nebula inside the viewport ($width×$height)',
    (viewport) => {
      const scene = generateSkyScene(viewport, SEED)

      const inside = scene.nebulae.filter(
        (n) => n.x >= 0 && n.x <= viewport.width && n.y >= 0 && n.y <= viewport.height,
      )

      expect(inside.length).toBeGreaterThanOrEqual(1)
    },
  )

  it('places every star inside the viewport', () => {
    const scene = generateSkyScene(PHONE, SEED)

    const outside = scene.stars.filter(
      (s) => s.x < 0 || s.x > PHONE.width || s.y < 0 || s.y > PHONE.height,
    )

    expect(outside).toEqual([])
  })

  it('returns an empty scene for a zero-size viewport', () => {
    const scene = generateSkyScene({ width: 0, height: 600 }, SEED)

    expect(scene.stars).toEqual([])
    expect(scene.nebulae).toEqual([])
  })
})

describe('layerOffset', () => {
  it.each([0, 1, 2] as const)('is zero at the top of the page (layer %i)', (layer) => {
    expect(layerOffset(layer, 0, DESKTOP.height)).toBe(0)
  })

  it('moves the nearest layer at least twice as far as the farthest', () => {
    const far = layerOffset(0, SCROLL_DISTANCE, DESKTOP.height)

    const near = layerOffset(2, SCROLL_DISTANCE, DESKTOP.height)

    expect(near).toBeGreaterThanOrEqual(2 * far)
  })

  it('declares a nearest parallax factor at least twice the farthest', () => {
    expect(LAYER_PARALLAX[2]).toBeGreaterThanOrEqual(2 * LAYER_PARALLAX[0])
  })

  it('wraps long scrolls into the viewport height', () => {
    const offset = layerOffset(2, 1_000_000, DESKTOP.height)

    expect(offset).toBeGreaterThanOrEqual(0)
    expect(offset).toBeLessThan(DESKTOP.height)
  })

  it('stays non-negative during overscroll above the top', () => {
    const offset = layerOffset(2, -120, DESKTOP.height)

    expect(offset).toBeGreaterThanOrEqual(0)
    expect(offset).toBeLessThan(DESKTOP.height)
  })

  it('returns zero for a zero-height viewport', () => {
    expect(layerOffset(1, 500, 0)).toBe(0)
  })
})

describe('kelvin', () => {
  it('accepts a Sun-like temperature', () => {
    expect(kelvin(5_778)).toBe(5_778)
  })

  it.each([1_999, 40_001, Number.NaN, Number.POSITIVE_INFINITY])(
    'rejects %d as outside the stellar range',
    (value) => {
      expect(() => kelvin(value)).toThrow(RangeError)
    },
  )
})
