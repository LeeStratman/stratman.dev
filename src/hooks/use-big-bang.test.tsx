// @vitest-environment jsdom
import { cleanup, render } from "@testing-library/react"
import { useRef } from "react"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { BIG_BANG_WORD, nextKeyBuffer, useBigBang } from "@/hooks/use-big-bang"

const animate = vi.fn()

function Harness({
  isReducedMotion,
  onBigBang,
  onNewUniverse,
}: {
  isReducedMotion: boolean
  onBigBang: () => void
  onNewUniverse: () => void
}) {
  const ref = useRef<HTMLDivElement>(null)
  useBigBang(ref, { isReducedMotion, onBigBang, onNewUniverse })
  return (
    <div>
      <div ref={ref} data-testid="sky" />
      <input aria-label="search" />
    </div>
  )
}

function type(text: string, target: EventTarget = window, init: KeyboardEventInit = {}) {
  for (const key of text) target.dispatchEvent(new KeyboardEvent("keydown", { key, bubbles: true, ...init }))
}

function renderHarness(isReducedMotion: boolean) {
  const onBigBang = vi.fn()
  const onNewUniverse = vi.fn()
  const view = render(<Harness isReducedMotion={isReducedMotion} onBigBang={onBigBang} onNewUniverse={onNewUniverse} />)
  return { ...view, onBigBang, onNewUniverse }
}

beforeEach(() => {
  animate.mockImplementation(() => ({ finished: Promise.resolve(), cancel: vi.fn() }))
  HTMLElement.prototype.animate = animate
})

afterEach(() => {
  cleanup()
  animate.mockReset()
})

describe("nextKeyBuffer", () => {
  it("builds up the word letter by letter", () => {
    const buffer = [...BIG_BANG_WORD].reduce(nextKeyBuffer, "")

    expect(buffer).toBe(BIG_BANG_WORD)
  })

  it("keeps only the last word's worth of letters", () => {
    const buffer = [..."xxxbigbang"].reduce(nextKeyBuffer, "")

    expect(buffer).toBe(BIG_BANG_WORD)
  })

  it.each(["Enter", " ", "1", "Tab"])("clears on a non-letter key (%j)", (key) => {
    expect(nextKeyBuffer("bigb", key)).toBe("")
  })

  it.each(["Shift", "CapsLock"])("keeps the buffer when %s is pressed on its own", (key) => {
    expect(nextKeyBuffer("bigb", key)).toBe("bigb")
  })

  it("ignores letter case", () => {
    expect([..."BigBang"].reduce(nextKeyBuffer, "")).toBe(BIG_BANG_WORD)
  })
})

describe("useBigBang", () => {
  it("sets off the Big Bang when the word is typed outside a field", () => {
    const { onBigBang } = renderHarness(true)

    type(BIG_BANG_WORD)

    expect(onBigBang).toHaveBeenCalledOnce()
  })

  it("creates the new universe instantly under reduced motion, with no animation", () => {
    const { onNewUniverse } = renderHarness(true)

    type(BIG_BANG_WORD)

    expect(onNewUniverse).toHaveBeenCalledOnce()
    expect(animate).not.toHaveBeenCalled()
  })

  it("collapses the sky, then creates the new universe and re-expands", async () => {
    const { onNewUniverse } = renderHarness(false)

    type(BIG_BANG_WORD)

    await vi.waitFor(() => expect(onNewUniverse).toHaveBeenCalledOnce())
    expect(animate).toHaveBeenCalledTimes(2)
  })

  it("ignores the word typed into a text field", () => {
    const { onBigBang, getByLabelText } = renderHarness(true)

    type(BIG_BANG_WORD, getByLabelText("search"))

    expect(onBigBang).not.toHaveBeenCalled()
  })

  it("triggers when capitals are typed with real Shift keystrokes", () => {
    const { onBigBang } = renderHarness(true)
    const keys = ["Shift", "B", "i", "g", "Shift", "B", "a", "n", "g"]

    keys.forEach((key) => window.dispatchEvent(new KeyboardEvent("keydown", { key, bubbles: true, shiftKey: key !== key.toLowerCase() || key === "Shift" })))

    expect(onBigBang).toHaveBeenCalledOnce()
  })

  it("ignores a second Big Bang while one is still playing", () => {
    animate.mockImplementation(() => ({ finished: new Promise(() => {}), cancel: vi.fn() }))
    const { onBigBang } = renderHarness(false)

    type(BIG_BANG_WORD)
    type(BIG_BANG_WORD)

    expect(onBigBang).toHaveBeenCalledOnce()
  })

  it("cancels a running Big Bang animation on unmount", () => {
    const cancel = vi.fn()
    animate.mockImplementation(() => ({ finished: new Promise(() => {}), cancel }))
    const { unmount } = renderHarness(false)
    type(BIG_BANG_WORD)

    unmount()

    expect(cancel).toHaveBeenCalled()
  })

  it("stops listening after unmount", () => {
    const { onBigBang, unmount } = renderHarness(true)
    unmount()

    type(BIG_BANG_WORD)

    expect(onBigBang).not.toHaveBeenCalled()
  })

  it("ignores the word typed with a modifier held", () => {
    const { onBigBang } = renderHarness(true)

    type(BIG_BANG_WORD, window, { ctrlKey: true })

    expect(onBigBang).not.toHaveBeenCalled()
  })
})
