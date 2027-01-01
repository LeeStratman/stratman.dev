// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react"
import { afterEach, describe, expect, it } from "vitest"
import { FocusToggle } from "@/components/article/focus-toggle"
import { FocusModeProvider, useFocusArea, useFocusMode } from "@/components/focus-mode-context"
import type { DeviceStorage } from "@/lib/device-storage"

function memoryStorage(initial: string | null = null): DeviceStorage & { saved: () => string | null } {
  let value = initial
  return {
    read: () => value,
    write: (next) => {
      value = next
    },
    saved: () => value,
  }
}

/** Stands in for an article page: marks an article open while mounted. */
function ArticleArea({ label = "article" }: { label?: string }) {
  const isFocused = useFocusArea()
  return <output aria-label={label}>{isFocused ? "focused" : "plain"}</output>
}

/** Stands in for the sky, which reads whether focus is in effect. */
function SkyState() {
  return <output aria-label="sky">{useFocusMode().isInEffect ? "still" : "moving"}</output>
}

function toggle() {
  return screen.getByRole("button", { name: "Focus mode" })
}

afterEach(cleanup)

describe("FocusModeProvider", () => {
  it("starts with the saved choice", () => {
    render(
      <FocusModeProvider storage={memoryStorage("on")}>
        <FocusToggle />
      </FocusModeProvider>,
    )

    expect(toggle().getAttribute("aria-pressed")).toBe("true")
  })

  it("treats an unrecognized saved value as off", () => {
    render(
      <FocusModeProvider storage={memoryStorage("yes")}>
        <FocusToggle />
      </FocusModeProvider>,
    )

    expect(toggle().getAttribute("aria-pressed")).toBe("false")
  })

  it("saves the choice when the toggle is pressed", () => {
    const storage = memoryStorage()
    render(
      <FocusModeProvider storage={storage}>
        <FocusToggle />
      </FocusModeProvider>,
    )

    fireEvent.click(toggle())
    expect(storage.saved()).toBe("on")

    fireEvent.click(toggle())
    expect(storage.saved()).toBe("off")
  })

  it("is in effect only while an article is open", () => {
    const { rerender } = render(
      <FocusModeProvider storage={memoryStorage("on")}>
        <SkyState />
        <ArticleArea />
      </FocusModeProvider>,
    )
    expect(screen.getByLabelText("sky").textContent).toBe("still")
    expect(screen.getByLabelText("article").textContent).toBe("focused")

    rerender(
      <FocusModeProvider storage={memoryStorage("on")}>
        <SkyState />
      </FocusModeProvider>,
    )
    expect(screen.getByLabelText("sky").textContent).toBe("moving")
  })

  it("is not in effect on an article while the choice is off", () => {
    render(
      <FocusModeProvider storage={memoryStorage("off")}>
        <SkyState />
        <ArticleArea />
      </FocusModeProvider>,
    )

    expect(screen.getByLabelText("sky").textContent).toBe("moving")
    expect(screen.getByLabelText("article").textContent).toBe("plain")
  })

  it("stays in effect when one article closes while another is still open", () => {
    const storage = memoryStorage("on")
    const { rerender } = render(
      <FocusModeProvider storage={storage}>
        <SkyState />
        <ArticleArea key="leaving" label="leaving" />
        <ArticleArea key="arriving" label="arriving" />
      </FocusModeProvider>,
    )

    rerender(
      <FocusModeProvider storage={storage}>
        <SkyState />
        <ArticleArea key="arriving" label="arriving" />
      </FocusModeProvider>,
    )

    expect(screen.getByLabelText("sky").textContent).toBe("still")
  })

  it("starts and stops focus on an open article when toggled", () => {
    render(
      <FocusModeProvider storage={memoryStorage()}>
        <SkyState />
        <ArticleArea />
        <FocusToggle />
      </FocusModeProvider>,
    )
    expect(screen.getByLabelText("sky").textContent).toBe("moving")

    fireEvent.click(toggle())
    expect(screen.getByLabelText("sky").textContent).toBe("still")
    expect(screen.getByLabelText("article").textContent).toBe("focused")

    fireEvent.click(toggle())
    expect(screen.getByLabelText("sky").textContent).toBe("moving")
  })
})
