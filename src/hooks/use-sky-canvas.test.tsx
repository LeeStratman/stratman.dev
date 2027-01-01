// @vitest-environment jsdom
import { cleanup, render } from "@testing-library/react"
import { useRef } from "react"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { CONTEXT_RESTORE_GRACE_MS, useSkyCanvas } from "@/hooks/use-sky-canvas"
import { captureException as sentryCaptureException } from "@sentry/tanstackstart-react"
import type { SkyCanvasRenderer } from "@/hooks/use-sky-canvas"

// The code under test lazy-imports Sentry for its silent failure reports.
vi.mock("@sentry/tanstackstart-react", () => ({ captureException: vi.fn() }))
const captureException = vi.mocked(sentryCaptureException)

function fakeRenderer() {
  return {
    resize: vi.fn<SkyCanvasRenderer["resize"]>(),
    drawFrame: vi.fn<SkyCanvasRenderer["drawFrame"]>(),
    drawStill: vi.fn<SkyCanvasRenderer["drawStill"]>(),
  }
}

function SkyHarness(props: {
  renderer: SkyCanvasRenderer
  isReducedMotion?: boolean
  onContextUnavailable?: () => void
  onReady?: (update: (apply: (r: SkyCanvasRenderer) => void) => void) => void
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const sky = useSkyCanvas(canvasRef, () => props.renderer, {
    feature: "test-sky",
    isReducedMotion: props.isReducedMotion ?? true,
    onContextUnavailable: props.onContextUnavailable,
  })
  props.onReady?.(sky.update)
  return <canvas ref={canvasRef} />
}

function stubCanvasContext(ctx: object | null) {
  vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue(ctx as RenderingContext | null)
}

beforeEach(() => {
  stubCanvasContext({})
  vi.stubGlobal("requestAnimationFrame", vi.fn(() => 1))
  vi.stubGlobal("cancelAnimationFrame", vi.fn())
})

// Startup-failure reports load Sentry asynchronously; let them land before the next test.
afterEach(async () => {
  cleanup()
  await vi.dynamicImportSettled()
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
  captureException.mockClear()
})

describe("useSkyCanvas", () => {
  it("draws a still frame right away under reduced motion", () => {
    const renderer = fakeRenderer()

    render(<SkyHarness renderer={renderer} />)

    expect(renderer.drawStill).toHaveBeenCalled()
  })

  it("draws an animated frame right away with motion allowed", () => {
    const renderer = fakeRenderer()

    render(<SkyHarness renderer={renderer} isReducedMotion={false} />)

    expect(renderer.drawFrame).toHaveBeenCalled()
  })

  it("applies updates and redraws immediately", () => {
    const renderer = fakeRenderer()
    let update: ((apply: (r: SkyCanvasRenderer) => void) => void) | undefined
    render(<SkyHarness renderer={renderer} onReady={(u) => (update = u)} />)
    renderer.drawStill.mockClear()
    const apply = vi.fn()

    update?.(apply)

    expect(apply).toHaveBeenCalledWith(renderer)
    expect(renderer.drawStill).toHaveBeenCalledOnce()
  })

  it("reports a missing 2D context silently with the layer's feature tag", async () => {
    stubCanvasContext(null)

    render(<SkyHarness renderer={fakeRenderer()} />)

    await vi.waitFor(() => expect(captureException).toHaveBeenCalledOnce())
    expect(captureException.mock.calls[0][1]).toMatchObject({
      tags: { feature: "test-sky" },
      extra: { reason: "no-2d-context" },
    })
  })

  it("reports a renderer that throws during startup, with reason 'exception'", async () => {
    render(
      <SkyHarness
        renderer={{
          resize: () => {
            throw new Error("boom")
          },
          drawFrame: vi.fn(),
          drawStill: vi.fn(),
        }}
       
      />,
    )

    await vi.waitFor(() => expect(captureException).toHaveBeenCalledOnce())
    expect(captureException.mock.calls[0][1]).toMatchObject({ extra: { reason: "exception" } })
  })

  it("stops the animation loop while the tab is hidden and resumes when it returns", () => {
    const requestFrame = vi.fn(() => 7)
    const cancelFrame = vi.fn()
    vi.stubGlobal("requestAnimationFrame", requestFrame)
    vi.stubGlobal("cancelAnimationFrame", cancelFrame)
    render(<SkyHarness renderer={fakeRenderer()} isReducedMotion={false} />)
    const hidden = vi.spyOn(document, "hidden", "get")

    hidden.mockReturnValue(true)
    document.dispatchEvent(new Event("visibilitychange"))
    const framesWhileHidden = requestFrame.mock.calls.length
    hidden.mockReturnValue(false)
    document.dispatchEvent(new Event("visibilitychange"))

    expect(cancelFrame).toHaveBeenCalledWith(7)
    expect(requestFrame.mock.calls.length).toBe(framesWhileHidden + 1)
  })

  it("starts no animation loop under reduced motion", () => {
    const requestFrame = vi.fn(() => 1)
    vi.stubGlobal("requestAnimationFrame", requestFrame)

    render(<SkyHarness renderer={fakeRenderer()} />)

    expect(requestFrame).not.toHaveBeenCalled()
  })

  it("resizes once, after the window stops resizing", () => {
    vi.useFakeTimers()
    const renderer = fakeRenderer()
    render(<SkyHarness renderer={renderer} />)
    renderer.resize.mockClear()

    window.dispatchEvent(new Event("resize"))
    window.dispatchEvent(new Event("resize"))
    window.dispatchEvent(new Event("resize"))
    vi.advanceTimersByTime(200)

    expect(renderer.resize).toHaveBeenCalledOnce()
    vi.useRealTimers()
  })

  it("stops drawing and listening after unmount", () => {
    vi.useFakeTimers()
    const cancelFrame = vi.fn()
    vi.stubGlobal("cancelAnimationFrame", cancelFrame)
    const renderer = fakeRenderer()
    const { unmount } = render(<SkyHarness renderer={renderer} isReducedMotion={false} />)
    renderer.resize.mockClear()

    unmount()
    window.dispatchEvent(new Event("resize"))
    vi.advanceTimersByTime(200)

    expect(cancelFrame).toHaveBeenCalled()
    expect(renderer.resize).not.toHaveBeenCalled()
    vi.useRealTimers()
  })

  it("keeps animating after a frame throws, and reports it once", async () => {
    const frames: FrameRequestCallback[] = []
    vi.stubGlobal("requestAnimationFrame", (callback: FrameRequestCallback) => frames.push(callback))
    const renderer = fakeRenderer()
    render(<SkyHarness renderer={renderer} isReducedMotion={false} />)
    renderer.drawFrame.mockImplementation(() => {
      throw new Error("bad frame")
    })

    frames[0](16)
    frames[1](32)
    renderer.drawFrame.mockReset()
    frames[2](48)

    expect(renderer.drawFrame).toHaveBeenCalledOnce()
    await vi.waitFor(() => expect(captureException).toHaveBeenCalledOnce())
    expect(captureException.mock.calls[0][1]).toMatchObject({ extra: { reason: "frame-exception" } })
  })

  describe("when the browser takes the context away", () => {
    beforeEach(() => void vi.useFakeTimers())
    afterEach(() => void vi.useRealTimers())

    function renderSky() {
      const renderer = fakeRenderer()
      const onContextUnavailable = vi.fn()
      const { container, unmount } = render(
        <SkyHarness renderer={renderer} onContextUnavailable={onContextUnavailable} />,
      )
      renderer.resize.mockClear()
      renderer.drawStill.mockClear()
      return { renderer, onContextUnavailable, unmount, canvas: container.querySelector("canvas")! }
    }

    it("rebuilds and redraws the sky when the context comes back", () => {
      const { renderer, onContextUnavailable, canvas } = renderSky()

      canvas.dispatchEvent(new Event("contextlost"))
      canvas.dispatchEvent(new Event("contextrestored"))
      vi.advanceTimersByTime(CONTEXT_RESTORE_GRACE_MS)

      expect(renderer.resize).toHaveBeenCalledOnce()
      expect(renderer.drawStill).toHaveBeenCalledOnce()
      expect(onContextUnavailable).not.toHaveBeenCalled()
    })

    it("asks for a new canvas when the context doesn't come back", () => {
      const { onContextUnavailable, canvas } = renderSky()

      canvas.dispatchEvent(new Event("contextlost"))
      vi.advanceTimersByTime(CONTEXT_RESTORE_GRACE_MS)

      expect(onContextUnavailable).toHaveBeenCalledOnce()
    })

    it("asks for a new canvas when the context was already lost at startup", () => {
      stubCanvasContext({ isContextLost: () => true })
      const { onContextUnavailable } = renderSky()

      vi.advanceTimersByTime(CONTEXT_RESTORE_GRACE_MS)

      expect(onContextUnavailable).toHaveBeenCalledOnce()
    })

    it("asks for nothing after unmount", () => {
      const { onContextUnavailable, canvas, unmount } = renderSky()

      canvas.dispatchEvent(new Event("contextlost"))
      unmount()
      vi.advanceTimersByTime(CONTEXT_RESTORE_GRACE_MS)

      expect(onContextUnavailable).not.toHaveBeenCalled()
    })
  })
})
