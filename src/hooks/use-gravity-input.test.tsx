// @vitest-environment jsdom
import { cleanup, render } from "@testing-library/react"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { isEmptyBackground, useGravityInput } from "@/hooks/use-gravity-input"
import type { GravityField, VisibleMass } from "@/lib/gravity-field"

const POINT = { x: 5, y: 5 }
const POINTER_CLICK = 1
const KEYBOARD_CLICK = 0

const PAGE = `
  <main>
    <section id="bare"></section>
    <a id="link" href="/somewhere"><span id="inside-link">Projects</span></a>
    <button id="button">Unlock</button>
    <input id="input" />
    <img id="image" alt="" />
    <svg id="icon"></svg>
    <div id="clickable-card" style="cursor: pointer"><div id="card-body"></div></div>
    <p id="paragraph">Physics is the language of the universe.</p>
    <div id="dialog-overlay" data-slot="dialog-overlay"></div>
    <span id="slider-track" data-slot="slider-track"></span>
  </main>`

function element(id: string): Element {
  const found = document.getElementById(id)
  if (!found) throw new Error(`#${id} missing from the test page`)
  return found
}

function clickOn(id: string, detail = POINTER_CLICK) {
  return isEmptyBackground({ target: element(id), point: POINT, detail }, document)
}

/** Pretends the browser reports a text glyph whose box is `rect` at the click point. */
function stubGlyphUnderPoint(rect: { left: number; right: number; top: number; bottom: number }) {
  const text = element("paragraph").firstChild
  Object.defineProperty(document, "caretPositionFromPoint", {
    configurable: true,
    value: () => ({ offsetNode: text, offset: 1 }),
  })
  // jsdom has no getClientRects; define it so afterEach can remove it cleanly.
  Object.defineProperty(Range.prototype, "getClientRects", {
    configurable: true,
    value: () => [rect] as unknown as DOMRectList,
  })
}

function fakeField() {
  return {
    displacementAt: vi.fn(() => ({ dx: 0, dy: 0 })),
    visibleMasses: vi.fn((): VisibleMass[] => []),
    movePointer: vi.fn<GravityField["movePointer"]>(),
    releasePointer: vi.fn<GravityField["releasePointer"]>(),
    dropMass: vi.fn<GravityField["dropMass"]>(),
    resize: vi.fn<GravityField["resize"]>(),
    setBlackHole: vi.fn<GravityField["setBlackHole"]>(),
    clear: vi.fn<GravityField["clear"]>(),
  }
}

function Harness({
  field,
  isEnabled,
  claimClick,
  onDrop,
}: {
  field: GravityField
  isEnabled: boolean
  claimClick?: (point: { x: number; y: number }) => boolean
  onDrop?: (visibleCount: number) => void
}) {
  useGravityInput(field, { isGravityEnabled: isEnabled, claimClick, onDrop })
  return null
}

function pointerEvent(type: string, init: MouseEventInit & { pointerType: string }) {
  const event = new MouseEvent(type, { bubbles: true, ...init })
  Object.defineProperty(event, "pointerType", { value: init.pointerType })
  return event
}

function clickEvent(target: Element, detail = POINTER_CLICK) {
  target.dispatchEvent(new MouseEvent("click", { bubbles: true, clientX: POINT.x, clientY: POINT.y, detail }))
}

beforeEach(() => {
  document.body.innerHTML = PAGE
})

afterEach(() => {
  cleanup()
  document.getSelection()?.removeAllRanges()
  Reflect.deleteProperty(document, "caretPositionFromPoint")
  Reflect.deleteProperty(Range.prototype, "getClientRects")
  vi.restoreAllMocks()
})

describe("isEmptyBackground", () => {
  it("accepts a pointer click on bare background", () => {
    expect(clickOn("bare")).toBe(true)
  })

  it.each(["link", "inside-link", "button", "input", "image", "icon", "card-body", "dialog-overlay", "slider-track"])(
    "rejects a click on or inside #%s",
    (id) => {
      expect(clickOn(id)).toBe(false)
    },
  )

  it("rejects keyboard-activated clicks", () => {
    expect(clickOn("bare", KEYBOARD_CLICK)).toBe(false)
  })

  it("rejects a click while text is selected", () => {
    const range = document.createRange()
    range.selectNodeContents(element("paragraph"))
    document.getSelection()?.addRange(range)

    expect(clickOn("bare")).toBe(false)
  })

  it("rejects a click right on a text glyph", () => {
    stubGlyphUnderPoint({ left: 0, right: 10, top: 0, bottom: 10 })

    expect(clickOn("paragraph")).toBe(false)
  })

  it("accepts a click in a text block's empty margin, away from any glyph", () => {
    stubGlyphUnderPoint({ left: 200, right: 210, top: 0, bottom: 10 })

    expect(clickOn("paragraph")).toBe(true)
  })
})

