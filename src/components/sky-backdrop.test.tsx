// @vitest-environment jsdom
import { cleanup, render } from "@testing-library/react"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { SkyBackdrop } from "@/components/sky-backdrop"
import { captureException as sentryCaptureException } from "@sentry/tanstackstart-react"

// The backdrop only needs the current path (for the home-page constellation).
vi.mock("@tanstack/react-router", () => ({
  useRouterState: ({ select }: { select: (state: { location: { pathname: string } }) => string }) =>
    select({ location: { pathname: "/about" } }),
}))

// The code under test lazy-imports Sentry for its silent failure reports.
vi.mock("@sentry/tanstackstart-react", () => ({ captureException: vi.fn() }))
const captureException = vi.mocked(sentryCaptureException)

function stubReducedMotion(isReduced: boolean) {
  vi.stubGlobal("matchMedia", (query: string) => ({
    matches: isReduced,
    media: query,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
  }))
}

beforeEach(() => {
  stubReducedMotion(false)
  // jsdom cannot draw; startup failure is reported and the CSS layer still renders.
  vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue(null)
})

// Startup-failure reports load Sentry asynchronously; let them land before the next test.
afterEach(async () => {
  cleanup()
  await vi.dynamicImportSettled()
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
  captureException.mockClear()
})

describe("SkyBackdrop", () => {
  it("renders only the night sky", () => {
    const { container } = render(<SkyBackdrop />)

    const layers = [...container.querySelectorAll<HTMLElement>("[data-sky-layer]")].map((layer) => layer.dataset.skyLayer)
    expect(layers).toEqual(["night"])
  })

  it("reports the sky silently when the browser cannot draw", async () => {
    render(<SkyBackdrop />)

    await vi.waitFor(() => expect(captureException).toHaveBeenCalledOnce())
    expect(captureException.mock.calls[0][1]).toMatchObject({ tags: { feature: "night-sky" } })
  })
})
