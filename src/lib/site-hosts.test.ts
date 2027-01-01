import { describe, expect, it } from "vitest"
import {
  HUB_PATH,
  articlePath,
  WRITING_ORIGIN,
  MAIN_ORIGIN,
  classifyHost,
  isServedOn,
  pathOwner,
  publicLocation,
  requestHost,
  routerPath,
  servingOrigin,
  siteHome,
  siteOf,
  toPublicUrl,
  toRouterUrl,
} from "@/lib/site-hosts"

const PREVIEW_HOST = "stratman-dev-git-feature-lee.vercel.app"

describe("classifyHost", () => {
  it.each([
    ["stratman.dev", "main"],
    ["www.stratman.dev", "main"],
    ["writing.stratman.dev", "writing"],
    [PREVIEW_HOST, "other"],
    ["localhost:3000", "other"],
  ] as const)("classifies %s as %s", (host, kind) => {
    expect(classifyHost(host)).toBe(kind)
  })

  it("ignores letter case and port", () => {
    expect(classifyHost("WRITING.Stratman.DEV:443")).toBe("writing")
  })

  it.each([
    ["stratman.dev.", "main"],
    ["writing.stratman.dev.:443", "writing"],
  ] as const)("treats the fully qualified %s like its plain form (%s)", (host, kind) => {
    expect(classifyHost(host)).toBe(kind)
  })

  it("treats look-alike hosts as other", () => {
    expect(classifyHost("writing.stratman.dev.evil.example")).toBe("other")
  })

  it("treats an empty host as other", () => {
    expect(classifyHost("")).toBe("other")
  })
})

function requestTo(url: string, host?: string): Request {
  return new Request(url, host ? { headers: { host } } : undefined)
}

describe("requestHost", () => {
  it("prefers the raw Host header over a host the server rewrote in the URL", () => {
    expect(requestHost(requestTo("http://_invalid_/llms.txt", "stratman.dev."))).toBe("stratman.dev.")
  })

  it("falls back to the URL's host when there is no Host header", () => {
    expect(requestHost(requestTo("http://localhost:3000/llms.txt"))).toBe("localhost:3000")
  })
})

describe("servingOrigin", () => {
  it("uses the fixed https origin on the writing host even when the request arrives over http", () => {
    expect(servingOrigin(requestTo("http://writing.stratman.dev/llms.txt"))).toBe(WRITING_ORIGIN)
  })

  it("uses the fixed https origin on the main host", () => {
    expect(servingOrigin(requestTo("http://www.stratman.dev/"))).toBe(MAIN_ORIGIN)
  })

  it("recognizes a trailing-dot writing host from the Host header", () => {
    expect(servingOrigin(requestTo("http://_invalid_/llms.txt", "writing.stratman.dev."))).toBe(WRITING_ORIGIN)
  })

  it("uses the request's own origin on a preview deployment", () => {
    expect(servingOrigin(requestTo(`https://${PREVIEW_HOST}/llms.txt`))).toBe(`https://${PREVIEW_HOST}`)
  })

  it("keeps the port on localhost", () => {
    expect(servingOrigin(requestTo("http://localhost:3000/llms.txt"))).toBe("http://localhost:3000")
  })
})

describe("pathOwner", () => {
  it.each([
    "/articles",
    "/articles/example-article",
    "/blog/example-article",
    "/writing/software",
    "/ai",
    "/physics/",
    "/llms.txt",
    "/llms-full.txt",
    HUB_PATH,
  ])("gives %s to the writing host", (pathname) => {
    expect(pathOwner(pathname)).toBe("writing")
  })

  it.each(["/", "/about", "/projects", "/play", "/play/some-game", "/handler/sign-in"])(
    "gives %s to the main host",
    (pathname) => {
      expect(pathOwner(pathname)).toBe("main")
    },
  )

  it.each(["/offline", "/blog", "/blog/", "/explore/ai", "/explore/unknown"])("shares %s between both hosts", (pathname) => {
    expect(pathOwner(pathname)).toBe("both")
  })

  it.each(["/aim", "/ai/extra", "/explorer"])("does not treat %s as a topic page", (pathname) => {
    expect(pathOwner(pathname)).not.toBe("writing")
  })

  it.each(["/blogroll", "/articlesx", "/explorer", "/llms.txt.bak", "/learning"])("matches whole segments, so %s stays main", (pathname) => {
    expect(pathOwner(pathname)).toBe("main")
  })

  it("ignores letter case, as the router does when matching", () => {
    expect(pathOwner("/BLOG/Example-Article")).toBe("writing")
  })
})

