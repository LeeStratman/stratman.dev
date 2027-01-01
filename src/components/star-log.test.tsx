// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react"
import { afterEach, describe, expect, it, vi } from "vitest"
import { DiscoveryProvider } from "@/components/discovery-context"
import { StarLog } from "@/components/star-log"
import { DISCOVERIES, serializeProgress } from "@/lib/discoveries"
import type { DeviceStorage } from "@/lib/device-storage"
import type { DiscoveryId } from "@/lib/discoveries"

vi.mock("sonner", () => ({ toast: vi.fn() }))

const ALL_IDS = DISCOVERIES.map((d) => d.id)
const BIG_BANG = DISCOVERIES.find((d) => d.id === "big-bang")!
const WISH_GRANTED = DISCOVERIES.find((d) => d.id === "wish-granted")!

function savedWith(ids: readonly DiscoveryId[]): DeviceStorage {
  const saved = serializeProgress({ found: new Set(ids) })
  return { read: () => saved, write: () => {} }
}

function renderStarLog(ids: readonly DiscoveryId[]) {
  return render(
    <DiscoveryProvider storage={savedWith(ids)}>
      <StarLog />
    </DiscoveryProvider>,
  )
}

function starLogButton(): HTMLElement {
  return screen.getByRole("button", { name: /star log/i })
}

function openStarLog() {
  fireEvent.click(starLogButton())
}

afterEach(cleanup)

describe("StarLog", () => {
  it("leaves no trace before the first discovery", () => {
    renderStarLog([])

    expect(screen.queryByRole("button", { name: /star log/i })).toBeNull()
  })

  it("appears once something has been discovered", () => {
    renderStarLog(["big-bang"])

    expect(starLogButton()).toBeTruthy()
  })

  it("keeps the decorative sparkle out of the button's accessible name", () => {
    renderStarLog(["big-bang"])

    expect(screen.getByRole("button", { name: "Star Log" })).toBeTruthy()
  })

  it("lists all six with the found count", () => {
    renderStarLog(["big-bang"])

    openStarLog()

    expect(screen.getAllByRole("listitem")).toHaveLength(6)
    expect(screen.getByRole("heading", { name: "Star Log — 1 of 6 found" })).toBeTruthy()
  })

  it("shows a found discovery's name and fact", () => {
    renderStarLog(["big-bang"])

    openStarLog()

    expect(screen.getByText(BIG_BANG.name)).toBeTruthy()
    expect(screen.getByText(BIG_BANG.fact)).toBeTruthy()
  })

  it("hides an undiscovered one behind ??? and a hint", () => {
    renderStarLog(["big-bang"])

    openStarLog()

    expect(screen.getAllByText("Undiscovered")).toHaveLength(5)
    expect(screen.getByText(WISH_GRANTED.hint)).toBeTruthy()
    expect(screen.queryByText(WISH_GRANTED.fact)).toBeNull()
  })

  it("celebrates finding all six", () => {
    renderStarLog(ALL_IDS)

    openStarLog()

    expect(screen.getByText(/all six found/i)).toBeTruthy()
  })

  it("closes on Escape and returns focus to the Star Log button", async () => {
    renderStarLog(["big-bang"])
    starLogButton().focus()
    openStarLog()

    fireEvent.keyDown(screen.getByRole("dialog"), { key: "Escape" })

    expect(screen.queryByRole("dialog")).toBeNull()
    // Radix restores focus after the dialog unmounts, on a later tick.
    await vi.waitFor(() => expect(document.activeElement).toBe(starLogButton()))
  })
})
