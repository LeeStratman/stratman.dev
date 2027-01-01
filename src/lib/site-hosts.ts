import { isTopicSlug } from "@/lib/topics"

/**
 * Which of the site's hosts a request reached. Only the two production hosts
 * split content between them; every other host (Vercel previews, localhost)
 * serves everything on its own paths.
 */
export type SiteHostKind = "main" | "writing" | "other"

export const MAIN_ORIGIN = "https://stratman.dev"
export const WRITING_ORIGIN = "https://writing.stratman.dev"

const HOST_KINDS: Readonly<Record<string, SiteHostKind>> = {
  "stratman.dev": "main",
  "www.stratman.dev": "main",
  "writing.stratman.dev": "writing",
}

// A trailing ":<port>", e.g. ":3000".
const PORT_SUFFIX = /:\d+$/
// The root dot of a fully qualified name, e.g. "stratman.dev." — the same host as "stratman.dev".
const ROOT_DOT = /\.$/

/** Classifies a Host header value; letter case, port, and a trailing root dot are ignored. */
export function classifyHost(host: string): SiteHostKind {
  const hostname = host.trim().toLowerCase().replace(PORT_SUFFIX, "").replace(ROOT_DOT, "")
  return HOST_KINDS[hostname] ?? "other"
}

/**
 * The host a request was addressed to. Prefer the raw Host header: servers can
 * rewrite unusual forms in `request.url` (srvx turns "stratman.dev." into "_invalid_").
 */
export function requestHost(request: Request): string {
  return request.headers.get("host") ?? new URL(request.url).host
}

/**
 * The origin absolute links should use. Production hosts get their fixed
 * https origin — a proxy can report `http://` or an internal host — while
 * previews and localhost link to themselves.
 */
export function servingOrigin(request: Request): string {
  switch (classifyHost(requestHost(request))) {
    case "main":
      return MAIN_ORIGIN
    case "writing":
      return WRITING_ORIGIN
    case "other":
      return new URL(request.url).origin
  }
}

/** Which production host a path belongs to; "both" paths are served on either. */
export type PathOwner = "main" | "writing" | "both"

/**
 * The hub home's route; topic pages are routed below it ("/writing/ai"). The writing
 * host serves the hub at "/" and each topic at "/<topic>"; both production hosts
 * refuse "/writing" and everything under it, so those paths only work on previews
 * and localhost.
 */
export const HUB_PATH = "/writing"

/** Articles live at /articles/<slug> on the writing host. */
export const ARTICLES_PATH = "/articles"

/** An article's path, the same on every host that serves it. */
export function articlePath(slug: string): `/articles/${string}` {
  return `${ARTICLES_PATH}/${slug}`
}

// Sections live at these paths and everything below them. "/blog" is where
// articles used to live; posts below it stay on the writing host so their redirects answer there.
const WRITING_SECTIONS = [ARTICLES_PATH, "/blog", HUB_PATH]
const WRITING_FILES = ["/llms.txt", "/llms-full.txt"]
// "/blog" itself was a page on the old main site, so either host redirects it.
const SHARED_PATHS = ["/offline", "/blog", "/blog/"]
// Where topic pages used to live. Either host answers it, with a redirect.
const LEGACY_TOPICS_SECTION = "/explore"

function isWithin(pathname: string, section: string): boolean {
  return pathname === section || pathname.startsWith(`${section}/`)
}

/** Whether `pathname` is a topic's public path on the writing host ("/ai"; one trailing slash allowed). */
function isPublicTopicPath(pathname: string): boolean {
  const segment = pathname.toLowerCase().replace(/\/$/, "").slice(1)
  return pathname.startsWith("/") && isTopicSlug(segment)
}

/** The writing host's public path for a topic route ("/writing/ai" -> "/ai"), or null for any other path. */
function publicTopicPath(routerPathname: string): string | null {
  if (!isWithin(routerPathname.toLowerCase(), HUB_PATH)) return null
  const rest = routerPathname.slice(HUB_PATH.length)
  return isPublicTopicPath(rest) ? rest : null
}

/**
 * The host a route path belongs to. Matches whole path segments ("/blogroll" is
 * main) and ignores letter case, since the router matches paths case-insensitively.
 */
export function pathOwner(pathname: string): PathOwner {
  const path = pathname.toLowerCase()
  if (SHARED_PATHS.includes(path) || isWithin(path, LEGACY_TOPICS_SECTION)) return "both"
  if (WRITING_FILES.includes(path) || isPublicTopicPath(path)) return "writing"
  if (WRITING_SECTIONS.some((section) => isWithin(path, section))) return "writing"
  return "main"
}

function isHubPath(pathname: string): boolean {
  return isWithin(pathname.toLowerCase(), HUB_PATH)
}

/**
 * Whether a host answers a requested (public) path. Previews and localhost
 * serve every path; each production host serves its own and shared paths. The
 * writing host also answers "/" with the hub and "/<topic>" with a topic page,
 * and neither production host answers the hub's route path or anything below it.
 */
