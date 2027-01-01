import { describe, expect, it } from 'vitest'
import {
  BLACK_HOLE_ATTACK_MS,
  BLACK_HOLE_REACH_SCALE,
  BLACK_HOLE_RELEASE_MS,
  BLACK_HOLE_RING_SCALE,
  LENS_ATTACK_MS,
  LENS_RELEASE_MS,
  MASS_LIFETIME_MS,
  MAX_MASSES,
  createGravityField,
  lensRadius,
} from '@/lib/gravity-field'
import type { Displacement, Point } from '@/lib/gravity-field'

const VIEWPORT = { width: 1500, height: 900 }
const RADIUS = lensRadius(VIEWPORT) // 120 px
const CENTER: Point = { x: 750, y: 450 }
const SETTLED = LENS_ATTACK_MS // the lens is at full strength from here on

function offset(from: Point, dx: number, dy = 0): Point {
  return { x: from.x + dx, y: from.y + dy }
}

function magnitude({ dx, dy }: Displacement): number {
  return Math.hypot(dx, dy)
}

function fieldWithLensAt(point: Point) {
  const field = createGravityField(VIEWPORT)
  field.movePointer(point, 0)
  return field
}

function fieldWithMassAt(point: Point) {
  const field = createGravityField(VIEWPORT)
  field.dropMass(point, 0)
  return field
}

describe('pointer lens', () => {
  it('pushes a star inside the lens radius outward, away from the pointer', () => {
    const field = fieldWithLensAt(CENTER)

    const { dx } = field.displacementAt(offset(CENTER, RADIUS / 2), SETTLED)

    expect(dx).toBeGreaterThan(0)
  })

  it('pushes a star right at the lens radius by a visible amount', () => {
    const field = fieldWithLensAt(CENTER)

    const shift = magnitude(field.displacementAt(offset(CENTER, RADIUS), SETTLED))

    expect(shift).toBeGreaterThan(5)
  })

  it('leaves stars beyond twice the lens radius untouched', () => {
    const field = fieldWithLensAt(CENTER)

    const shift = magnitude(field.displacementAt(offset(CENTER, 2 * RADIUS + 1), SETTLED))

    expect(shift).toBe(0)
  })

  it('eases in rather than appearing at full strength', () => {
    const field = fieldWithLensAt(CENTER)
    const star = offset(CENTER, RADIUS / 2)

    const early = magnitude(field.displacementAt(star, LENS_ATTACK_MS / 4))
    const settled = magnitude(field.displacementAt(star, SETTLED))

    expect(early).toBeLessThan(settled)
  })

  it('relaxes completely within a second after the pointer leaves', () => {
    const field = fieldWithLensAt(CENTER)
    field.releasePointer(SETTLED)

    const shift = magnitude(field.displacementAt(offset(CENTER, RADIUS / 2), SETTLED + LENS_RELEASE_MS))

    expect(LENS_RELEASE_MS).toBeLessThanOrEqual(1000)
    expect(shift).toBe(0)
  })

  it('resumes from its current strength when the pointer returns while it is relaxing', () => {
    const field = fieldWithLensAt(CENTER)
    const star = offset(CENTER, RADIUS / 2)
    const returnAt = SETTLED + LENS_RELEASE_MS / 3
    field.releasePointer(SETTLED)
    const beforeReturn = magnitude(field.displacementAt(star, returnAt))

    field.movePointer(CENTER, returnAt)

    expect(magnitude(field.displacementAt(star, returnAt))).toBeCloseTo(beforeReturn)
  })

  it('follows the pointer as it moves', () => {
    const field = fieldWithLensAt(CENTER)
    const farAway = offset(CENTER, 3 * RADIUS)

    field.movePointer(farAway, SETTLED)

    expect(magnitude(field.displacementAt(offset(CENTER, RADIUS / 2), SETTLED))).toBe(0)
  })
})

describe('masses', () => {
  it('pull a nearby star toward the mass', () => {
    const field = fieldWithMassAt(CENTER)

    const { dx } = field.displacementAt(offset(CENTER, RADIUS / 2), 0)

    expect(dx).toBeLessThan(0)
  })

  it('never pull a star past the mass center', () => {
    const field = fieldWithMassAt(CENTER)
    const closeStar = offset(CENTER, 4)

    const { dx } = field.displacementAt(closeStar, 0)

    expect(Math.abs(dx)).toBeLessThan(4)
  })

  it('are fully faded within six seconds', () => {
    const field = fieldWithMassAt(CENTER)

    expect(field.visibleMasses(MASS_LIFETIME_MS)).toEqual([])
    expect(magnitude(field.displacementAt(offset(CENTER, RADIUS / 2), MASS_LIFETIME_MS))).toBe(0)
  })

  it('grow fainter as they age', () => {
    const field = fieldWithMassAt(CENTER)

    const [young] = field.visibleMasses(1_000)
    const [old] = field.visibleMasses(5_000)

    expect(old.strength).toBeLessThan(young.strength)
  })

  it('evict the oldest when one more than the maximum is dropped', () => {
    const field = createGravityField(VIEWPORT)
    const drops = Array.from({ length: MAX_MASSES + 1 }, (_, i) => offset(CENTER, i * 10))
    drops.forEach((point, i) => field.dropMass(point, i))

    const visible = field.visibleMasses(MAX_MASSES)

    expect(visible).toHaveLength(MAX_MASSES)
    expect(visible.map((m) => m.x)).not.toContain(drops[0].x)
  })

  it('stay capped under rapid clicking', () => {
    const field = createGravityField(VIEWPORT)
    Array.from({ length: 20 }, (_, i) => field.dropMass(offset(CENTER, i), i * 100))

    expect(field.visibleMasses(2_000)).toHaveLength(MAX_MASSES)
  })

  it('are removed when a resize leaves them outside the viewport', () => {
    const field = fieldWithMassAt({ x: 1400, y: 450 })

    field.resize({ width: 800, height: 900 })

    expect(field.visibleMasses(0)).toEqual([])
  })

  it('are never dropped outside the viewport', () => {
    const field = createGravityField(VIEWPORT)

    field.dropMass({ x: -5, y: 100 }, 0)

    expect(field.visibleMasses(0)).toEqual([])
  })
})

