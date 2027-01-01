/**
 * Draws the night sky onto a 2D canvas. Holds the generated scene, per-star
 * colors, and a cached nebula layer; the React component drives it.
 */
import { NEBULA_MAX_ALPHA, nebulaColor, starColor } from "@/lib/sky-palette"
import { STAR_BRIGHTNESS_RANGE, generateSkyScene, layerOffset } from "@/lib/sky-scene"
import type { NebulaTint, Rgb } from "@/lib/sky-palette"
import type { SkyScene, StarSpec, Viewport } from "@/lib/sky-scene"
import type { SkyCanvasRenderer } from "@/hooks/use-sky-canvas"
import type { GravityProbe } from "@/lib/gravity-field"
import { NIGHT_MASS_GLOW, drawMassGlows } from "@/components/mass-glow"
import {
  EVENT_GLOW_MAX_ALPHA,
  drawComet,
  drawFlare,
  drawMeteor,
  pulsarBrightness,
  supernovaIntensity,
} from "@/components/cosmic-event-drawing"
import { createCosmicEventTimeline } from "@/lib/cosmic-events"
import { createRandom } from "@/lib/random"
import type { ActiveEvent, CosmicEvent, UnitPoint } from "@/lib/cosmic-events"

/** The hidden constellation to draw: its stars and how many are connected by lines. */
export interface ConstellationDrawing {
  readonly stars: readonly UnitPoint[]
  readonly connected: number
}

export interface NightSkyRenderer extends SkyCanvasRenderer {
  /** Rebuilds only the nebula layer for a new topic tint. */
  setTint: (tint: NebulaTint | null) => void
  /** Shows (or with null, hides) the hidden constellation. */
  setConstellation: (constellation: ConstellationDrawing | null) => void
  /** See `CosmicEventTimeline.setSupernovaOverdueMs`. */
  setSupernovaOverdueMs: (ms: number | null) => void
}

const TWINKLE_DEPTH = 0.25

/** Faintest alpha a night star can reach: minimum brightness at the low point of its twinkle. */
export const NIGHT_MIN_STAR_ALPHA = STAR_BRIGHTNESS_RANGE[0] * (1 - TWINKLE_DEPTH)
const GLOW_MIN_RADIUS = 1.2
const GLOW_RADIUS_SCALE = 2.5
const GLOW_ALPHA = 0.2
const NEBULA_MID_STOP_ALPHA = 0.4
const NO_SHIFT = { dx: 0, dy: 0 }
// Each nebula is also painted one viewport above and below so the layer tiles seamlessly.
const WRAP_COPIES = [-1, 0, 1]

function rgbString([r, g, b]: Rgb): string {
  return `${r}, ${g}, ${b}`
}

function wrap(value: number, size: number): number {
  return ((value % size) + size) % size
}

function paintNebulaLayer(scene: SkyScene, tint: NebulaTint | null, pixelRatio: number): HTMLCanvasElement {
  const { width, height } = scene.viewport
  const layer = document.createElement("canvas")
  layer.width = Math.ceil(width * pixelRatio)
  layer.height = Math.ceil(height * pixelRatio)
  const ctx = layer.getContext("2d")
  if (!ctx) return layer
  ctx.scale(pixelRatio, pixelRatio)

  for (const nebula of scene.nebulae) {
    const color = rgbString(nebulaColor(nebula.line, tint))
    const peak = nebula.intensity * NEBULA_MAX_ALPHA
    for (const copy of WRAP_COPIES) {
      const y = nebula.y + copy * height
      const gradient = ctx.createRadialGradient(nebula.x, y, 0, nebula.x, y, nebula.radius)
      gradient.addColorStop(0, `rgba(${color}, ${peak})`)
      gradient.addColorStop(0.5, `rgba(${color}, ${peak * NEBULA_MID_STOP_ALPHA})`)
      gradient.addColorStop(1, `rgba(${color}, 0)`)
      ctx.fillStyle = gradient
      ctx.fillRect(nebula.x - nebula.radius, y - nebula.radius, nebula.radius * 2, nebula.radius * 2)
    }
  }
  return layer
}