describe("useGravityInput", () => {
  it("moves the lens with a mouse pointer", () => {
    const field = fakeField()
    render(<Harness field={field} isEnabled />)

    window.dispatchEvent(pointerEvent("pointermove", { pointerType: "mouse", clientX: 40, clientY: 60 }))

    expect(field.movePointer).toHaveBeenCalledWith({ x: 40, y: 60 }, expect.any(Number))
  })

  it("never creates a lens from touch", () => {
    const field = fakeField()
    render(<Harness field={field} isEnabled />)

    window.dispatchEvent(pointerEvent("pointermove", { pointerType: "touch", clientX: 40, clientY: 60 }))

    expect(field.movePointer).not.toHaveBeenCalled()
  })

  it("relaxes the lens when the pointer leaves the window", () => {
    const field = fakeField()
    render(<Harness field={field} isEnabled />)

    document.dispatchEvent(pointerEvent("pointerout", { pointerType: "mouse", relatedTarget: null }))

    expect(field.releasePointer).toHaveBeenCalled()
  })

  it("keeps the lens when the pointer moves to another element inside the page", () => {
    const field = fakeField()
    render(<Harness field={field} isEnabled />)

    document.dispatchEvent(pointerEvent("pointerout", { pointerType: "mouse", relatedTarget: element("button") }))

    expect(field.releasePointer).not.toHaveBeenCalled()
  })

  it("stops responding to clicks and pointer moves after unmount", () => {
    const field = fakeField()
    const { unmount } = render(<Harness field={field} isEnabled />)
    unmount()

    clickEvent(element("bare"))
    window.dispatchEvent(pointerEvent("pointermove", { pointerType: "mouse", clientX: 40, clientY: 60 }))

    expect(field.dropMass).not.toHaveBeenCalled()
    expect(field.movePointer).not.toHaveBeenCalled()
  })

  it("drops a mass for a click on empty background", () => {
    const field = fakeField()
    render(<Harness field={field} isEnabled />)

    clickEvent(element("bare"))

    expect(field.dropMass).toHaveBeenCalledWith(POINT, expect.any(Number))
  })

  it("drops nothing for a click on a link", () => {
    const field = fakeField()
    render(<Harness field={field} isEnabled />)

    clickEvent(element("link"))

    expect(field.dropMass).not.toHaveBeenCalled()
  })

  it("leaves the click's default action alone", () => {
    const field = fakeField()
    render(<Harness field={field} isEnabled />)
    const click = new MouseEvent("click", { bubbles: true, cancelable: true, detail: POINTER_CLICK })

    element("bare").dispatchEvent(click)

    expect(click.defaultPrevented).toBe(false)
  })

  it("tells the field about the viewport when the window resizes", () => {
    const field = fakeField()
    render(<Harness field={field} isEnabled />)
    field.resize.mockClear()

    window.dispatchEvent(new Event("resize"))

    expect(field.resize).toHaveBeenCalledOnce()
  })

  it("clears the field and drops no masses when gravity is off", () => {
    const field = fakeField()
    render(<Harness field={field} isEnabled={false} />)

    clickEvent(element("bare"))

    expect(field.clear).toHaveBeenCalled()
    expect(field.dropMass).not.toHaveBeenCalled()
  })

  it("drops no mass when the click is claimed", () => {
    const field = fakeField()
    render(<Harness field={field} isEnabled claimClick={() => true} />)

    clickEvent(element("bare"))

    expect(field.dropMass).not.toHaveBeenCalled()
  })

  it("still offers clicks to claimClick when gravity is off", () => {
    const field = fakeField()
    const claimClick = vi.fn(() => false)
    render(<Harness field={field} isEnabled={false} claimClick={claimClick} />)

    clickEvent(element("bare"))

    expect(claimClick).toHaveBeenCalledWith(POINT)
  })

  it("does not offer clicks on page content to claimClick", () => {
    const field = fakeField()
    const claimClick = vi.fn(() => false)
    render(<Harness field={field} isEnabled claimClick={claimClick} />)

    clickEvent(element("link"))

    expect(claimClick).not.toHaveBeenCalled()
  })

  it("reports how many masses are visible after a drop", () => {
    const field = fakeField()
    field.visibleMasses.mockReturnValue([
      { x: 1, y: 1, strength: 1 },
      { x: 2, y: 2, strength: 1 },
    ])
    const onDrop = vi.fn()
    render(<Harness field={field} isEnabled onDrop={onDrop} />)

    clickEvent(element("bare"))

    expect(onDrop).toHaveBeenCalledWith(2)
  })
})
