import { describe, expect, it } from "vitest"
import { EVENT_GLOW_MAX_ALPHA, EVENT_RGB } from "@/components/cosmic-event-drawing"
import { NIGHT_MASS_GLOW } from "@/components/mass-glow"
import { NEBULA_MAX_ALPHA, nebulaColor } from "@/lib/sky-palette"
import { generateSkyScene } from "@/lib/sky-scene"
import { topicColors } from "@/lib/topic-colors"
import {
  contrastRatio,
  cssBlock,
  luminance,
  oklchToLinearRgb,
  oklchToken,
  toGamma,
  toLinear,
} from "@/test/color-contrast"
import type { NebulaTint, Rgb } from "@/lib/sky-palette"
import type { EmissionLine } from "@/lib/sky-scene"

const MIN_TEXT_CONTRAST = 4.5
const NIGHT_BASE = oklchToken(cssBlock(":root"), "sky-night-base")
// Main text is guaranteed even with an event glow over the triple-nebula peak. Muted text is
// guaranteed over nebulae (sky-palette.test.ts) but may briefly dip while an event crosses that
// rare peak — an accepted trade-off that keeps events visible (decided 2026-11-14).
const DARK_FOREGROUND = oklchToken(cssBlock(":root"), "foreground")
const MAX_OVERLAPPING_NEBULAE = generateSkyScene({ width: 1920, height: 1080 }, 1).nebulae.length
const LINES: readonly EmissionLine[] = ["h-alpha", "h-beta", "oiii", "sii"]
const TINTS: readonly (NebulaTint | null)[] = [null, ...Object.values(topicColors).map((t) => t.nebulaTint)]

function parseRgb(rgb: string): Rgb {
  const [r, g, b] = rgb.split(",").map(Number)
  return [r, g, b]
}

/** Canvas source-over compositing on gamma-encoded channels (0–1). */
function over(base: readonly number[], color: Rgb, alpha: number): number[] {
  return base.map((channel, i) => channel + (color[i] / 255 - channel) * alpha)
}

/** Night base, optionally under every nebula stacked at full intensity, then the event glow at its cap. */
function backgroundUnderEvent(eventRgb: string, nebula: Rgb | null): number {
  const base = oklchToLinearRgb(NIGHT_BASE).map(toGamma)
  const nebulaCoverage = 1 - (1 - NEBULA_MAX_ALPHA) ** MAX_OVERLAPPING_NEBULAE
  const sky = nebula ? over(base, nebula, nebulaCoverage) : base
  return luminance(over(sky, parseRgb(eventRgb), EVENT_GLOW_MAX_ALPHA).map(toLinear))
}

const NEBULAE: (Rgb | null)[] = [null, ...TINTS.flatMap((tint) => LINES.map((line) => nebulaColor(line, tint)))]
const NIGHT_GLOWS = { ...EVENT_RGB, "night mass": NIGHT_MASS_GLOW.rgb }
const CASES = Object.entries(NIGHT_GLOWS).flatMap(([event, rgb]) =>
  NEBULAE.map((nebula, i) => ({ event, rgb, nebula, sky: nebula ? `nebula #${i}` : "bare sky" })),
)

describe("event glow contrast", () => {
  it.each(CASES)("keeps body text ≥ 4.5:1 over a capped $event glow on $sky", ({ rgb, nebula }) => {
    const text = luminance(oklchToLinearRgb(DARK_FOREGROUND))

    const ratio = contrastRatio(text, backgroundUnderEvent(rgb, nebula))

    expect(ratio).toBeGreaterThanOrEqual(MIN_TEXT_CONTRAST)
  })
})
