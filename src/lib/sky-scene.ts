/**
 * Pure, seeded generation of the night-sky backdrop: layered stars and
 * emission nebulae for a viewport. No colors live here — the scene describes
 * physical properties (temperature, emission line) and a palette resolves them.
 */
import { createRandom } from '@/lib/random'
import type { Random } from '@/lib/random'

export type Kelvin = number & { readonly __brand: 'Kelvin' }

const MIN_KELVIN = 2_000
const MAX_KELVIN = 40_000

/** Validating constructor: throws RangeError outside 2,000–40,000 K. */
export function kelvin(value: number): Kelvin {
  if (!Number.isFinite(value) || value < MIN_KELVIN || value > MAX_KELVIN) {
    throw new RangeError(
      `Star temperature must be between ${MIN_KELVIN} and ${MAX_KELVIN} K; got ${value}.`,
    )
  }
  return value as Kelvin
}

export type EmissionLine = 'h-alpha' | 'h-beta' | 'oiii' | 'sii'

/** 0 = farthest … 2 = nearest. */
export type DepthLayer = 0 | 1 | 2

export interface Viewport {
  readonly width: number
  readonly height: number
}

export interface StarSpec {
  /** CSS px within the viewport, at scroll 0. */
  readonly x: number
  readonly y: number
  readonly layer: DepthLayer
  /** CSS px. */
  readonly radius: number
  readonly temperature: Kelvin
  /** 0–1 base brightness before twinkle. */
  readonly brightness: number
  /** Radians. */
  readonly twinklePhase: number
  /** Radians per second. */
  readonly twinkleSpeed: number
}

export interface NebulaSpec {
  readonly x: number
  readonly y: number
  readonly radius: number
  readonly layer: DepthLayer
  readonly line: EmissionLine
  /** 0–1, scaled by the palette's maximum nebula opacity when drawn. */
  readonly intensity: number
}

export interface SkyScene {
  readonly viewport: Viewport
  readonly stars: readonly StarSpec[]
  /** At least one, centered within the viewport, for any non-empty viewport. */
  readonly nebulae: readonly NebulaSpec[]
}

/** Parallax factor per layer: offset = scroll × factor. Nearest ≥ 2 × farthest. */
export const LAYER_PARALLAX: Readonly<Record<DepthLayer, number>> = {
  0: 0.04,
  1: 0.1,
  2: 0.22,
}

/** Star density; star count = viewport area in megapixels × this constant. */
export const STARS_PER_MEGAPIXEL = 200

/** Base brightness range of generated stars, before twinkle. */
export const STAR_BRIGHTNESS_RANGE: readonly [min: number, max: number] = [0.35, 1]

const NEBULA_COUNT = 3
const EMISSION_LINES: readonly EmissionLine[] = ['h-alpha', 'oiii', 'h-beta', 'sii']

interface Band {
  readonly weight: number
  readonly min: number
  readonly max: number
}

// Cool orange-red (M/K), Sun-like yellow-white (G/F), hot blue-white (A/B).
const TEMPERATURE_BANDS: readonly Band[] = [
  { weight: 0.35, min: 2_800, max: 4_500 },
  { weight: 0.35, min: 5_000, max: 7_000 },
  { weight: 0.3, min: 8_000, max: 30_000 },
]

// Farther layers hold more, smaller, dimmer stars.
interface LayerProfile {
  readonly weight: number
  readonly layer: DepthLayer
  readonly radius: readonly [min: number, max: number]
}

const LAYER_PROFILES: readonly LayerProfile[] = [
  { weight: 0.5, layer: 0, radius: [0.4, 0.9] },
  { weight: 0.32, layer: 1, radius: [0.7, 1.3] },
  { weight: 0.18, layer: 2, radius: [1.0, 1.9] },
]

function between(random: Random, min: number, max: number): number {
  return min + random() * (max - min)
}

/** Picks one option with probability proportional to its weight (weights sum to 1). */
function pickWeighted<T extends { readonly weight: number }>(random: Random, options: readonly T[]): T {
  const roll = random()
  let cumulative = 0
  for (const option of options) {
    cumulative += option.weight
    if (roll < cumulative) return option
  }
  return options[options.length - 1]
}

function pickTemperature(random: Random): Kelvin {
  const band = pickWeighted(random, TEMPERATURE_BANDS)
  return kelvin(between(random, band.min, band.max))
}

function generateStar(random: Random, viewport: Viewport): StarSpec {
  const { layer, radius } = pickWeighted(random, LAYER_PROFILES)
  return {
    x: random() * viewport.width,
    y: random() * viewport.height,
    layer,
    radius: between(random, radius[0], radius[1]),
    temperature: pickTemperature(random),
    brightness: between(random, STAR_BRIGHTNESS_RANGE[0], STAR_BRIGHTNESS_RANGE[1]),
    twinklePhase: random() * Math.PI * 2,
    twinkleSpeed: between(random, 0.5, 2.5),
  }
}

function generateNebula(random: Random, viewport: Viewport, index: number): NebulaSpec {
  // Sized from the shorter side so a nebula never overlaps its own vertically
  // wrapped copy (radius < height / 2), which keeps the contrast bound exact.
  const span = Math.min(viewport.width, viewport.height)
  return {
    x: between(random, 0.1, 0.9) * viewport.width,
    y: between(random, 0.1, 0.9) * viewport.height,
    radius: between(random, 0.25, 0.45) * span,
    layer: 0,
    line: EMISSION_LINES[index % EMISSION_LINES.length],
    intensity: between(random, 0.6, 1),
  }
}

function starCountFor(viewport: Viewport): number {
  const megapixels = (viewport.width * viewport.height) / 1_000_000
  return Math.round(megapixels * STARS_PER_MEGAPIXEL)
}

/** Pure and deterministic: the same viewport and seed always produce the same scene. */
export function generateSkyScene(viewport: Viewport, seed: number): SkyScene {
  if (viewport.width <= 0 || viewport.height <= 0) {
    return { viewport, stars: [], nebulae: [] }
  }
  const random = createRandom(seed)
  const stars = Array.from({ length: starCountFor(viewport) }, () =>
    generateStar(random, viewport),
  )
  const nebulae = Array.from({ length: NEBULA_COUNT }, (_, i) =>
    generateNebula(random, viewport, i),
  )
  return { viewport, stars, nebulae }
}

/**
 * Vertical offset of a depth layer at a scroll position, wrapped to
 * [0, viewportHeight) so layers tile endlessly. 0 at scroll 0.
 */
export function layerOffset(layer: DepthLayer, scrollY: number, viewportHeight: number): number {
  if (viewportHeight <= 0) return 0
  const raw = (scrollY * LAYER_PARALLAX[layer]) % viewportHeight
  return raw < 0 ? raw + viewportHeight : raw
}
