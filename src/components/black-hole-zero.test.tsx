// @vitest-environment jsdom
import { act, cleanup, render } from "@testing-library/react"
import { useEffect } from "react"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { BlackHoleProvider, useBlackHole } from "@/components/black-hole-context"
import { BlackHoleZero } from "@/components/black-hole-zero"
import type { BlackHole } from "@/lib/gravity-field"

let discBox = new DOMRect()
let resizeCallbacks: (() => void)[] = []

class FakeResizeObserver {
  constructor(callback: () => void) {
    resizeCallbacks.push(callback)
  }
  observe() {}
  disconnect() {}
}

beforeEach(() => {
  resizeCallbacks = []
  discBox = new DOMRect(100, 200, 80, 80)
  vi.stubGlobal("ResizeObserver", FakeResizeObserver)
  vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockImplementation(() => discBox)
})

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

/** Stands in for the sky: records every place it hears. */
function Sky({ heard }: { heard: (BlackHole | null)[] }) {
  const { subscribe } = useBlackHole()
  useEffect(() => subscribe((blackHole) => heard.push(blackHole)), [subscribe, heard])
  return null
}

function page(heard: (BlackHole | null)[], { hasZero = true, hasSky = true } = {}) {
  return (
    <BlackHoleProvider>
      {hasZero && <BlackHoleZero />}
      {hasSky && <Sky heard={heard} />}
    </BlackHoleProvider>
  )
}

const PLACE: BlackHole = { center: { x: 140, y: 240 }, radius: 40 }

describe("BlackHoleZero", () => {
  it("tells the sky the center and radius of its disc", () => {
    const heard: (BlackHole | null)[] = []

    render(page(heard))

    expect(heard.at(-1)).toEqual(PLACE)
  })

  it("is still heard by a sky that starts after it", () => {
    const heard: (BlackHole | null)[] = []
    const { rerender } = render(page(heard, { hasSky: false }))

    rerender(page(heard))

    expect(heard).toEqual([PLACE])
  })

  it.each([
    ["the page scrolls", () => window.dispatchEvent(new Event("scroll"))],
    ["the window resizes", () => window.dispatchEvent(new Event("resize"))],
    ["the layout around it changes", () => resizeCallbacks.forEach((callback) => callback())],
  ])("reports its new place when %s", (_, move) => {
    const heard: (BlackHole | null)[] = []
    render(page(heard))
    discBox = new DOMRect(100, 50, 80, 80)

    act(() => move())

    expect(heard.at(-1)).toEqual({ center: { x: 140, y: 90 }, radius: 40 })
  })

  it("reports no black hole while it has no size", () => {
    discBox = new DOMRect(0, 0, 0, 0)
    const heard: (BlackHole | null)[] = []

    render(page(heard))

    expect(heard.at(-1)).toBeNull()
  })

  it("removes the black hole when it leaves the page", () => {
    const heard: (BlackHole | null)[] = []
    const { rerender } = render(page(heard))

    rerender(page(heard, { hasZero: false }))

    expect(heard.at(-1)).toBeNull()
  })

  it("stops reporting after it leaves the page", () => {
    const heard: (BlackHole | null)[] = []
    const { rerender } = render(page(heard))
    rerender(page(heard, { hasZero: false }))
    const heardByThen = heard.length

    window.dispatchEvent(new Event("scroll"))

    expect(heard).toHaveLength(heardByThen)
  })

  it("renders without a provider", () => {
    expect(() => render(<BlackHoleZero />)).not.toThrow()
  })
})

describe("BlackHoleProvider", () => {
  it("re-renders nothing when a place is reported", () => {
    let renders = 0
    function RenderCounter() {
      useBlackHole()
      renders += 1
      return null
    }
    render(
      <BlackHoleProvider>
        <RenderCounter />
        <BlackHoleZero />
      </BlackHoleProvider>,
    )

    act(() => {
      window.dispatchEvent(new Event("scroll"))
    })

    expect(renders).toBe(1)
  })

  it("stops telling a sky that has gone", () => {
    const heard: (BlackHole | null)[] = []
    const { rerender } = render(page(heard))
    rerender(page(heard, { hasSky: false }))
    const heardByThen = heard.length

    window.dispatchEvent(new Event("scroll"))

    expect(heard).toHaveLength(heardByThen)
  })
})