function drawNebulae(ctx: CanvasRenderingContext2D, layer: HTMLCanvasElement, viewport: Viewport, scrollY: number) {
  const offset = layerOffset(0, scrollY, viewport.height)
  ctx.drawImage(layer, 0, -offset, viewport.width, viewport.height)
  ctx.drawImage(layer, 0, viewport.height - offset, viewport.width, viewport.height)
}

function drawStar(ctx: CanvasRenderingContext2D, star: StarSpec, color: string, x: number, y: number, alpha: number) {
  ctx.beginPath()
  ctx.arc(x, y, star.radius, 0, Math.PI * 2)
  ctx.fillStyle = `rgba(${color}, ${alpha})`
  ctx.fill()
  if (star.radius <= GLOW_MIN_RADIUS) return
  ctx.beginPath()
  ctx.arc(x, y, star.radius * GLOW_RADIUS_SCALE, 0, Math.PI * 2)
  ctx.fillStyle = `rgba(${color}, ${alpha * GLOW_ALPHA})`
  ctx.fill()
}

function twinkle(star: StarSpec, timeSeconds: number): number {
  return 1 - TWINKLE_DEPTH + TWINKLE_DEPTH * Math.sin(star.twinklePhase + star.twinkleSpeed * timeSeconds)
}

// Mixed into the seed so event timing is uncorrelated with star placement.
const EVENTS_SEED_SALT = 0x5eed_c0de

/** Alpha for star `index`, adjusted when it is the star of a pulsar or supernova in progress. */
function starEventAlpha(active: ActiveEvent | null, index: number, alpha: number): number {
  if (!active) return alpha
  const { event, progress } = active
  if (event.kind === "pulsar" && event.starIndex === index) return Math.min(1, alpha * pulsarBrightness(event, progress))
  if (event.kind === "supernova" && event.starIndex === index) return alpha + (1 - alpha) * supernovaIntensity(progress)
  return alpha
}

function isSupernovaStar(active: ActiveEvent | null, index: number): boolean {
  return active?.event.kind === "supernova" && active.event.starIndex === index
}

function drawStreakEvent(ctx: CanvasRenderingContext2D, active: ActiveEvent | null, viewport: Viewport) {
  if (active?.event.kind === "meteor") drawMeteor(ctx, active.event, active.progress, viewport)
  if (active?.event.kind === "comet") drawComet(ctx, active.event, active.progress, viewport)
}

const CONSTELLATION_RGB = "235, 240, 255"
const CONSTELLATION_STAR_RADIUS = 1.6
const CONSTELLATION_STAR_ALPHA = 0.9
const CONSTELLATION_LINE_WIDTH = 1

/** Constellation stars stay put (unbent, unscrolled) so they are easy to click in order. */
function drawConstellation(ctx: CanvasRenderingContext2D, drawing: ConstellationDrawing, viewport: Viewport) {
  const points = drawing.stars.map((star) => ({ x: star.x * viewport.width, y: star.y * viewport.height }))
  const linked = points.slice(0, drawing.connected)
  if (linked.length > 1) {
    ctx.strokeStyle = `rgba(${CONSTELLATION_RGB}, ${EVENT_GLOW_MAX_ALPHA})`
    ctx.lineWidth = CONSTELLATION_LINE_WIDTH
    ctx.beginPath()
    ctx.moveTo(linked[0].x, linked[0].y)
    linked.slice(1).forEach((point) => ctx.lineTo(point.x, point.y))
    ctx.stroke()
  }
  ctx.fillStyle = `rgba(${CONSTELLATION_RGB}, ${CONSTELLATION_STAR_ALPHA})`
  for (const point of points) {
    ctx.beginPath()
    ctx.arc(point.x, point.y, CONSTELLATION_STAR_RADIUS, 0, Math.PI * 2)
    ctx.fill()
  }
}

/**
 * @param seed fixed per page load so a resize regenerates the same sky for the new size.
 * @param gravity bends star positions and supplies mass glows in animated frames.
 * @param onActiveEventChange called whenever the visible cosmic event appears, changes, or ends.
 */
