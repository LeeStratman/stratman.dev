/**
 * Colors for the night-sky backdrop: star colors from surface temperature and
 * nebula colors from emission lines, optionally tinted toward a topic's hue.
 */
import type { EmissionLine, Kelvin } from '@/lib/sky-scene'

/** sRGB channels, 0–255. */
export type Rgb = readonly [r: number, g: number, b: number]

export interface NebulaTint {
  readonly primary: Rgb
  readonly secondary: Rgb
}

/**
 * Upper bound on nebula opacity. Chosen so body text keeps ≥ 4.5:1 contrast
 * even where every nebula in a scene overlaps at full intensity.
 */
export const NEBULA_MAX_ALPHA = 0.15

// Approximate photographic renderings of each line (wavelength in nm).
const EMISSION_COLORS: Readonly<Record<EmissionLine, Rgb>> = {
  'h-alpha': [255, 70, 110], // 656 nm — the red-pink of hydrogen regions
  'h-beta': [90, 160, 255], // 486 nm — blue-cyan
  oiii: [40, 220, 200], // 501 nm — oxygen teal
  sii: [200, 45, 60], // 672 nm — deep red
}

// Red lines lean toward the tint's secondary color; blue-green lines toward its primary.
const LINE_TINT_TARGET: Readonly<Record<EmissionLine, keyof NebulaTint>> = {
  'h-alpha': 'secondary',
  sii: 'secondary',
  'h-beta': 'primary',
  oiii: 'primary',
}

/** How far a nebula moves from its natural color toward the topic tint (0–1). */
const TINT_STRENGTH = 0.75

function clampChannel(value: number): number {
  return Math.round(Math.min(255, Math.max(0, value)))
}

function mixRgb(from: Rgb, to: Rgb, amount: number): Rgb {
  return [
    clampChannel(from[0] + (to[0] - from[0]) * amount),
    clampChannel(from[1] + (to[1] - from[1]) * amount),
    clampChannel(from[2] + (to[2] - from[2]) * amount),
  ]
}

// Tanner Helland's fit of blackbody color to sRGB, valid for 1,000–40,000 K.
function blackbodyRed(t: number): number {
  return t <= 66 ? 255 : 329.698727446 * Math.pow(t - 60, -0.1332047592)
}

function blackbodyGreen(t: number): number {
  return t <= 66
    ? 99.4708025861 * Math.log(t) - 161.1195681661
    : 288.1221695283 * Math.pow(t - 60, -0.0755148492)
}

function blackbodyBlue(t: number): number {
  if (t >= 66) return 255
  if (t <= 19) return 0
  return 138.5177312231 * Math.log(t - 10) - 305.0447927307
}

/** Physically based color of a star at this surface temperature. */
export function starColor(temperature: Kelvin): Rgb {
  const t = temperature / 100
  return [
    clampChannel(blackbodyRed(t)),
    clampChannel(blackbodyGreen(t)),
    clampChannel(blackbodyBlue(t)),
  ]
}

/** Emission-line color, blended toward the topic tint when one is active. */
export function nebulaColor(line: EmissionLine, tint: NebulaTint | null): Rgb {
  const natural = EMISSION_COLORS[line]
  if (!tint) return natural
  return mixRgb(natural, tint[LINE_TINT_TARGET[line]], TINT_STRENGTH)
}