describe("isServedOn", () => {
  it.each([
    ["writing", "/articles/example-article", true],
    ["main", "/articles/example-article", false],
    ["writing", "/blog/example-article", true],
    ["writing", "/about", false],
    ["main", "/blog", true],
    ["main", "/blog/example-article", false],
    ["main", "/resume", true],
    ["writing", "/", true],
    ["main", "/physics", false],
    ["writing", "/physics", true],
    ["writing", "/writing/physics", false],
    ["main", "/writing/physics", false],
    ["main", "/explore/physics", true],
    ["writing", "/explore/physics", true],
    ["main", "/play", true],
    ["main", "/offline", true],
    ["writing", "/offline", true],
  ] as const)("on the %s host, %s served is %s", (kind, pathname, served) => {
    expect(isServedOn(kind, pathname)).toBe(served)
  })

  it.each(["/blog", "/about", "/play", "/llms.txt"])("serves %s on previews and localhost", (pathname) => {
    expect(isServedOn("other", pathname)).toBe(true)
  })
})

describe("routerPath", () => {
  it("keeps a path the host serves", () => {
    expect(routerPath("writing", "/blog/example-article")).toBe("/blog/example-article")
  })

  it.each([
    ["main", "/blog/example-article"],
    ["writing", "/play"],
  ] as const)("moves %s-host %s to a path no route matches", (kind, pathname) => {
    const routed = routerPath(kind, pathname)
    expect(routed).not.toBe(pathname)
    expect(routed.endsWith(pathname)).toBe(true)
  })

  it("keeps every path on previews and localhost", () => {
    expect(routerPath("other", "/blog")).toBe("/blog")
  })

  it("routes the writing host's root to the hub", () => {
    expect(routerPath("writing", "/")).toBe(HUB_PATH)
  })

  it("keeps the main host's root on the homepage", () => {
    expect(routerPath("main", "/")).toBe("/")
  })

  it.each([
    ["main", HUB_PATH],
    ["writing", HUB_PATH],
    ["writing", "/Writing"],
  ] as const)("refuses the hub's own path on the %s host (%s)", (kind, pathname) => {
    expect(routerPath(kind, pathname)).not.toBe(pathname)
  })

  it("serves the hub at its own path on previews and localhost", () => {
    expect(routerPath("other", HUB_PATH)).toBe(HUB_PATH)
  })

  it.each([
    ["/ai", "/writing/ai"],
    ["/AI", "/writing/AI"],
    ["/physics/", "/writing/physics/"],
  ])("routes the writing host's topic path %s to %s", (pathname, routed) => {
    expect(routerPath("writing", pathname)).toBe(routed)
  })

  it.each([
    ["main", "/ai"],
    ["main", "/writing/ai"],
    ["writing", "/writing/ai"],
  ] as const)("refuses the %s host's %s, so each topic has one public address", (kind, pathname) => {
    expect(routerPath(kind, pathname)).not.toBe(pathname)
  })

  it("serves topic pages at their route paths on previews and localhost", () => {
    expect(routerPath("other", "/writing/ai")).toBe("/writing/ai")
  })
})

describe("publicLocation", () => {
  it("sends learning links from the main host to the writing host", () => {
    expect(publicLocation("main", "/blog/example-article")).toEqual({ origin: WRITING_ORIGIN, pathname: "/blog/example-article" })
  })

  it.each(["/play", "/"])("sends the writing host's link to %s to the main host", (pathname) => {
    expect(publicLocation("writing", pathname)).toEqual({ origin: MAIN_ORIGIN, pathname })
  })

  it.each([
    ["main", "/about"],
    ["writing", "/explore/ai"],
    ["main", "/offline"],
    ["writing", "/offline"],
    ["other", "/blog"],
    ["other", "/about"],
  ] as const)("keeps a %s-host link to %s on the current origin", (kind, pathname) => {
    expect(publicLocation(kind, pathname)).toEqual({ origin: null, pathname })
  })

  it("shows the hub at the writing host's root", () => {
    expect(publicLocation("writing", HUB_PATH)).toEqual({ origin: null, pathname: "/" })
  })

  it("sends the main host's link to the hub to the writing host's root", () => {
    expect(publicLocation("main", HUB_PATH)).toEqual({ origin: WRITING_ORIGIN, pathname: "/" })
  })

  it("keeps the hub at its own path on previews and localhost", () => {
    expect(publicLocation("other", HUB_PATH)).toEqual({ origin: null, pathname: HUB_PATH })
  })

  it("shows a topic page at the writing host's /<topic>", () => {
    expect(publicLocation("writing", "/writing/ai")).toEqual({ origin: null, pathname: "/ai" })
  })

  it("sends the main host's link to a topic page to the writing host's /<topic>", () => {
    expect(publicLocation("main", "/writing/ai")).toEqual({ origin: WRITING_ORIGIN, pathname: "/ai" })
  })

  it("keeps a topic page at its route path on previews and localhost", () => {
    expect(publicLocation("other", "/writing/ai")).toEqual({ origin: null, pathname: "/writing/ai" })
  })

  it.each(["/ai", "/AI", "/physics/"])("round-trips the writing host's topic path %s", (pathname) => {
    expect(publicLocation("writing", routerPath("writing", pathname))).toEqual({ origin: null, pathname })
  })

  it.each([
    ["main", "/blog/example-article"],
    ["writing", "/projects"],
    ["main", "/"],
    ["main", HUB_PATH],
    ["writing", HUB_PATH],
    ["writing", "/WRITING"],
    ["writing", "/writing/ai"],
    ["main", "/ai"],
  ] as const)("maps the %s host's not-found page for %s back to the requested path", (kind, pathname) => {
    expect(publicLocation(kind, routerPath(kind, pathname))).toEqual({ origin: null, pathname })
  })

  it.each([
    ["main", "/__not-served"],
    ["main", "/__not-served/blog"],
    ["other", "/__not-served/about"],
    ["writing", "/__NOT-SERVED/play"],
  ] as const)("round-trips a %s-host request for the reserved path %s", (kind, pathname) => {
    expect(publicLocation(kind, routerPath(kind, pathname)).pathname).toBe(pathname)
  })

  it("maps the bare prefix (a not-served root, trailing slash trimmed) back to the root", () => {
    expect(publicLocation("main", "/__not-served").pathname).toBe("/")
  })
})

