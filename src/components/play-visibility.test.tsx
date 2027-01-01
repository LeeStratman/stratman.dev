// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import type { ReactNode } from "react"
import type * as Router from "@tanstack/react-router"
import type * as Catalog from "@/lib/strattyverse"

const session = vi.hoisted(() => ({ user: null as { id: string } | null }))

vi.mock("@tanstack/react-router", async (importOriginal) => ({
  ...(await importOriginal<typeof Router>()),
  Link: ({ to, children }: { to: string; children: ReactNode }) => <a href={to}>{children}</a>,
  useRouterState: () => "/",
  useRouteContext: () => "main",
}))

vi.mock("@hexclave/tanstack-start", () => ({
  UserButton: () => null,
  useHexclaveApp: () => ({}),
  useUser: () => session.user,
}))

const noop = () => {}

/** Renders everything that can link to Play or offer Sign up, with or without games in the catalog. */
async function renderEntryPoints({ withGames }: { withGames: boolean }) {
  vi.doMock("@/lib/strattyverse", async (importOriginal) => {
    if (withGames) return (await import("@/test/fixture-catalog")).mockCatalog()
    return { ...(await importOriginal<typeof Catalog>()), services: [], hasGames: false }
  })
  const { DesktopNav } = await import("@/components/desktop-nav")
  const { MobileNav } = await import("@/components/mobile-nav")
  const { DesktopAuthControls } = await import("@/components/auth-controls")
  const { FeaturedProjects } = await import("@/components/featured-projects")
  render(
    <>
      <DesktopNav />
      <DesktopAuthControls />
      <MobileNav onNavigate={noop} />
      <FeaturedProjects />
    </>,
  )
}

function playLinks() {
  return screen.queryAllByRole("link").filter((link) => link.getAttribute("href")?.startsWith("/play"))
}

beforeEach(() => {
  vi.resetModules()
  session.user = null
})

afterEach(() => {
  cleanup()
  vi.doUnmock("@/lib/strattyverse")
})

describe("before the first game", () => {
  it("shows visitors no link to Play", async () => {
    await renderEntryPoints({ withGames: false })
    expect(playLinks()).toEqual([])
  })

  it("offers Sign in but not Sign up", async () => {
    await renderEntryPoints({ withGames: false })
    expect(screen.queryByRole("button", { name: "Sign up" })).toBeNull()
    expect(screen.getAllByRole("button", { name: "Sign in" })).toHaveLength(2)
  })

  it("still links signed-in members to Play", async () => {
    session.user = { id: "member-1" }
    await renderEntryPoints({ withGames: false })
    expect(screen.getAllByRole("link", { name: "Play" })).toHaveLength(2)
  })
})

describe("once there is a game", () => {
  it("links visitors to Play and offers Sign up", async () => {
    await renderEntryPoints({ withGames: true })
    expect(playLinks().length).toBeGreaterThan(0)
    expect(screen.getAllByRole("button", { name: "Sign up" })).toHaveLength(2)
  })
})
