import { useRouteContext, useRouterState } from "@tanstack/react-router"
import { Gamepad2 } from "lucide-react"
import type { ComponentType } from "react"
import { isExternalHref, services, serviceHref } from "@/lib/strattyverse"
import type { ServiceStatus } from "@/lib/strattyverse"
import { hasArticles } from "@/lib/data"
import { pathOwner, siteOf } from "@/lib/site-hosts"
import type { Site, SiteHostKind } from "@/lib/site-hosts"

export type NavIcon = ComponentType<{ className?: string }>

export interface NavItem {
  href: string
  label: string
  description: string
  icon: NavIcon
}

export interface AppNavItem extends NavItem {
  slug: string
  status: ServiceStatus
  isExternal: boolean
}

// Per-game nav icons, keyed by catalog slug; games without one get Gamepad2.
const appIcons: Record<string, NavIcon> = {}

export const appItems: AppNavItem[] = services.map((service) => {
  const href = serviceHref(service)
  return {
    slug: service.slug,
    label: service.title,
    description: service.description,
    status: service.status,
    href,
    isExternal: isExternalHref(href),
    icon: appIcons[service.slug] ?? Gamepad2,
  }
})

export function usePathname() {
  return useRouterState({ select: (state) => state.location.pathname })
}

/** The host this page is on (main, writing, or other), from the root router context. */
export function useHostKind(): SiteHostKind {
  return useRouteContext({ from: "__root__", select: (context) => context.hostKind })
}

/**
 * A section's tab is active on its own pages. Letter case is ignored, as the
 * router ignores it when matching. A host's not-found page for another host's
 * section has a router path under an internal prefix, so no tab lights up there.
 */
export function isSectionActive(pathname: string, section: `/${string}`): boolean {
  const path = pathname.toLowerCase()
  return path === section || path.startsWith(`${section}/`)
}

/**
 * The Writing tab covers the Writing page, posts, and topic pages — every page the
 * writing host owns. A not-found page's router path is under an internal prefix,
 * so the tab stays dark there.
 */
export function isWritingActive(pathname: string): boolean {
  return pathOwner(pathname) === "writing"
}

/** The site the current page belongs to (main or writing), from the host and the router path. */
export function useSite(): Site {
  const site = siteOf(useHostKind(), usePathname())
  // Before the first article there is no Writing page to send anyone home to.
  return hasArticles ? site : "main"
}

/** The writing host has no sign-in, so it shows no account controls. */
export function hasAccountControls(kind: SiteHostKind): boolean {
  return kind !== "writing"
}

export function navTextClass(isActive: boolean) {
  return isActive ? "text-primary" : "text-muted-foreground hover:text-foreground"
}

export function mobileNavTextClass(isActive: boolean) {
  return isActive
    ? "text-primary bg-primary/5"
    : "text-muted-foreground hover:text-foreground"
}