describe('black hole', () => {
  const HOLE = { center: CENTER, radius: 40 }
  const RING = HOLE.radius * BLACK_HOLE_RING_SCALE
  const REACH = RING * BLACK_HOLE_REACH_SCALE
  const FORMED = BLACK_HOLE_ATTACK_MS // the hole is at full strength from here on

  function fieldWithBlackHole() {
    const field = createGravityField(VIEWPORT)
    field.setBlackHole(HOLE, 0)
    return field
  }

  it.each([1, RING / 2, RING, 2 * RING, REACH - 1])(
    'shows a star %d px from its center outward and no closer than the ring',
    (distance) => {
      const { dx, dy } = fieldWithBlackHole().displacementAt(offset(CENTER, distance), FORMED)

      expect(dx).toBeGreaterThan(0)
      expect(dy).toBe(0)
      expect(distance + dx).toBeGreaterThanOrEqual(RING)
    },
  )

  it('keeps stars in order: one farther out is always shown farther out', () => {
    const field = fieldWithBlackHole()
    const shown = Array.from({ length: Math.floor(REACH) }, (_, i) => i + 1).map(
      (distance) => distance + field.displacementAt(offset(CENTER, distance), FORMED).dx,
    )

    expect(shown).toEqual([...shown].sort((a, b) => a - b))
  })

  it('leaves stars at or beyond its reach untouched', () => {
    expect(magnitude(fieldWithBlackHole().displacementAt(offset(CENTER, REACH), FORMED))).toBe(0)
  })

  it('eases in from nothing', () => {
    const field = fieldWithBlackHole()
    const star = offset(CENTER, RING)

    expect(magnitude(field.displacementAt(star, 0))).toBe(0)
    expect(magnitude(field.displacementAt(star, FORMED / 2))).toBeLessThan(
      magnitude(field.displacementAt(star, FORMED)),
    )
  })

  it('keeps its strength and follows along when it moves', () => {
    const field = fieldWithBlackHole()
    const before = field.displacementAt(offset(CENTER, RING), FORMED)

    field.setBlackHole({ ...HOLE, center: offset(CENTER, 0, -300) }, FORMED)

    expect(field.displacementAt(offset(CENTER, RING, -300), FORMED)).toEqual(before)
  })

  it('relaxes where it last was once removed', () => {
    const field = fieldWithBlackHole()
    const star = offset(CENTER, RING)
    const bent = magnitude(field.displacementAt(star, FORMED))

    field.setBlackHole(null, FORMED)

    const relaxing = magnitude(field.displacementAt(star, FORMED + BLACK_HOLE_RELEASE_MS / 2))
    expect(relaxing).toBeGreaterThan(0)
    expect(relaxing).toBeLessThan(bent)
    expect(magnitude(field.displacementAt(star, FORMED + BLACK_HOLE_RELEASE_MS))).toBe(0)
  })

  it('finishes relaxing on time when removed twice', () => {
    const field = fieldWithBlackHole()
    field.setBlackHole(null, FORMED)

    field.setBlackHole(null, FORMED + BLACK_HOLE_RELEASE_MS)

    expect(magnitude(field.displacementAt(offset(CENTER, RING), FORMED + BLACK_HOLE_RELEASE_MS))).toBe(0)
  })

  it('resumes from its current strength when it returns while relaxing', () => {
    const field = fieldWithBlackHole()
    const star = offset(CENTER, RING)
    const returnAt = FORMED + BLACK_HOLE_RELEASE_MS / 3
    field.setBlackHole(null, FORMED)
    const beforeReturn = magnitude(field.displacementAt(star, returnAt))

    field.setBlackHole(HOLE, returnAt)

    expect(magnitude(field.displacementAt(star, returnAt))).toBeCloseTo(beforeReturn)
  })

  it.each([
    ['clear', (field: ReturnType<typeof createGravityField>) => field.clear()],
    ['resize', (field: ReturnType<typeof createGravityField>) => field.resize({ width: 400, height: 300 })],
  ])('survives %s', (_, act) => {
    const field = fieldWithBlackHole()

    act(field)

    expect(magnitude(field.displacementAt(offset(CENTER, RING), FORMED))).toBeGreaterThan(0)
  })

  it('is not a mass, so it never takes a place from the dropped ones', () => {
    expect(fieldWithBlackHole().visibleMasses(FORMED)).toEqual([])
  })
})

describe('clear', () => {
  it('removes the lens and every mass', () => {
    const field = fieldWithMassAt(CENTER)
    field.movePointer(CENTER, 0)

    field.clear()

    expect(magnitude(field.displacementAt(offset(CENTER, RADIUS / 2), SETTLED))).toBe(0)
    expect(field.visibleMasses(SETTLED)).toEqual([])
  })
})

describe('lensRadius', () => {
  it.each([
    { width: 375, expected: 80 },
    { width: 1500, expected: 120 },
    { width: 3840, expected: 180 },
  ])('is $expected px for a $width px wide viewport', ({ width, expected }) => {
    expect(lensRadius({ width, height: 800 })).toBe(expected)
  })
})
