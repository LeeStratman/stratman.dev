// @vitest-environment jsdom
import { act, cleanup, renderHook } from "@testing-library/react"
import { afterEach, describe, expect, it, vi } from "vitest"
import { DiscoveryProvider, useDiscoveries } from "@/components/discovery-context"
import { SUPERNOVA_OVERDUE_MS, WISH_GRACE_MS, WISH_RADIUS_PX, useSkyDiscoveries } from "@/hooks/use-sky-discoveries"
import { CONSTELLATION_STARS } from "@/lib/constellation"
import type { ReactNode } from "react"
import type { MeteorEvent, SupernovaEvent } from "@/lib/cosmic-events"

vi.mock("sonner", () => ({ toast: vi.fn() }))

const HOME = "/"
const SUPERNOVA: SupernovaEvent = { kind: "supernova", startsAtMs: 0, durationMs: 8_000, starIndex: 2 }
// jsdom's window is 1024×768; this meteor's trail starts at (512, 384).
const METEOR: MeteorEvent = { kind: "meteor", startsAtMs: 0, durationMs: 60_000, from: { x: 0.5, y: 0.5 }, to: { x: 0.6, y: 0.6 } }
const QUICK_METEOR: MeteorEvent = { ...METEOR, durationMs: 600 }
const METEOR_START = { x: 512, y: 384 }
const SHOWN_AT_MS = 1_000

function wrapper({ children }: { children: ReactNode }) {
  return <DiscoveryProvider storage={{ read: () => null, write: () => {} }}>{children}</DiscoveryProvider>
}

function renderSky(options: { pathname?: string } = {}) {
  return renderHook(
    () => ({
      sky: useSkyDiscoveries({ pathname: options.pathname ?? "/about" }),
      found: useDiscoveries().progress.found,
    }),
    { wrapper },
  )
}

function starPoint(index: number) {
  const star = CONSTELLATION_STARS[index]
  return { x: star.x * window.innerWidth, y: star.y * window.innerHeight }
}

/** Shows a meteor at SHOWN_AT_MS, ends it, then clicks its start point `afterEndMs` after it ended. */
function clickAfterMeteorEnds(afterEndMs: number) {
  const now = vi.spyOn(performance, "now").mockReturnValue(SHOWN_AT_MS)
  const { result } = renderSky()
  act(() => result.current.sky.onActiveEventChange(QUICK_METEOR))
  act(() => result.current.sky.onActiveEventChange(null))
  now.mockReturnValue(SHOWN_AT_MS + QUICK_METEOR.durationMs + afterEndMs)

  act(() => {
    result.current.sky.claimClick(METEOR_START)
  })

  return result.current.found.has("wish-granted")
}

afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
})

describe("useSkyDiscoveries", () => {
  it("finds First Contact on the first mass dropped", () => {
    const { result } = renderSky()

    act(() => result.current.sky.onDrop(1))

    expect(result.current.found.has("first-contact")).toBe(true)
    expect(result.current.found.has("triple-system")).toBe(false)
  })

  it("finds Triple System when three masses are on screen", () => {
    const { result } = renderSky()

    act(() => result.current.sky.onDrop(3))

    expect(result.current.found.has("triple-system")).toBe(true)
  })

  it("finds Stellar Death when a supernova appears", () => {
    const { result } = renderSky()

    act(() => result.current.sky.onActiveEventChange(SUPERNOVA))

    expect(result.current.found.has("stellar-death")).toBe(true)
  })

  it("grants a wish for a click on a streaking meteor", () => {
    const { result } = renderSky()
    act(() => result.current.sky.onActiveEventChange(METEOR))

    act(() => {
      result.current.sky.claimClick({ x: 512, y: 384 })
    })

    expect(result.current.found.has("wish-granted")).toBe(true)
  })

  it("grants no wish for a click far from the meteor", () => {
    const { result } = renderSky()
    act(() => result.current.sky.onActiveEventChange(METEOR))

    act(() => {
      result.current.sky.claimClick({ x: 50, y: 700 })
    })

    expect(result.current.found.has("wish-granted")).toBe(false)
  })

  it("grants a wish for a click just inside the catch radius", () => {
    const { result } = renderSky()
    act(() => result.current.sky.onActiveEventChange(METEOR))

    act(() => {
      result.current.sky.claimClick({ x: METEOR_START.x - (WISH_RADIUS_PX - 1), y: METEOR_START.y })
    })

    expect(result.current.found.has("wish-granted")).toBe(true)
  })

  it("grants a wish for a click just after the meteor ends, within the grace window", () => {
    expect(clickAfterMeteorEnds(WISH_GRACE_MS - 100)).toBe(true)
  })

  it("grants no wish once the grace window has passed", () => {
    expect(clickAfterMeteorEnds(WISH_GRACE_MS + 100)).toBe(false)
  })

  it("grants no wish for the old meteor once another event has replaced it", () => {
    const { result } = renderSky()
    act(() => result.current.sky.onActiveEventChange(METEOR))
    act(() => result.current.sky.onActiveEventChange(SUPERNOVA))

    act(() => {
      result.current.sky.claimClick(METEOR_START)
    })

    expect(result.current.found.has("wish-granted")).toBe(false)
  })

  it("makes a supernova due while Stellar Death is unfound", () => {
    const { result } = renderSky()

    expect(result.current.sky.supernovaOverdueMs).toBe(SUPERNOVA_OVERDUE_MS)
  })

  it("leaves supernovae to chance once Stellar Death is found", () => {
    const { result } = renderSky()

    act(() => result.current.sky.onActiveEventChange(SUPERNOVA))

    expect(result.current.sky.supernovaOverdueMs).toBeNull()
  })

  it("finds Lost Constellation when its stars are clicked in order on the home page", () => {
    const { result } = renderSky({ pathname: HOME })

    CONSTELLATION_STARS.forEach((_, i) =>
      act(() => {
        result.current.sky.claimClick(starPoint(i))
      }),
    )

    expect(result.current.found.has("lost-constellation")).toBe(true)
  })

  it("claims constellation-star clicks so they drop no mass", () => {
    const { result } = renderSky({ pathname: HOME })
    let isClaimed = false

    act(() => {
      isClaimed = result.current.sky.claimClick(starPoint(0))
    })

    expect(isClaimed).toBe(true)
  })

  it("shows the constellation only on the home page", () => {
    const home = renderSky({ pathname: HOME })
    const elsewhere = renderSky({ pathname: "/blog" })

    expect(home.result.current.sky.constellation).not.toBeNull()
    expect(elsewhere.result.current.sky.constellation).toBeNull()
  })

  it("starts the constellation over after leaving the home page", () => {
    const { result, rerender } = renderHook(
      ({ pathname }) => useSkyDiscoveries({ pathname }),
      { wrapper, initialProps: { pathname: HOME } },
    )
    act(() => {
      result.current.claimClick(starPoint(0))
    })
    act(() => {
      result.current.claimClick(starPoint(1))
    })

    rerender({ pathname: "/blog" })
    rerender({ pathname: HOME })

    expect(result.current.constellation?.connected).toBe(0)
  })
})
