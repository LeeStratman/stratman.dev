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

export type SkyFailure =
  | { readonly reason: "no-2d-context" }
  | { readonly reason: "exception" | "frame-exception"; readonly error: unknown }

export interface SkyCanvasOptions {
  /** Sentry tag identifying the layer, e.g. "night-sky". */
  readonly feature: string
  readonly isReducedMotion: boolean
  /**
   * The browser can't give this canvas a working 2D context: it refused one, or
   * took it away (a GPU reset, low graphics memory) and didn't give it back. Only
   * a new canvas can get a new context, so the owner should mount one.
   */
  readonly onContextUnavailable?: () => void
  /** A canvas that replaces an unavailable one; its missing context was already reported. */
  readonly isReplacement?: boolean
}

export interface SkyCanvasHandle<TRenderer extends SkyCanvasRenderer> {
  /** Applies a change to the running renderer (if any), then draws immediately. */
  update: (apply: (renderer: TRenderer) => void) => void
}

type CreateRenderer<TRenderer> = (canvas: HTMLCanvasElement, ctx: CanvasRenderingContext2D) => TRenderer

const RESIZE_DEBOUNCE_MS = 150
/** How long the browser gets to restore a lost context by itself. */
export const CONTEXT_RESTORE_GRACE_MS = 3_000

function readViewport(): Viewport {
  return { width: window.innerWidth, height: window.innerHeight }
}

function pixelRatio(): number {
  return window.devicePixelRatio || 1
}

// Lazy singleton: one shared import is enough however many failures there are.
let sentryImport: Promise<typeof SentryModule> | undefined

/** Best-effort, silent report; Sentry loads only on this rare path to keep it out of every page's bundle. */
function reportFailure(feature: string, failure: SkyFailure) {
  const error =
    failure.reason === "no-2d-context" ? new Error(`${feature}: 2D canvas context unavailable`) : failure.error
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
  { feature, isReplacement, onContextUnavailable }: SkyCanvasOptions,
): TRenderer | null {
  try {
    const ctx = canvas.getContext("2d")
    if (!ctx) {
      if (!isReplacement) reportFailure(feature, { reason: "no-2d-context" })
      onContextUnavailable?.()
      return null
    }
    const renderer = create(canvas, ctx)
    renderer.resize(readViewport(), pixelRatio())
    return renderer
  } catch (error) {
    reportFailure(feature, { reason: "exception", error })
    return null
  }
}

/** Draws immediately so a fresh or resized canvas is never left blank while waiting for a frame. */
function drawNow(renderer: SkyCanvasRenderer, isReducedMotion: boolean) {
  if (isReducedMotion) renderer.drawStill()
  else renderer.drawFrame(window.scrollY, performance.now() / 1000)
}

/**
 * Animation loop that pauses while the tab is hidden. A frame that throws is
 * skipped (and reported once), so one bad frame can't blank the sky for good.
 * Returns a stop function.
 */
function animate(renderer: SkyCanvasRenderer, feature: string): () => void {
  let frameId = 0
  let hasReported = false
  const frame = (now: number) => {
    try {
      renderer.drawFrame(window.scrollY, now / 1000)
    } catch (error) {
      if (!hasReported) reportFailure(feature, { reason: "frame-exception", error })
      hasReported = true
    }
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

/**
 * Calls `onRestored` when the browser gives a lost context back, or `onGone` if
 * it hasn't within CONTEXT_RESTORE_GRACE_MS. Returns a stop function.
 */
function watchContext(
  canvas: HTMLCanvasElement,
  { onRestored, onGone }: { onRestored: () => void; onGone: () => void },
): () => void {
  let timeoutId: ReturnType<typeof setTimeout> | undefined
  const onLost = () => {
    clearTimeout(timeoutId)
    timeoutId = setTimeout(onGone, CONTEXT_RESTORE_GRACE_MS)
  }
  const onBack = () => {
    clearTimeout(timeoutId)
    onRestored()
  }
  canvas.addEventListener("contextlost", onLost)
  canvas.addEventListener("contextrestored", onBack)
  // Older browsers have no isContextLost; there the events alone decide.
  const ctx = canvas.getContext("2d") as Partial<CanvasRenderingContext2D> | null
  if (ctx?.isContextLost?.()) onLost()
  return () => {
    clearTimeout(timeoutId)
    canvas.removeEventListener("contextlost", onLost)
    canvas.removeEventListener("contextrestored", onBack)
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
 * drawing a still frame under reduced motion. It redraws everything when the
 * browser restores a lost context, and asks for a new canvas when it doesn't.
 *
 * `create` is read when the canvas starts; it need not be referentially stable.
 */
export function useSkyCanvas<TRenderer extends SkyCanvasRenderer>(
  canvasRef: RefObject<HTMLCanvasElement | null>,
  create: CreateRenderer<TRenderer>,
  options: SkyCanvasOptions,
): SkyCanvasHandle<TRenderer> {
  const { feature, isReducedMotion } = options
  const rendererRef = useRef<TRenderer | null>(null)
  const optionsRef = useRef(options)
  const createRef = useRef(create)
  const isReducedMotionRef = useRef(isReducedMotion)

  useEffect(() => {
    createRef.current = create
    optionsRef.current = options
    isReducedMotionRef.current = isReducedMotion
  })

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    rendererRef.current = startRenderer(canvas, createRef.current, optionsRef.current)
    return () => {
      rendererRef.current = null
    }
  }, [canvasRef])

  useEffect(() => {
    const canvas = canvasRef.current
    const renderer = rendererRef.current
    if (!canvas || !renderer) return
    const refresh = () => {
      renderer.resize(readViewport(), pixelRatio())
      drawNow(renderer, isReducedMotion)
    }
    refresh()
    const stopAnimation = isReducedMotion ? () => {} : animate(renderer, feature)
    const stopResize = onDebouncedResize(refresh)
    const stopWatching = watchContext(canvas, {
      onRestored: refresh,
      onGone: () => optionsRef.current.onContextUnavailable?.(),
    })
    return () => {
      stopAnimation()
      stopResize()
      stopWatching()
    }
  }, [canvasRef, feature, isReducedMotion])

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
