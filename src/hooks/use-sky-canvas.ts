import { useEffect, useMemo, useRef } from "react"
import type { RefObject } from "react"
import type * as SentryModule from "@sentry/tanstackstart-react"
import type { Viewport } from "@/lib/sky-scene"

/** What any sky layer's renderer must support for the lifecycle to drive it. */
export interface SkyCanvasRenderer {
  /** Resizes the canvas and regenerates content for a new viewport; draws nothing. */
  resize: (viewport: Viewport, pixelRatio: number) => void
  /** One animated frame at `timeSeconds`, depth layers offset by `scrollY`. */
  drawFrame: (scrollY: number, timeSeconds: number) => void
  /** A still frame for reduced motion: no twinkle, no depth shift. */
  drawStill: () => void
}

export type SkyStartupFailure =
  | { readonly reason: "no-2d-context" }
  | { readonly reason: "exception"; readonly error: unknown }

export interface SkyCanvasOptions {
  /** Sentry tag identifying the layer, e.g. "night-sky". */
  readonly feature: string
  readonly isReducedMotion: boolean
}

export interface SkyCanvasHandle<TRenderer extends SkyCanvasRenderer> {
  /** Applies a change to the running renderer (if any), then draws immediately. */
  update: (apply: (renderer: TRenderer) => void) => void
}

type CreateRenderer<TRenderer> = (canvas: HTMLCanvasElement, ctx: CanvasRenderingContext2D) => TRenderer

const RESIZE_DEBOUNCE_MS = 150

function readViewport(): Viewport {
  return { width: window.innerWidth, height: window.innerHeight }
}

function pixelRatio(): number {
  return window.devicePixelRatio || 1
}

// Lazy singleton: one shared import is enough however many failures there are.
let sentryImport: Promise<typeof SentryModule> | undefined

/** Best-effort, silent report; Sentry loads only on this rare path to keep it out of every page's bundle. */
function reportStartupFailure(feature: string, failure: SkyStartupFailure) {
  const error =
    failure.reason === "exception" ? failure.error : new Error(`${feature}: 2D canvas context unavailable`)
  sentryImport ??= import("@sentry/tanstackstart-react")
  sentryImport
    .then((Sentry) => Sentry.captureException(error, { tags: { feature }, extra: { reason: failure.reason } }))
    .catch(() => {
      // The visitor never sees backdrop errors, so a failed report is dropped rather than surfaced.
    })
}

function startRenderer<TRenderer extends SkyCanvasRenderer>(
  canvas: HTMLCanvasElement,
  create: CreateRenderer<TRenderer>,
  feature: string,
): TRenderer | null {
  try {
    const ctx = canvas.getContext("2d")
    if (!ctx) {
      reportStartupFailure(feature, { reason: "no-2d-context" })
      return null
    }
    const renderer = create(canvas, ctx)
    renderer.resize(readViewport(), pixelRatio())
    return renderer
  } catch (error) {
    reportStartupFailure(feature, { reason: "exception", error })
    return null
  }
}

/** Draws immediately so a fresh or resized canvas is never left blank while waiting for a frame. */
function drawNow(renderer: SkyCanvasRenderer, isReducedMotion: boolean) {
  if (isReducedMotion) renderer.drawStill()
  else renderer.drawFrame(window.scrollY, performance.now() / 1000)
}

/** Animation loop that pauses while the tab is hidden. Returns a stop function. */
function animate(renderer: SkyCanvasRenderer): () => void {
  let frameId = 0
  const frame = (now: number) => {
    renderer.drawFrame(window.scrollY, now / 1000)
    frameId = requestAnimationFrame(frame)
  }
  const start = () => {
    cancelAnimationFrame(frameId)
    frameId = requestAnimationFrame(frame)
  }
  const onVisibilityChange = () => (document.hidden ? cancelAnimationFrame(frameId) : start())

  document.addEventListener("visibilitychange", onVisibilityChange)
  if (!document.hidden) start()
  return () => {
    cancelAnimationFrame(frameId)
    document.removeEventListener("visibilitychange", onVisibilityChange)
  }
}

function onDebouncedResize(handler: () => void): () => void {
  let timeoutId: ReturnType<typeof setTimeout> | undefined
  const onResize = () => {
    clearTimeout(timeoutId)
    timeoutId = setTimeout(handler, RESIZE_DEBOUNCE_MS)
  }
  window.addEventListener("resize", onResize)
  return () => {
    clearTimeout(timeoutId)
    window.removeEventListener("resize", onResize)
  }
}

/**
 * Runs a sky renderer on a canvas: starts it once (reporting failures
 * silently), then keeps it sized and animated, pausing in hidden tabs and
 * drawing a still frame under reduced motion.
 *
 * `create` is read when the canvas starts; it need not be referentially stable.
 */
export function useSkyCanvas<TRenderer extends SkyCanvasRenderer>(
  canvasRef: RefObject<HTMLCanvasElement | null>,
  create: CreateRenderer<TRenderer>,
  { feature, isReducedMotion }: SkyCanvasOptions,
): SkyCanvasHandle<TRenderer> {
  const rendererRef = useRef<TRenderer | null>(null)
  const createRef = useRef(create)
  const isReducedMotionRef = useRef(isReducedMotion)

  useEffect(() => {
    createRef.current = create
    isReducedMotionRef.current = isReducedMotion
  })

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    rendererRef.current = startRenderer(canvas, createRef.current, feature)
    return () => {
      rendererRef.current = null
    }
  }, [canvasRef, feature])

  useEffect(() => {
    const renderer = rendererRef.current
    if (!renderer) return
    const refresh = () => {
      renderer.resize(readViewport(), pixelRatio())
      drawNow(renderer, isReducedMotion)
    }
    refresh()
    const stopAnimation = isReducedMotion ? () => {} : animate(renderer)
    const stopResize = onDebouncedResize(refresh)
    return () => {
      stopAnimation()
      stopResize()
    }
  }, [isReducedMotion])

  return useMemo(
    () => ({
      update: (apply) => {
        const renderer = rendererRef.current
        if (!renderer) return
        apply(renderer)
        drawNow(renderer, isReducedMotionRef.current)
      },
    }),
    [],
  )
}
