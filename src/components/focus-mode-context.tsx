import { createContext, useCallback, useContext, useLayoutEffect, useMemo, useRef, useState } from "react"
import type { ReactNode } from "react"
import { deviceStorage } from "@/lib/device-storage"
import type { DeviceStorage } from "@/lib/device-storage"

/** Saved as "on" or "off". Anything else, or nothing, counts as off. */
export const FOCUS_STORAGE_KEY = "focus-mode"
const ON = "on"
const OFF = "off"

export interface FocusModeContextValue {
  /** The reader's saved choice. Off during the server render. */
  readonly isOn: boolean
  /** On, and an article is open: the sky holds still and the article gets its backing. */
  readonly isInEffect: boolean
  /** Turns focus mode on or off and saves the choice. */
  setOn: (isOn: boolean) => void
}

interface FocusModeContextInternal extends FocusModeContextValue {
  /** Marks an article as open; the returned function marks it closed. */
  openArticle: () => () => void
}

function ignore() {}

const FocusModeContext = createContext<FocusModeContextInternal>({
  isOn: false,
  isInEffect: false,
  setOn: ignore,
  openArticle: () => ignore,
})

/**
 * Holds the reader's focus mode choice and whether an article is open. The
 * choice is browser-only, so the server render starts off; it loads in a layout
 * effect, before the first paint and before the client-only sky draws a frame.
 */
export function FocusModeProvider({ children, storage }: { children: ReactNode; storage?: DeviceStorage }) {
  const storageRef = useRef<DeviceStorage | null>(storage ?? null)
  const [isOn, setIsOn] = useState(false)
  // A count, not a flag, so one article closing can't switch focus off for another that's open.
  const [openArticles, setOpenArticles] = useState(0)

  const savedStorage = useCallback((): DeviceStorage => {
    storageRef.current ??= deviceStorage(FOCUS_STORAGE_KEY)
    return storageRef.current
  }, [])

  useLayoutEffect(() => setIsOn(savedStorage().read() === ON), [savedStorage])

  const setOn = useCallback(
    (next: boolean) => {
      setIsOn(next)
      savedStorage().write(next ? ON : OFF)
    },
    [savedStorage],
  )

  const openArticle = useCallback(() => {
    setOpenArticles((count) => count + 1)
    return () => setOpenArticles((count) => count - 1)
  }, [])

  const isInEffect = isOn && openArticles > 0
  const value = useMemo(
    () => ({ isOn, isInEffect, setOn, openArticle }),
    [isOn, isInEffect, setOn, openArticle],
  )
  return <FocusModeContext.Provider value={value}>{children}</FocusModeContext.Provider>
}

export function useFocusMode(): FocusModeContextValue {
  return useContext(FocusModeContext)
}

/**
 * Called by the article page: marks an article as open while the page is
 * mounted, and returns whether focus mode is in effect, for the backing.
 */
export function useFocusArea(): boolean {
  const { openArticle, isInEffect } = useContext(FocusModeContext)
  useLayoutEffect(openArticle, [openArticle])
  return isInEffect
}
