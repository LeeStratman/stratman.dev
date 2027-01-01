import { useEffect, useRef } from "react"
import type { RefObject } from "react"

export const BIG_BANG_WORD = "bigbang"
export const BIG_BANG_COLLAPSE_MS = 1_200
export const BIG_BANG_EXPAND_MS = 1_500

const COLLAPSED = { transform: "scale(0.01)", opacity: 0.4 }
const EXPANDED = { transform: "scale(1)", opacity: 1 }
const EDITABLE_SELECTOR = 'input, textarea, select, [contenteditable=""], [contenteditable="true"]'
/** Keys pressed on their own while typing capitals; they don't break the word. */
const CASE_KEYS: ReadonlySet<string> = new Set(["Shift", "CapsLock"])

/** Pure: appends a typed letter to a rolling buffer as long as the word; case keys pass through; anything else clears it. */
export function nextKeyBuffer(buffer: string, key: string): string {
  if (CASE_KEYS.has(key)) return buffer
  if (!/^[a-z]$/i.test(key)) return ""
  return (buffer + key.toLowerCase()).slice(-BIG_BANG_WORD.length)
}

function isAbort(error: unknown): boolean {
  return error instanceof DOMException && error.name === "AbortError"
}

function isTypingIntoField(target: EventTarget | null): boolean {
  return target instanceof Element && target.closest(EDITABLE_SELECTOR) !== null
}

/**
 * Collapses the element to a point, calls `atSingularity`, then re-expands it.
 * Each running animation is reported through `track` so the caller can cancel it.
 */
async function collapseAndExpand(element: HTMLElement, atSingularity: () => void, track: (animation: Animation) => void) {
  const collapse = element.animate([EXPANDED, COLLAPSED], {
    duration: BIG_BANG_COLLAPSE_MS,
    easing: "ease-in",
    fill: "forwards",
  })
  track(collapse)
  await collapse.finished
  atSingularity()
  const expand = element.animate([COLLAPSED, EXPANDED], { duration: BIG_BANG_EXPAND_MS, easing: "ease-out" })
  track(expand)
  collapse.cancel()
  await expand.finished
}

/**
 * Typing BIG_BANG_WORD anywhere outside a text field collapses `targetRef`'s
 * element to a point and re-expands it as a new universe. Under reduced
 * motion the new universe appears instantly.
 */
export function useBigBang(
  targetRef: RefObject<HTMLElement | null>,
  options: { readonly isReducedMotion: boolean; readonly onBigBang: () => void; readonly onNewUniverse: () => void },
) {
  const optionsRef = useRef(options)
  const isRunningRef = useRef(false)

  useEffect(() => {
    optionsRef.current = options
  })

  useEffect(() => {
    let buffer = ""
    const running = new Set<Animation>()

    const bang = () => {
      const { isReducedMotion, onBigBang, onNewUniverse } = optionsRef.current
      const element = targetRef.current
      if (isRunningRef.current) return
      onBigBang()
      if (isReducedMotion || !element) {
        onNewUniverse()
        return
      }
      isRunningRef.current = true
      collapseAndExpand(element, onNewUniverse, (animation) => running.add(animation))
        .catch((error: unknown) => {
          // A cancelled animation (unmount) rejects with AbortError — expected; anything else is a real bug.
          if (!isAbort(error)) throw error
        })
        .finally(() => {
          running.clear()
          isRunningRef.current = false
        })
    }

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.ctrlKey || event.metaKey || event.altKey) {
        buffer = ""
        return
      }
      if (isTypingIntoField(event.target)) return
      buffer = nextKeyBuffer(buffer, event.key)
      if (buffer !== BIG_BANG_WORD) return
      buffer = ""
      bang()
    }

    window.addEventListener("keydown", onKeyDown, { passive: true })
    return () => {
      window.removeEventListener("keydown", onKeyDown)
      running.forEach((animation) => animation.cancel())
    }
  }, [targetRef])
}
