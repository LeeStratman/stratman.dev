import { describe, expect, it } from "vitest"
import { hasAccountControls, isWritingActive, isSectionActive } from "@/components/header-nav"
import { HUB_PATH, routerPath } from "@/lib/site-hosts"

// The header reads the router's path, which for a page the host doesn't serve
// is `routerPath(kind, requested)`, not the requested path itself.

describe("isSectionActive", () => {
  it.each([
    ["/blog", "/blog"],
    ["/blog/example-article", "/blog"],
    ["/writing/physics", "/writing"],
    ["/projects/flickstack", "/projects"],
  ] as const)("marks %s active under %s", (pathname, section) => {
    expect(isSectionActive(pathname, section)).toBe(true)
  })

  it("ignores letter case, as the router does when matching", () => {
    expect(isSectionActive("/BLOG/Example-Article", "/blog")).toBe(true)
  })

  it.each([
    ["main", "/blog/example-article", "/blog"],
    ["main", "/writing/ai", "/writing"],
    ["writing", "/play", "/play"],
  ] as const)("leaves the tab inactive on the %s host's not-found page for %s", (kind, requested, section) => {
    expect(isSectionActive(routerPath(kind, requested), section)).toBe(false)
  })

  it.each(["/blog", "/play"] as const)("leaves %s inactive on the hub home", (section) => {
    expect(isSectionActive(routerPath("writing", "/"), section)).toBe(false)
  })

  it("matches whole segments, so /blogroll is not in the Blog section", () => {
    expect(isSectionActive("/blogroll", "/blog")).toBe(false)
  })
})

describe("isWritingActive", () => {
  it.each([HUB_PATH, routerPath("writing", "/"), "/blog/example-article", "/writing/physics", routerPath("writing", "/physics")])(
    "lights the Writing tab on %s",
    (pathname) => {
      expect(isWritingActive(pathname)).toBe(true)
    },
  )

  it.each(["/", "/about", "/play"])("leaves the Writing tab dark on %s", (pathname) => {
    expect(isWritingActive(pathname)).toBe(false)
  })

  it.each([
    ["main", "/blog/example-article"],
    ["main", "/writing/ai"],
    ["main", "/ai"],
    ["writing", "/blog-archive"],
  ] as const)("leaves the Writing tab dark on the %s host's not-found page for %s", (kind, requested) => {
    expect(isWritingActive(routerPath(kind, requested))).toBe(false)
  })
})

describe("hasAccountControls", () => {
  it("hides account controls on the writing host", () => {
    expect(hasAccountControls("writing")).toBe(false)
  })

  it.each(["main", "other"] as const)("shows account controls on the %s host", (kind) => {
    expect(hasAccountControls(kind)).toBe(true)
  })
})

