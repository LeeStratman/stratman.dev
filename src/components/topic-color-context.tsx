import { createContext, useCallback, useContext, useMemo, useState } from "react"
import type { ReactNode } from "react"
import type { NebulaTint } from "@/lib/sky-palette"

export interface TopicColorContextValue {
  readonly nebulaTint: NebulaTint | null
  setNebulaTint: (tint: NebulaTint) => void
  clearNebulaTint: () => void
}

function ignore() {}

const TopicColorContext = createContext<TopicColorContextValue>({
  nebulaTint: null,
  setNebulaTint: ignore,
  clearNebulaTint: ignore,
})

export function TopicColorProvider({ children }: { children: ReactNode }) {
  const [nebulaTint, setNebulaTint] = useState<NebulaTint | null>(null)
  const clearNebulaTint = useCallback(() => setNebulaTint(null), [])
  const value = useMemo(
    () => ({ nebulaTint, setNebulaTint, clearNebulaTint }),
    [nebulaTint, clearNebulaTint],
  )

  return <TopicColorContext.Provider value={value}>{children}</TopicColorContext.Provider>
}

export function useTopicColors(): TopicColorContextValue {
  return useContext(TopicColorContext)
}
