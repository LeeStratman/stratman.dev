// @vitest-environment jsdom
import { cleanup, render } from "@testing-library/react"
import { afterEach, describe, expect, it } from "vitest"
import { TopicColorProvider, useTopicColors } from "@/components/topic-color-context"
import { TopicColorSetter } from "@/components/topic-color-setter"
import { topicColors } from "@/lib/topic-colors"
import type { NebulaTint } from "@/lib/sky-palette"

const PHYSICS = topicColors.physics
const AI = topicColors.ai

/** Records every nebula tint the backdrop would have rendered with. */
function TintRecorder({ seen }: { seen: (NebulaTint | null)[] }) {
  seen.push(useTopicColors().nebulaTint)
  return null
}

function topicPage(topic: typeof PHYSICS, key: string, seen: (NebulaTint | null)[]) {
  return (
    <TopicColorProvider>
      <TopicColorSetter key={key} nebulaTint={topic.nebulaTint} accentHue={topic.accentHue} />
      <TintRecorder seen={seen} />
    </TopicColorProvider>
  )
}

function nonTopicPage(seen: (NebulaTint | null)[]) {
  return (
    <TopicColorProvider>
      <TintRecorder seen={seen} />
    </TopicColorProvider>
  )
}

afterEach(cleanup)

describe("TopicColorSetter", () => {
  it("tints the backdrop with the topic's nebula tint", () => {
    const seen: (NebulaTint | null)[] = []

    render(topicPage(PHYSICS, "physics", seen))

    expect(seen.at(-1)).toBe(PHYSICS.nebulaTint)
  })

  it("sets the topic accent hue on the document", () => {
    render(topicPage(PHYSICS, "physics", []))

    expect(document.documentElement.style.getPropertyValue("--topic-hue")).toBe(PHYSICS.accentHue)
  })

  it("returns to the default palette when leaving a topic page", () => {
    const seen: (NebulaTint | null)[] = []
    const { rerender } = render(topicPage(PHYSICS, "physics", seen))

    rerender(nonTopicPage(seen))

    expect(seen.at(-1)).toBeNull()
    expect(document.documentElement.hasAttribute("data-topic-hue")).toBe(false)
  })

  it("never shows the default palette when moving straight between topics", () => {
    const seen: (NebulaTint | null)[] = []
    const { rerender } = render(topicPage(PHYSICS, "physics", seen))
    const firstTopicRender = seen.indexOf(PHYSICS.nebulaTint)

    rerender(topicPage(AI, "ai", seen))

    expect(seen.slice(firstTopicRender)).not.toContain(null)
    expect(seen.at(-1)).toBe(AI.nebulaTint)
  })
})
