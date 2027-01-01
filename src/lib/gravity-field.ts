/**
 * The backdrop's gravity: a lens that follows the pointer and pushes starlight
 * outward, up to a few short-lived masses that pull it inward, and at most one
 * lasting black hole that bends it into a ring. Pure — every query takes the
 * current time, so nothing needs per-frame updates.
 */
import type { Viewport } from '@/lib/sky-scene'

/** Viewport CSS px. */
export interface Point {
  readonly x: number
  readonly y: number
}

export interface Displacement {
  readonly dx: number
  readonly dy: number
}

export interface VisibleMass {
  readonly x: number
  readonly y: number
  /** 1 when dropped → 0 at MASS_LIFETIME_MS. */
  readonly strength: number
}

export interface BlackHole {
  readonly center: Point
  /** Radius of the black disc, CSS px. */
  readonly radius: number
}

/** Read-only view handed to renderers. */
export interface GravityProbe {
  /**
   * The lens and the black hole push outward, masses pull inward. The lens and
   * masses reach 2 × the lens radius and the black hole its own, wider reach;
   * a pull never crosses a mass's center.
   */
  displacementAt: (point: Point, nowMs: number) => Displacement
  visibleMasses: (nowMs: number) => readonly VisibleMass[]
}

export interface GravityField extends GravityProbe {
  /** Moves the lens; it eases in over LENS_ATTACK_MS when it (re)appears. */
  movePointer: (point: Point, atMs: number) => void
  /** Relaxes the lens to nothing over LENS_RELEASE_MS. */
  releasePointer: (atMs: number) => void
  /** Drops a mass; the oldest is evicted beyond MAX_MASSES. */
  dropMass: (point: Point, atMs: number) => void
  /** Sets the lens radius for the viewport and removes masses outside it. */
  resize: (viewport: Viewport) => void
  /**
   * Places or moves the black hole; null removes it. Bending eases in when it
   * appears and out where it last was; moving it doesn't restart the easing.
   * Kept by resize() and clear().
   */
  setBlackHole: (blackHole: BlackHole | null, atMs: number) => void
  /** Removes the lens and every mass. */
  clear: () => void
}

export const MAX_MASSES = 3
export const MASS_LIFETIME_MS = 6_000
export const LENS_ATTACK_MS = 150
export const LENS_RELEASE_MS = 300
/** Slow, so the visitor sees starlight part around the hole. */
export const BLACK_HOLE_ATTACK_MS = 1_500
export const BLACK_HOLE_RELEASE_MS = 300
/** At full strength the hole alone never leaves a star closer than this × its radius. */
export const BLACK_HOLE_RING_SCALE = 2
/** The hole's push reaches 0 at this × the ring radius. */
export const BLACK_HOLE_REACH_SCALE = 5

const LENS_WIDTH_FRACTION = 0.08
const LENS_MIN_RADIUS = 80
const LENS_MAX_RADIUS = 180
/** Strongest outward push, as a fraction of the lens radius. */
const LENS_MAX_SHIFT = 0.35
/** Strongest inward pull, as a fraction of the lens radius. */
const MASS_MAX_PULL = 0.45
/** A pull stops short of the center so stars never flip through it. */
const MAX_PULL_OF_DISTANCE = 0.9

/** Something that eases in from `startedAt` and, once released, out again. */
interface Eased {
  readonly startedAt: number
  readonly releasedAt: number | null
}

interface EaseTiming {
  readonly attackMs: number
  readonly releaseMs: number
}

const LENS_EASE: EaseTiming = { attackMs: LENS_ATTACK_MS, releaseMs: LENS_RELEASE_MS }
const BLACK_HOLE_EASE: EaseTiming = { attackMs: BLACK_HOLE_ATTACK_MS, releaseMs: BLACK_HOLE_RELEASE_MS }

interface Lens extends Eased {
  readonly point: Point
}

interface PlacedBlackHole extends Eased {
  readonly place: BlackHole
}

interface Mass {
  readonly point: Point
  readonly droppedAt: number
}

const NO_DISPLACEMENT: Displacement = { dx: 0, dy: 0 }

function clamp01(value: number): number {
  return Math.min(1, Math.max(0, value))
}

/** Lens radius for a viewport: 8% of its width, clamped to 80–180 CSS px. */
export function lensRadius(viewport: Viewport): number {
  return Math.min(LENS_MAX_RADIUS, Math.max(LENS_MIN_RADIUS, viewport.width * LENS_WIDTH_FRACTION))
}

/** 1 at the source, easing to 0 at twice the radius. */
function falloff(distance: number, radius: number): number {
  const reach = 2 * radius
  if (distance >= reach) return 0
  return ((reach - distance) / reach) ** 2
}

function easedStrength(eased: Eased, { attackMs, releaseMs }: EaseTiming, nowMs: number): number {
  const attack = clamp01((nowMs - eased.startedAt) / attackMs)
  const release = eased.releasedAt === null ? 1 : clamp01(1 - (nowMs - eased.releasedAt) / releaseMs)
  return attack * release
}