export function isServedOn(kind: SiteHostKind, pathname: string): boolean {
  if (kind === "other") return true
  if (isHubPath(pathname)) return false
  if (kind === "writing" && pathname === "/") return true
  const owner = pathOwner(pathname)
  return owner === "both" || owner === kind
}

// Internal prefix for paths a host doesn't serve. No route lives under it, so
// the router renders its not-found page (404) for them.
const NOT_SERVED_PREFIX = "/__not-served"

/**
 * The path the router should match for an incoming `pathname`: the hub's route
 * for "/" and a topic's route for "/<topic>" on the writing host, the path itself
 * when this host serves it, and
 * otherwise the same path under a prefix no route matches. Routing there
 * (rather than redirecting) keeps wrong-host requests on the not-found page. A
 * request already under the prefix is prefixed again, so the output rewrite
 * always maps back to exactly what was requested.
 */
export function routerPath(kind: SiteHostKind, pathname: string): string {
  const isReserved = isWithin(pathname.toLowerCase(), NOT_SERVED_PREFIX)
  if (!isServedOn(kind, pathname) || isReserved) {
    // "/" maps to the bare prefix: the router trims trailing slashes anyway.
    return pathname === "/" ? NOT_SERVED_PREFIX : `${NOT_SERVED_PREFIX}${pathname}`
  }
  if (kind !== "writing") return pathname
  if (pathname === "/") return HUB_PATH
  return isPublicTopicPath(pathname) ? `${HUB_PATH}${pathname}` : pathname
}

/** Undoes the not-served prefix of `routerPath`: the path the visitor actually requested. */
function requestedPath(routerPathname: string): string {
  if (routerPathname === NOT_SERVED_PREFIX) return "/"
  return routerPathname.startsWith(`${NOT_SERVED_PREFIX}/`)
    ? routerPathname.slice(NOT_SERVED_PREFIX.length)
    : routerPathname
}

type SiteOrigin = typeof MAIN_ORIGIN | typeof WRITING_ORIGIN

/** The origin a link to a route on a `kind` host must switch to, or null to stay. */
function crossHostOrigin(kind: SiteHostKind, routerPathname: string): SiteOrigin | null {
  if (kind === "other") return null
  const owner = pathOwner(routerPathname)
  if (owner === "both" || owner === kind) return null
  return owner === "writing" ? WRITING_ORIGIN : MAIN_ORIGIN
}

/** Where a route lives publicly: the origin to switch to (null to stay on this one) and the path there. */
export interface PublicLocation {
  origin: SiteOrigin | null
  pathname: string
}

/**
 * The public location of a router path on a `kind` host. A not-served path maps
 * back to what was requested; on the production hosts the hub maps to the writing
 * host's "/" and a topic page to its "/<topic>"; any other route keeps its path
 * and switches to its owner's origin when it belongs to the other production host.
 */
export function publicLocation(kind: SiteHostKind, routerPathname: string): PublicLocation {
  const requested = requestedPath(routerPathname)
  if (requested !== routerPathname) return { origin: null, pathname: requested }
  if (kind !== "other") {
    const writingOrigin = kind === "writing" ? null : WRITING_ORIGIN
    if (routerPathname.toLowerCase() === HUB_PATH) return { origin: writingOrigin, pathname: "/" }
    const topicPath = publicTopicPath(routerPathname)
    if (topicPath) return { origin: writingOrigin, pathname: topicPath }
  }
  return { origin: crossHostOrigin(kind, routerPathname), pathname: routerPathname }
}

/** A copy of `url` with a new path, or undefined (no rewrite) when the path is unchanged. */
function withPath(url: URL, pathname: string): URL | undefined {
  if (pathname === url.pathname) return undefined
  const rewritten = new URL(url)
  rewritten.pathname = pathname
  return rewritten
}

/**
 * Router input rewrite: the URL the router should match for a request on a
 * `kind` host, or undefined when it is unchanged.
 */
export function toRouterUrl(kind: SiteHostKind, url: URL): URL | undefined {
  return withPath(url, routerPath(kind, url.pathname))
}

/**
 * Router output rewrite: the public URL for a router location on a `kind`
 * host, or undefined when it is unchanged. Query and fragment are kept.
 */
export function toPublicUrl(kind: SiteHostKind, url: URL): URL | undefined {
  const { origin, pathname } = publicLocation(kind, url.pathname)
  if (!origin) return withPath(url, pathname)
  const target = new URL(url)
  const { protocol, hostname } = new URL(origin)
  target.protocol = protocol
  target.hostname = hostname
  target.port = ""
  target.pathname = pathname
  return target
}

/** Which site a page belongs to: it decides the header's site name and the home link. */
export type Site = "main" | "writing"

/**
 * The site of the page at a router path. Each production host is its own site;
 * on previews and localhost the requested path decides, so their headers and
 * not-found links match production.
 */
export function siteOf(kind: SiteHostKind, routerPathname: string): Site {
  if (kind !== "other") return kind
  return pathOwner(requestedPath(routerPathname)) === "writing" ? "writing" : "main"
}

/** A site's home page, as a router path. */
export function siteHome(site: Site): "/" | typeof HUB_PATH {
  return site === "writing" ? HUB_PATH : "/"
}