export function createNightSkyRenderer(
  canvas: HTMLCanvasElement,
  ctx: CanvasRenderingContext2D,
  options: {
    seed: number
    tint: NebulaTint | null
    gravity: GravityProbe
    onActiveEventChange?: (event: CosmicEvent | null) => void
  },
): NightSkyRenderer {
  let tint = options.tint
  let pixelRatio = 1
  let scene = generateSkyScene({ width: 0, height: 0 }, options.seed)
  let starColors: string[] = []
  let nebulaLayer = paintNebulaLayer(scene, tint, pixelRatio)
  const events = createCosmicEventTimeline(createRandom(options.seed ^ EVENTS_SEED_SALT), 0)
  let lastAnimatedSeconds: number | null = null
  let reportedEvent: CosmicEvent | null = null
  let constellation: ConstellationDrawing | null = null

  function reportActiveEvent(active: ActiveEvent | null) {
    const event = active?.event ?? null
    if (event === reportedEvent) return
    reportedEvent = event
    options.onActiveEventChange?.(event)
  }

  /** Advances the viewing clock by the time since the last animated frame (the timeline caps each step). */
  function advanceEvents(timeSeconds: number | null): ActiveEvent | null {
    if (timeSeconds === null) {
      lastAnimatedSeconds = null
      return null
    }
    const elapsedMs = lastAnimatedSeconds === null ? 0 : (timeSeconds - lastAnimatedSeconds) * 1000
    lastAnimatedSeconds = timeSeconds
    events.advance(elapsedMs)
    return events.current()
  }

  function render(scrollY: number, timeSeconds: number | null) {
    const { viewport } = scene
    // A page can mount before layout (hidden tab, collapsed pane); drawing a
    // 0×0 layer throws and would kill the loop, so wait for a real size.
    if (viewport.width <= 0 || viewport.height <= 0) return
    ctx.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0)
    ctx.clearRect(0, 0, viewport.width, viewport.height)
    drawNebulae(ctx, nebulaLayer, viewport, scrollY)
    // Gravity and events are motion, so still frames (reduced motion) show neither.
    const nowMs = timeSeconds === null ? null : timeSeconds * 1000
    const active = advanceEvents(timeSeconds)
    reportActiveEvent(active)
    scene.stars.forEach((star, i) => {
      const y = wrap(star.y - layerOffset(star.layer, scrollY, viewport.height), viewport.height)
      const { dx, dy } = nowMs === null ? NO_SHIFT : options.gravity.displacementAt({ x: star.x, y }, nowMs)
      const twinkled = star.brightness * (timeSeconds === null ? 1 : twinkle(star, timeSeconds))
      drawStar(ctx, star, starColors[i], star.x + dx, y + dy, starEventAlpha(active, i, twinkled))
      if (active && isSupernovaStar(active, i)) drawFlare(ctx, star.x + dx, y + dy, supernovaIntensity(active.progress))
    })
    if (constellation) drawConstellation(ctx, constellation, viewport)
    drawStreakEvent(ctx, active, viewport)
    if (nowMs !== null) drawMassGlows(ctx, options.gravity.visibleMasses(nowMs), NIGHT_MASS_GLOW)
  }

  return {
    resize(viewport, ratio) {
      pixelRatio = ratio
      canvas.width = Math.ceil(viewport.width * ratio)
      canvas.height = Math.ceil(viewport.height * ratio)
      scene = generateSkyScene(viewport, options.seed)
      starColors = scene.stars.map((star) => rgbString(starColor(star.temperature)))
      nebulaLayer = paintNebulaLayer(scene, tint, pixelRatio)
      events.reset(scene.stars.length)
    },
    setTint(nextTint) {
      tint = nextTint
      nebulaLayer = paintNebulaLayer(scene, tint, pixelRatio)
    },
    setConstellation(next) {
      constellation = next
    },
    setSupernovaOverdueMs: (ms) => events.setSupernovaOverdueMs(ms),
    drawFrame: (scrollY, timeSeconds) => render(scrollY, timeSeconds),
    drawStill: () => render(0, null),
  }
}
