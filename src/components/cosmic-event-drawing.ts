/**
 * Draws rare night-sky events. Every glow, streak, and tail stays at or below
 * EVENT_GLOW_MAX_ALPHA so body text over it keeps ≥ 4.5:1 contrast.
 */
import type { CometEvent, MeteorEvent, PulsarEvent, UnitPoint } from "@/lib/cosmic-events"
import type { Point } from "@/lib/gravity-field"
import type { Viewport } from "@/lib/sky-scene"

/** Max alpha of any event glow, streak, or tail (contrast-tested against styles.css). */
export const EVENT_GLOW_MAX_ALPHA = 0.15

/** Brightest color any event draws, used by the contrast test. */
export const EVENT_RGB = {
  meteor: "255, 250, 235",
  comet: "200, 230, 255",
  flare: "235, 240, 255",
} as const

const METEOR_TRAIL_FRACTION = 0.35 // of the meteor's path
const METEOR_WIDTH = 1.4
const COMET_HEAD_RADIUS = 2.2
const COMET_TAIL_PX = 120
const COMET_TAIL_WIDTH = 2.5
const COMET_EDGE_FADE = 0.1 // fraction of the crossing spent fading in and out
const FLARE_RADIUS = 26
const PULSAR_ON = 1.6
const PULSAR_OFF = 0.15
const SUPERNOVA_RISE = 0.15 // fraction of the event spent brightening

interface Pixel {
  readonly x: number
  readonly y: number
}

function toPixel({ x, y }: UnitPoint, viewport: Viewport): Pixel {
  return { x: x * viewport.width, y: y * viewport.height }
}

function lerp(from: Pixel, to: Pixel, t: number): Pixel {
  return { x: from.x + (to.x - from.x) * t, y: from.y + (to.y - from.y) * t }
}

function strokeFadingLine(
  ctx: CanvasRenderingContext2D,
  { from, to, rgb, alpha, width }: { from: Pixel; to: Pixel; rgb: string; alpha: number; width: number },
) {
  const gradient = ctx.createLinearGradient(from.x, from.y, to.x, to.y)
  gradient.addColorStop(0, `rgba(${rgb}, 0)`)
  gradient.addColorStop(1, `rgba(${rgb}, ${alpha})`)
  ctx.strokeStyle = gradient
  ctx.lineWidth = width
  ctx.lineCap = "round"
  ctx.beginPath()
  ctx.moveTo(from.x, from.y)
  ctx.lineTo(to.x, to.y)
  ctx.stroke()
}

/** The visible part of a meteor's path at `progress`: from the end of its trail to its head. */
function meteorTrail(event: MeteorEvent, progress: number, viewport: Viewport): { tail: Pixel; head: Pixel } {
  const from = toPixel(event.from, viewport)
  const to = toPixel(event.to, viewport)
  return { tail: lerp(from, to, Math.max(0, progress - METEOR_TRAIL_FRACTION)), head: lerp(from, to, progress) }
}

function distanceToSegment(point: Point, from: Pixel, to: Pixel): number {
  const dx = to.x - from.x
  const dy = to.y - from.y
  const lengthSquared = dx * dx + dy * dy
  const along = lengthSquared === 0 ? 0 : ((point.x - from.x) * dx + (point.y - from.y) * dy) / lengthSquared
  const nearest = lerp(from, to, Math.min(1, Math.max(0, along)))
  return Math.hypot(point.x - nearest.x, point.y - nearest.y)
}

/**
 * Pure: shortest distance (px) from a point to the path a meteor has covered
 * by `progress` (capped at its end), so a click where it just passed — even
 * after the faded tail has left that spot — still reaches it.
 */
export function distanceToMeteor(point: Point, event: MeteorEvent, progress: number, viewport: Viewport): number {
  const from = toPixel(event.from, viewport)
  const head = lerp(from, toPixel(event.to, viewport), Math.min(1, Math.max(0, progress)))
  return distanceToSegment(point, from, head)
}

/** A short streak with a fading trail; it brightens and dims over its flight. */
export function drawMeteor(ctx: CanvasRenderingContext2D, event: MeteorEvent, progress: number, viewport: Viewport): void {
  const { tail, head } = meteorTrail(event, progress, viewport)
  const alpha = EVENT_GLOW_MAX_ALPHA * Math.sin(Math.PI * progress)
  strokeFadingLine(ctx, { from: tail, to: head, rgb: EVENT_RGB.meteor, alpha, width: METEOR_WIDTH })
}

/** A small head with a tail trailing behind it, fading in and out at the ends of its crossing. */
export function drawComet(ctx: CanvasRenderingContext2D, event: CometEvent, progress: number, viewport: Viewport): void {
  const from = toPixel(event.from, viewport)
  const to = toPixel(event.to, viewport)
  const head = lerp(from, to, progress)
  const length = Math.hypot(to.x - from.x, to.y - from.y) || 1
  const tailEnd = {
    x: head.x - ((to.x - from.x) / length) * COMET_TAIL_PX,
    y: head.y - ((to.y - from.y) / length) * COMET_TAIL_PX,
  }
  const edgeFade = Math.min(1, progress / COMET_EDGE_FADE, (1 - progress) / COMET_EDGE_FADE)
  const alpha = EVENT_GLOW_MAX_ALPHA * Math.max(0, edgeFade)
  strokeFadingLine(ctx, { from: tailEnd, to: head, rgb: EVENT_RGB.comet, alpha, width: COMET_TAIL_WIDTH })
  ctx.fillStyle = `rgba(${EVENT_RGB.comet}, ${alpha})`
  ctx.beginPath()
  ctx.arc(head.x, head.y, COMET_HEAD_RADIUS, 0, Math.PI * 2)
  ctx.fill()
}

/** Supernova halo around a star at (x, y); grows and brightens with `intensity` (0–1). */
export function drawFlare(ctx: CanvasRenderingContext2D, x: number, y: number, intensity: number): void {
  if (intensity <= 0) return
  const radius = FLARE_RADIUS * (0.5 + 0.5 * intensity)
  const halo = ctx.createRadialGradient(x, y, 0, x, y, radius)
  halo.addColorStop(0, `rgba(${EVENT_RGB.flare}, ${EVENT_GLOW_MAX_ALPHA * intensity})`)
  halo.addColorStop(1, `rgba(${EVENT_RGB.flare}, 0)`)
  ctx.fillStyle = halo
  ctx.beginPath()
  ctx.arc(x, y, radius, 0, Math.PI * 2)
  ctx.fill()
}

/** Pure: brightness multiplier for a pulsar's star — a steady on/off rhythm. */
export function pulsarBrightness(event: PulsarEvent, progress: number): number {
  const elapsedMs = progress * event.durationMs
  const phase = (elapsedMs % event.periodMs) / event.periodMs
  return phase < 0.5 ? PULSAR_ON : PULSAR_OFF
}

/** Pure: 0 → 1 → 0, brightening fast and fading slowly. */
export function supernovaIntensity(progress: number): number {
  if (progress <= 0 || progress >= 1) return 0
  if (progress < SUPERNOVA_RISE) return progress / SUPERNOVA_RISE
  return ((1 - progress) / (1 - SUPERNOVA_RISE)) ** 2
}
