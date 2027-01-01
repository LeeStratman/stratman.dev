import { describe, expect, it } from 'vitest'
import { NEBULA_MAX_ALPHA, nebulaColor, starColor } from '@/lib/sky-palette'
import { generateSkyScene, kelvin } from '@/lib/sky-scene'
import { topicColors } from '@/lib/topic-colors'
import {
  contrastRatio,
  cssBlock,
  luminance,
  oklchToLinearRgb,
  oklchToken,
  toGamma,
  toLinear,
} from '@/test/color-contrast'
import type { NebulaTint, Rgb } from '@/lib/sky-palette'
import type { EmissionLine } from '@/lib/sky-scene'
import type { Oklch } from '@/test/color-contrast'

const HOT_STAR = kelvin(20_000)
const SUN = kelvin(5_800)
const COOL_STAR = kelvin(3_000)
const MIN_TEXT_CONTRAST = 4.5
const EMISSION_LINES: readonly EmissionLine[] = ['h-alpha', 'h-beta', 'oiii', 'sii']

// The real stylesheet is the source of truth for the contrast contract.
const NIGHT_BASE = oklchToken(cssBlock(':root'), 'sky-night-base')
const DARK_TEXT_TOKENS = ['foreground', 'muted-foreground'] as const

// Worst case: every nebula a scene can produce overlapping at full intensity.
const MAX_OVERLAPPING_NEBULAE = generateSkyScene({ width: 1920, height: 1080 }, 1).nebulae.length

/** Canvas source-over compositing happens on gamma-encoded sRGB values. */
function stackNebulae(base: Oklch, nebula: Rgb, layers: number): number[] {
  const gammaBase = oklchToLinearRgb(base).map(toGamma)
  const coverage = 1 - (1 - NEBULA_MAX_ALPHA) ** layers
  return gammaBase.map((channel, i) => toLinear(channel + (nebula[i] / 255 - channel) * coverage))
}

const TINTS: readonly [string, NebulaTint | null][] = [
  ['no topic', null],
  ...Object.entries(topicColors).map(([slug, t]): [string, NebulaTint] => [slug, t.nebulaTint]),
]
const CONTRAST_CASES = DARK_TEXT_TOKENS.flatMap((text) =>
  TINTS.flatMap(([topic, tint]) => EMISSION_LINES.map((line) => ({ text, topic, tint, line }))),
)

describe('starColor', () => {
  it('renders hot stars bluer than red', () => {
    const [red, , blue] = starColor(HOT_STAR)

    expect(blue).toBeGreaterThan(red)
  })

  it('renders cool stars redder than blue', () => {
    const [red, , blue] = starColor(COOL_STAR)

    expect(red).toBeGreaterThan(blue)
  })

  it('renders Sun-like stars near white', () => {
    const channels = starColor(SUN)

    expect(Math.min(...channels)).toBeGreaterThan(200)
  })
})

describe('nebulaColor', () => {
  it('returns the natural emission color when no topic is active', () => {
    expect(nebulaColor('oiii', null)).toEqual([40, 220, 200])
  })

  it('moves a nebula toward the topic tint', () => {
    const tint = topicColors.algorithms.nebulaTint
    const distance = (a: Rgb, b: Rgb) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2])

    const tinted = nebulaColor('oiii', tint)

    expect(distance(tinted, tint.primary)).toBeLessThan(distance(nebulaColor('oiii', null), tint.primary))
  })
})

describe('dark sky contrast', () => {
  it.each(CONTRAST_CASES)(
    'keeps --$text at ≥ 4.5:1 over stacked $line nebulae ($topic)',
    ({ text, tint, line }) => {
      const background = stackNebulae(NIGHT_BASE, nebulaColor(line, tint), MAX_OVERLAPPING_NEBULAE)
      const foreground = oklchToLinearRgb(oklchToken(cssBlock(':root'), text))

      const ratio = contrastRatio(luminance(foreground), luminance(background))

      expect(ratio).toBeGreaterThanOrEqual(MIN_TEXT_CONTRAST)
    },
  )
})
