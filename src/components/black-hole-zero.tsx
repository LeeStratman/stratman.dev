import { useEffect, useRef } from "react"
import { useBlackHole } from "@/components/black-hole-context"
import type { BlackHole } from "@/lib/gravity-field"

const PHOTON_RING = [
  "0 0 0 0.02em color-mix(in oklab, var(--solar) 85%, white)",
  "0 0.02em 0.06em 0.03em var(--solar)",
  "0 0.05em 0.28em 0.04em color-mix(in oklab, var(--solar) 45%, transparent)",
].join(", ")

/** The disc's place on screen, or null while it has no size (hidden or not laid out yet). */
function measure(disc: Element): BlackHole | null {
  const { left, top, width, height } = disc.getBoundingClientRect()
  if (width === 0) return null
  return { center: { x: left + width / 2, y: top + height / 2 }, radius: width / 2 }
}

function ancestorsOf(element: Element): Element[] {
  const parent = element.parentElement
  return parent ? [parent, ...ancestorsOf(parent)] : []
}

/**
 * Calls `onMove` whenever the element may have moved on screen. Late layout
 * changes (such as fonts loading) resize a box around it, so every ancestor is
 * observed. Returns a stop function.
 */
function watchPosition(element: Element, onMove: () => void): () => void {
  const observer = new ResizeObserver(onMove)
  for (const box of [element, ...ancestorsOf(element)]) observer.observe(box)
  window.addEventListener("scroll", onMove, { passive: true })
  window.addEventListener("resize", onMove)
  return () => {
    observer.disconnect()
    window.removeEventListener("scroll", onMove)
    window.removeEventListener("resize", onMove)
  }
}

/**
 * A zero drawn as a black hole: a black disc and a photon ring, brighter on one
 * side like light swept toward us. Sized from the surrounding text. While it's
 * on the page, the sky's starlight bends around it. Decorative — the page gives
 * screen readers the number.
 */
export function BlackHoleZero() {
  const discRef = useRef<HTMLSpanElement>(null)
  const { report } = useBlackHole()

  useEffect(() => {
    const disc = discRef.current
    if (!disc) return
    const reportPlace = () => report(measure(disc))
    reportPlace()
    const stopWatching = watchPosition(disc, reportPlace)
    return () => {
      stopWatching()
      report(null)
    }
  }, [report])

  return (
    <span
      ref={discRef}
      aria-hidden="true"
      className="inline-block size-[0.76em] shrink-0 rounded-full bg-black"
      style={{ boxShadow: PHOTON_RING }}
    />
  )
}
