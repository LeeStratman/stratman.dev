import { useEffect } from "react"
import { useTopicColors } from "@/components/topic-color-context"
import type { NebulaTint } from "@/lib/sky-palette"

export interface TopicColorSetterProps {
  readonly nebulaTint: NebulaTint
  readonly accentHue: string
}

/**
 * Mounted by each topic route: tints the backdrop's nebulae and sets the UI
 * accent hue for as long as the topic page is shown.
 */
export function TopicColorSetter({ nebulaTint, accentHue }: TopicColorSetterProps) {
  const { setNebulaTint, clearNebulaTint } = useTopicColors()

  useEffect(() => {
    setNebulaTint(nebulaTint)
    return clearNebulaTint
  }, [nebulaTint, setNebulaTint, clearNebulaTint])

  useEffect(() => {
    const root = document.documentElement
    root.style.setProperty("--topic-hue", accentHue)
    root.setAttribute("data-topic-hue", accentHue)

    return () => {
      root.style.removeProperty("--topic-hue")
      root.removeAttribute("data-topic-hue")
    }
  }, [accentHue])

  return null
}
