import { createContext, useContext, useState } from "react"
import type { ReactNode } from "react"
import type { BlackHole } from "@/lib/gravity-field"

export type BlackHoleListener = (blackHole: BlackHole | null) => void

export interface BlackHoleContextValue {
  /** Tells the sky where the black hole is; null when there is none. */
  readonly report: (blackHole: BlackHole | null) => void
  /** Calls the listener now with the latest place, then on every change. Returns unsubscribe. */
  readonly subscribe: (listener: BlackHoleListener) => () => void
}

function ignore() {}

const BlackHoleContext = createContext<BlackHoleContextValue>({
  report: ignore,
  subscribe: (listener) => {
    listener(null)
    return ignore
  },
})

function createBlackHoleChannel(): BlackHoleContextValue {
  let latest: BlackHole | null = null
  const listeners = new Set<BlackHoleListener>()
  return {
    report(blackHole) {
      latest = blackHole
      listeners.forEach((listener) => listener(blackHole))
    },
    subscribe(listener) {
      listeners.add(listener)
      listener(latest)
      return () => {
        listeners.delete(listener)
      }
    },
  }
}

/**
 * Carries the black hole's place from the page that shows it to the sky that
 * bends around it. The value never changes identity, so a place reported on
 * every scroll re-renders nothing; the latest is kept for a sky that starts late.
 */
export function BlackHoleProvider({ children }: { children: ReactNode }) {
  const [channel] = useState(createBlackHoleChannel)
  return <BlackHoleContext.Provider value={channel}>{children}</BlackHoleContext.Provider>
}

export function useBlackHole(): BlackHoleContextValue {
  return useContext(BlackHoleContext)
}