/** Easing that starts now from the current strength, so one still relaxing doesn't snap back to zero. */
function resumeEasing(previous: Eased | null, timing: EaseTiming, atMs: number): Eased {
  const strength = previous ? easedStrength(previous, timing, atMs) : 0
  return { startedAt: atMs - strength * timing.attackMs, releasedAt: null }
}

/** 0–1 in, 0–1 out, with no sudden start or stop. */
function smoothstep(t: number): number {
  return t * t * (3 - 2 * t)
}

function massStrength(mass: Mass, nowMs: number): number {
  return clamp01(1 - (nowMs - mass.droppedAt) / MASS_LIFETIME_MS)
}

function isInside(point: Point, viewport: Viewport): boolean {
  return point.x >= 0 && point.x <= viewport.width && point.y >= 0 && point.y <= viewport.height
}

function lensPush(lens: Lens, point: Point, radius: number, nowMs: number): Displacement {
  const dx = point.x - lens.point.x
  const dy = point.y - lens.point.y
  const distance = Math.hypot(dx, dy)
  if (distance === 0) return NO_DISPLACEMENT
  const shift = easedStrength(lens, LENS_EASE, nowMs) * falloff(distance, radius) * radius * LENS_MAX_SHIFT
  return { dx: (dx / distance) * shift, dy: (dy / distance) * shift }
}

function massPull(mass: Mass, point: Point, radius: number, nowMs: number): Displacement {
  const dx = mass.point.x - point.x
  const dy = mass.point.y - point.y
  const distance = Math.hypot(dx, dy)
  if (distance === 0) return NO_DISPLACEMENT
  const pull = Math.min(
    massStrength(mass, nowMs) * falloff(distance, radius) * radius * MASS_MAX_PULL,
    distance * MAX_PULL_OF_DISTANCE,
  )
  return { dx: (dx / distance) * pull, dy: (dy / distance) * pull }
}

/**
 * A point-mass lens shows a star at angle β from it at (β + √(β² + 4E²)) / 2,
 * where E is its Einstein ring: never inside the ring, and barely moved far
 * away. The fade ends that long tail at the hole's reach.
 */
function blackHolePush({ place, ...eased }: PlacedBlackHole, point: Point, nowMs: number): Displacement {
  const dx = point.x - place.center.x
  const dy = point.y - place.center.y
  const distance = Math.hypot(dx, dy)
  const ring = place.radius * BLACK_HOLE_RING_SCALE
  if (distance === 0 || distance >= ring * BLACK_HOLE_REACH_SCALE) return NO_DISPLACEMENT
  const lensed = (distance + Math.hypot(distance, 2 * ring)) / 2
  const fade = 1 - distance / (ring * BLACK_HOLE_REACH_SCALE)
  const shift = smoothstep(easedStrength(eased, BLACK_HOLE_EASE, nowMs)) * fade * (lensed - distance)
  return { dx: (dx / distance) * shift, dy: (dy / distance) * shift }
}

export function createGravityField(viewport: Viewport): GravityField {
  let radius = lensRadius(viewport)
  let bounds = viewport
  let lens: Lens | null = null
  let masses: Mass[] = []
  let blackHole: PlacedBlackHole | null = null

  return {
    displacementAt(point, nowMs) {
      const sources = [
        ...(lens ? [lensPush(lens, point, radius, nowMs)] : []),
        ...masses.map((mass) => massPull(mass, point, radius, nowMs)),
        ...(blackHole ? [blackHolePush(blackHole, point, nowMs)] : []),
      ]
      return sources.reduce((sum, d) => ({ dx: sum.dx + d.dx, dy: sum.dy + d.dy }), NO_DISPLACEMENT)
    },
    visibleMasses(nowMs) {
      return masses
        .map((mass) => ({ ...mass.point, strength: massStrength(mass, nowMs) }))
        .filter((mass) => mass.strength > 0)
    },
    movePointer(point, atMs) {
      if (lens?.releasedAt === null) {
        lens = { ...lens, point }
        return
      }
      lens = { point, ...resumeEasing(lens, LENS_EASE, atMs) }
    },
    releasePointer(atMs) {
      if (lens && lens.releasedAt === null) lens = { ...lens, releasedAt: atMs }
    },
    dropMass(point, atMs) {
      if (!isInside(point, bounds)) return
      const alive = masses.filter((mass) => massStrength(mass, atMs) > 0)
      masses = [...alive, { point, droppedAt: atMs }].slice(-MAX_MASSES)
    },
    resize(nextViewport) {
      bounds = nextViewport
      radius = lensRadius(nextViewport)
      masses = masses.filter((mass) => isInside(mass.point, nextViewport))
    },
    setBlackHole(place, atMs) {
      const isPlaced = blackHole?.releasedAt === null
      if (place === null) {
        if (blackHole && isPlaced) blackHole = { ...blackHole, releasedAt: atMs }
        return
      }
      blackHole = blackHole && isPlaced ? { ...blackHole, place } : { place, ...resumeEasing(blackHole, BLACK_HOLE_EASE, atMs) }
    },
    clear() {
      lens = null
      masses = []
    },
  }
}
