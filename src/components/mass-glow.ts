/**
 * Draws each gravity mass as a faint glowing core with an Einstein-ring hint,
 * fading with the mass.
 */
import { EVENT_GLOW_MAX_ALPHA } from "@/components/cosmic-event-drawing"
import type { VisibleMass } from "@/lib/gravity-field"

export interface MassGlowStyle {
  /** "r, g, b" */
  readonly rgb: string
  /** Opacity of the 2.5 px core at full strength; the halo and ring stay at EVENT_GLOW_MAX_ALPHA or below. */
  readonly peakAlpha: number
}

/** Pale white-blue, like starlight around a dark mass. */
export const NIGHT_MASS_GLOW: MassGlowStyle = { rgb: "210, 225, 255", peakAlpha: 0.55 }

const CORE_RADIUS = 2.5
const HALO_RADIUS = 18
const RING_RADIUS = 28
const RING_WIDTH = 1.2
const RING_ALPHA_SCALE = 0.6

function drawHalo(ctx: CanvasRenderingContext2D, mass: VisibleMass, rgb: string, alpha: number) {
  const halo = ctx.createRadialGradient(mass.x, mass.y, 0, mass.x, mass.y, HALO_RADIUS)
  halo.addColorStop(0, `rgba(${rgb}, ${alpha})`)
  halo.addColorStop(1, `rgba(${rgb}, 0)`)
  ctx.fillStyle = halo
  ctx.beginPath()
  ctx.arc(mass.x, mass.y, HALO_RADIUS, 0, Math.PI * 2)
  ctx.fill()
}

function drawRing(ctx: CanvasRenderingContext2D, mass: VisibleMass, rgb: string, alpha: number) {
  ctx.strokeStyle = `rgba(${rgb}, ${alpha * RING_ALPHA_SCALE})`
  ctx.lineWidth = RING_WIDTH
  ctx.beginPath()
  ctx.arc(mass.x, mass.y, RING_RADIUS, 0, Math.PI * 2)
  ctx.stroke()
}

/**
 * Masses can sit behind text (they stay put while the page scrolls), so the
 * area-sized halo and ring use the same contrast cap as cosmic event glows;
 * only the pixel-sized core is brighter, like a star.
 */
export function drawMassGlows(
  ctx: CanvasRenderingContext2D,
  masses: readonly VisibleMass[],
  style: MassGlowStyle,
): void {
  for (const mass of masses) {
    const glowAlpha = Math.min(style.peakAlpha, EVENT_GLOW_MAX_ALPHA) * mass.strength
    drawHalo(ctx, mass, style.rgb, glowAlpha)
    drawRing(ctx, mass, style.rgb, glowAlpha)
    ctx.fillStyle = `rgba(${style.rgb}, ${style.peakAlpha * mass.strength})`
    ctx.beginPath()
    ctx.arc(mass.x, mass.y, CORE_RADIUS, 0, Math.PI * 2)
    ctx.fill()
  }
}