describe("toRouterUrl", () => {
  it("leaves a served URL unchanged", () => {
    expect(toRouterUrl("writing", new URL("https://writing.stratman.dev/blog?q=1"))).toBeUndefined()
  })

  it("routes a wrong-host URL to an unmatched path, keeping query and fragment", () => {
    const routed = toRouterUrl("main", new URL("https://stratman.dev/blog/x?q=1#top"))
    expect(routed?.pathname).toBe(routerPath("main", "/blog/x"))
    expect(routed?.search).toBe("?q=1")
    expect(routed?.hash).toBe("#top")
  })
})

describe("toPublicUrl", () => {
  it("shows the hub at the writing host's root, keeping the query", () => {
    const url = toPublicUrl("writing", new URL(`https://writing.stratman.dev${HUB_PATH}?q=1`))
    expect(url?.href).toBe("https://writing.stratman.dev/?q=1")
  })

  it("links the main host to a topic page at the writing host's /<topic>, keeping the fragment", () => {
    expect(toPublicUrl("main", new URL("https://stratman.dev/writing/ai#timeline"))?.href).toBe(`${WRITING_ORIGIN}/ai#timeline`)
  })

  it("links the main host to the hub at the writing host's root", () => {
    expect(toPublicUrl("main", new URL(`https://stratman.dev${HUB_PATH}`))?.href).toBe(`${WRITING_ORIGIN}/`)
  })

  it("gives a learning link on the main host the learn origin, keeping query and fragment", () => {
    const url = toPublicUrl("main", new URL("http://localhost/blog/x?q=a+b#intro"))
    expect(url?.href).toBe(`${WRITING_ORIGIN}/blog/x?q=a+b#intro`)
  })

  it("gives a main-site link on the writing host the main origin, dropping any port", () => {
    const url = toPublicUrl("writing", new URL("http://localhost:3000/play"))
    expect(url?.href).toBe(`${MAIN_ORIGIN}/play`)
  })

  it("maps a not-served router path back to the requested path on the same origin", () => {
    const routed = new URL(`https://writing.stratman.dev${routerPath("writing", "/about")}?q=1`)
    expect(toPublicUrl("writing", routed)?.href).toBe("https://writing.stratman.dev/about?q=1")
  })

  it.each([
    ["main", "/about"],
    ["writing", "/blog"],
    ["other", "/blog"],
  ] as const)("leaves a %s-host link to %s unchanged", (kind, pathname) => {
    expect(toPublicUrl(kind, new URL(`http://localhost${pathname}`))).toBeUndefined()
  })
})

describe("siteOf", () => {
  it.each([
    ["writing", "/blog"],
    ["writing", routerPath("writing", "/about")],
    ["main", "/"],
    ["main", routerPath("main", "/blog")],
  ] as const)("gives every page on the %s host that host's site (%s)", (kind, pathname) => {
    expect(siteOf(kind, pathname)).toBe(kind)
  })

  it.each(["/blog/example-article", "/writing/physics", HUB_PATH])(
    "puts preview page %s on the writing site",
    (pathname) => {
      expect(siteOf("other", pathname)).toBe("writing")
    },
  )

  it.each(["/", "/about", "/play", "/offline"])("puts preview page %s on the main site", (pathname) => {
    expect(siteOf("other", pathname)).toBe("main")
  })

  it("judges a preview's not-found page by the path that was requested", () => {
    expect(siteOf("other", routerPath("other", "/__not-served/blog"))).toBe("main")
  })
})

describe("siteHome", () => {
  it("sends the writing site home to the hub", () => {
    expect(siteHome("writing")).toBe(HUB_PATH)
  })

  it("sends the main site home to the homepage", () => {
    expect(siteHome("main")).toBe("/")
  })
})

describe("articlePath", () => {
  it("puts an article under /articles", () => {
    expect(articlePath("example-article")).toBe("/articles/example-article")
  })
})
