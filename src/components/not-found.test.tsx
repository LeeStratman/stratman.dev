// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react"
import { renderToString } from "react-dom/server"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { NotFound } from "@/components/not-found"
import type { ReactNode } from "react"

vi.mock("@tanstack/react-router", () => ({
  Link: ({ to, children }: { to: string; children: ReactNode }) => <a href={to}>{children}</a>,
}))

const site = vi.hoisted(() => ({ current: "main" }))
vi.mock("@/components/header-nav", () => ({ useSite: () => site.current }))

beforeEach(() => {
  site.current = "main"
  vi.stubGlobal("ResizeObserver", class {
    observe() {}
    disconnect() {}
  })
})

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

function linkTarget(name: string) {
  return screen.getByRole("link", { name }).getAttribute("href")
}

describe("NotFound", () => {
  it("says plainly that the page wasn't found", () => {
    render(<NotFound />)

    expect(screen.getByText("Page not found")).toBeTruthy()
  })

  it("gives screen readers the whole number and hides the drawn one", () => {
    const { container } = render(<NotFound />)

    const digits = container.querySelector("main p")
    digits?.querySelectorAll("[aria-hidden]").forEach((hidden) => hidden.remove())
    expect(digits?.textContent).toBe("404")
  })

  it("is complete in the server render", () => {
    const html = renderToString(<NotFound />)

    expect(html).toContain("event horizon")
    expect(html).toContain("Go home")
  })

  it.each([
    ["main", "/"],
    ["writing", "/writing"],
  ])("sends home to the right page on the %s site", (current, home) => {
    site.current = current

    render(<NotFound />)

    expect(linkTarget("Go home")).toBe(home)
  })

  it("offers an extra way back when given one", () => {
    render(<NotFound backTo={{ to: "/play", label: "Back to Play" }} />)

    expect(linkTarget("Back to Play")).toBe("/play")
    expect(linkTarget("Go home")).toBe("/")
  })
})
