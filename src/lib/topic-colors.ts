import type { NebulaTint } from "@/lib/sky-palette"

export type TopicSlug =
  | "software"
  | "physics"
  | "algorithms"
  | "ai"

export interface TopicColorConfig {
  label: string
  accentHue: string
  nebulaTint: NebulaTint
}

export const topicColors: Record<TopicSlug, TopicColorConfig> = {
  software: {
    label: "Software",
    accentHue: "200",
    nebulaTint: { primary: [40, 150, 220], secondary: [60, 180, 230] },
  },
  physics: {
    label: "Physics",
    accentHue: "280",
    nebulaTint: { primary: [147, 51, 234], secondary: [124, 58, 237] },
  },
  algorithms: {
    label: "Algorithms",
    accentHue: "140",
    nebulaTint: { primary: [51, 200, 100], secondary: [80, 220, 130] },
  },
  ai: {
    label: "AI",
    accentHue: "300",
    nebulaTint: { primary: [180, 60, 220], secondary: [160, 80, 240] },
  },
}

export function getTopicColor(slug: string): TopicColorConfig | undefined {
  return topicColors[slug as TopicSlug]
}
