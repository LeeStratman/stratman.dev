import { useEffect, useRef } from "react"
import type { GravityField, Point } from "@/lib/gravity-field"

export interface ClickFacts {
  readonly target: EventTarget | null
  readonly point: Point
  /** Click count; 0 when the click was keyboard-activated. */
  readonly detail: number
}

// A click inside any of these belongs to the page, not the sky.
const INTERACTIVE_SELECTOR = [
  "a[href]",
  "button",
  "input",
  "select",
  "textarea",
  "label",
  "summary",
  '[role="button"]',
  '[role="link"]',
  '[role="slider"]',
  '[role="tab"]',
  '[role="menuitem"]',
  '[role="option"]',
  '[role="dialog"]',
  '[tabindex]:not([tabindex="-1"])',
  '[contenteditable=""]',
  '[contenteditable="true"]',
].join(", ")

const MEDIA_SELECTOR = "img, picture, svg, video, canvas, iframe"

// Every shadcn/Radix primitive (dialog overlays, sliders, cards…) carries a
// data-slot marker; clicks inside one belong to that UI even when it's a plain div.
const UI_PRIMITIVE_SELECTOR = "[data-slot]"

/** How far outside a glyph's box a click still counts as "on the text". */
const GLYPH_TOLERANCE_PX = 2

interface Caret {
  readonly node: Node
  readonly offset: number
}

/** The text position under a point, via the standard API or WebKit's older one. */
function caretAt(doc: Document, { x, y }: Point): Caret | null {
  if (typeof doc.caretPositionFromPoint === "function") {
    const position = doc.caretPositionFromPoint(x, y)
    return position ? { node: position.offsetNode, offset: position.offset } : null
  }
  if (typeof doc.caretRangeFromPoint === "function") {
    const range = doc.caretRangeFromPoint(x, y)
    return range ? { node: range.startContainer, offset: range.startOffset } : null
  }
  return null
}

function glyphContains(doc: Document, node: Node, start: number, { x, y }: Point): boolean {
  const range = doc.createRange()
  range.setStart(node, start)
  range.setEnd(node, start + 1)
  return Array.from(range.getClientRects()).some(
    (rect) =>
      x >= rect.left - GLYPH_TOLERANCE_PX &&
      x <= rect.right + GLYPH_TOLERANCE_PX &&
      y >= rect.top - GLYPH_TOLERANCE_PX &&
      y <= rect.bottom + GLYPH_TOLERANCE_PX,
  )
}

/**
 * True when a character is drawn under the point. The caret can land on
 * either side of the nearest character, so both neighbors are checked; a
 * click in a line's empty margin finds a caret but no glyph box around it.
 */
function isOverText(doc: Document, point: Point): boolean {
  const caret = caretAt(doc, point)
  if (caret?.node.nodeType !== Node.TEXT_NODE) return false
  const length = caret.node.textContent?.length ?? 0
  return [caret.offset - 1, caret.offset].some(
    (start) => start >= 0 && start < length && glyphContains(doc, caret.node, start, point),
  )
}

/**
 * A pointer cursor on the target or any ancestor marks script-driven click
 * targets (e.g. cards) that aren't links or buttons. Ancestors are walked
 * because not every environment reports the inherited cursor on descendants.
 */
function hasPointerCursor(target: Element, doc: Document): boolean {
  const view = doc.defaultView
  for (let el: Element | null = target; el && el !== doc.body; el = el.parentElement) {
    if (view?.getComputedStyle(el).cursor === "pointer") return true
  }
  return false
}

function looksClickable(target: Element, doc: Document): boolean {
  return (
    target.closest(INTERACTIVE_SELECTOR) !== null ||
    target.closest(MEDIA_SELECTOR) !== null ||
    target.closest(UI_PRIMITIVE_SELECTOR) !== null ||
    hasPointerCursor(target, doc)
  )
}

/**
 * True only for a pointer click on bare background: nothing interactive or
 * media at or above the target, no pointer cursor, nothing selected, and no
 * text drawn under the click point.
 */
export function isEmptyBackground(facts: ClickFacts, doc: Document): boolean {
  if (facts.detail === 0) return false
  if (!(facts.target instanceof Element)) return false
  if (looksClickable(facts.target, doc)) return false
  if (doc.getSelection()?.isCollapsed === false) return false
  return !isOverText(doc, facts.point)
}

function readViewport() {
  return { width: window.innerWidth, height: window.innerHeight }
}

export interface GravityInputOptions {
  /** Off (reduced motion) → no lens and no masses; claimable clicks still arrive. */
  readonly isGravityEnabled: boolean
  /** Runs for every empty-background click, gravity on or off; return true to claim it (no mass). */
  readonly claimClick?: (point: Point) => boolean
  /** Called after a mass drops, with how many masses are now visible. */
  readonly onDrop?: (visibleCount: number) => void
}

/** Pointer, leave, and resize listeners that drive the lens and keep the field sized. Returns a detach function. */
function attachGravityListeners(field: GravityField): () => void {
  const onPointerMove = (event: PointerEvent) => {
    if (event.pointerType === "touch") return
    field.movePointer({ x: event.clientX, y: event.clientY }, event.timeStamp)
  }
  const onPointerOut = (event: PointerEvent) => {
    if (event.relatedTarget === null) field.releasePointer(event.timeStamp)
  }
  const onBlur = () => field.releasePointer(performance.now())
  const onResize = () => field.resize(readViewport())

  onResize()
  window.addEventListener("pointermove", onPointerMove, { passive: true })
  document.addEventListener("pointerout", onPointerOut, { passive: true })
  window.addEventListener("blur", onBlur)
  window.addEventListener("resize", onResize)
  return () => {
    window.removeEventListener("pointermove", onPointerMove)
    document.removeEventListener("pointerout", onPointerOut)
    window.removeEventListener("blur", onBlur)
    window.removeEventListener("resize", onResize)
  }
}

/**
 * Feeds page-wide pointer input into the gravity field. Every listener only
 * reads its event — none prevents defaults or stops propagation — so links,
 * selection, scrolling, and focus behave exactly as before. With gravity off
 * the field is cleared, but empty-background clicks still reach `claimClick`.
 */
export function useGravityInput(field: GravityField, { isGravityEnabled, claimClick, onDrop }: GravityInputOptions) {
  const callbacksRef = useRef({ claimClick, onDrop })

  useEffect(() => {
    callbacksRef.current = { claimClick, onDrop }
  })

  useEffect(() => {
    if (!isGravityEnabled) field.clear()
    const detachGravity = isGravityEnabled ? attachGravityListeners(field) : () => {}

    // Capture phase so a page handler's stopPropagation can't hide an empty-background click.
    const onClick = (event: MouseEvent) => {
      const point = { x: event.clientX, y: event.clientY }
      if (!isEmptyBackground({ target: event.target, point, detail: event.detail }, document)) return
      const { claimClick: claim, onDrop: dropped } = callbacksRef.current
      if (claim?.(point) || !isGravityEnabled) return
      field.dropMass(point, event.timeStamp)
      dropped?.(field.visibleMasses(event.timeStamp).length)
    }
    window.addEventListener("click", onClick, { capture: true, passive: true })
    return () => {
      detachGravity()
      window.removeEventListener("click", onClick, { capture: true })
    }
  }, [field, isGravityEnabled])
}
