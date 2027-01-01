/**
 * Test support: read color tokens from `src/styles.css` and compute WCAG
 * contrast, so color contracts are checked against the real stylesheet.
 */
import { readFileSync } from 'node:fs'

export type Oklch = readonly [l: number, c: number, h: number]
export type LinearRgb = readonly [r: number, g: number, b: number]

export const STYLES = readFileSync(new URL('../styles.css', import.meta.url), 'utf8')

/** The body of the first `<selector> { … }` block in styles.css. */
export function cssBlock(selector: string): string {
  const start = STYLES.indexOf(`${selector} {`)
  if (start === -1) throw new Error(`${selector} block not found in styles.css`)
  return STYLES.slice(start, STYLES.indexOf('}', start))
}

/**
 * Reads `--<name>: oklch(L C H)` from a block. A hue written as
 * `var(--x)` or `var(--x, 55)` resolves to `hueOverride` when given, else its fallback.
 */
export function oklchToken(block: string, name: string, hueOverride?: number): Oklch {
  // Matches "--name: oklch(L C H)" where H is a number, "var(--x)", or "var(--x, N)".
  const match = block.match(
    new RegExp(`--${name}:\\s*oklch\\(([\\d.]+) ([\\d.]+) (?:([\\d.]+)|var\\(--[\\w-]+(?:,\\s*([\\d.]+))?\\))\\)`),
  )
  if (!match) throw new Error(`--${name} is not an oklch(L C H) token in this block`)
  const hue = hueOverride ?? Number(match[3] || match[4])
  return [Number(match[1]), Number(match[2]), hue]
}

export function oklchToLinearRgb([l, c, h]: Oklch): LinearRgb {
  const a = c * Math.cos((h * Math.PI) / 180)
  const b = c * Math.sin((h * Math.PI) / 180)
  const lms = [
    (l + 0.3963377774 * a + 0.2158037573 * b) ** 3,
    (l - 0.1055613458 * a - 0.0638541728 * b) ** 3,
    (l - 0.0894841775 * a - 1.291485548 * b) ** 3,
  ]
  const clamp = (v: number) => Math.min(1, Math.max(0, v))
  return [
    clamp(4.0767416621 * lms[0] - 3.3077115913 * lms[1] + 0.2309699292 * lms[2]),
    clamp(-1.2684380046 * lms[0] + 2.6097574011 * lms[1] - 0.3413193965 * lms[2]),
    clamp(-0.0041960863 * lms[0] - 0.7034186147 * lms[1] + 1.707614701 * lms[2]),
  ]
}

export const toLinear = (v: number) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)
export const toGamma = (v: number) => (v <= 0.0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - 0.055)

export function luminance(linear: readonly number[]): number {
  return 0.2126 * linear[0] + 0.7152 * linear[1] + 0.0722 * linear[2]
}

export function contrastRatio(foreground: number, background: number): number {
  return (Math.max(foreground, background) + 0.05) / (Math.min(foreground, background) + 0.05)
}

/** Contrast between two oklch colors. */
export function oklchContrast(foreground: Oklch, background: Oklch): number {
  return contrastRatio(luminance(oklchToLinearRgb(foreground)), luminance(oklchToLinearRgb(background)))
}
