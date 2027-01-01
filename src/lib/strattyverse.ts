// The Strattyverse: the games members play on stratman.dev with their
// stratman.dev account. This registry is the single source of truth for the
// signed-in /play hub and the header's Apps menu. Status reflects what's
// actually shipped.

export type ServiceStatus = "Live" | "In progress" | "Rebuilding" | "Concept"

export interface Service {
  slug: string
  title: string
  description: string
  tech: string[]
  status: ServiceStatus
  // Where the app actually lives when unlocked. If omitted, it opens its
  // placeholder page at /play/[slug].
  href?: string
}

// Empty until the first game ships (see the Strattyverse Games epic).
// FlickStack and FootyStack are separate projects with their own accounts, so
// they live in the portfolio (src/lib/data.ts), not here.
export const services: Service[] = []

/**
 * Whether there is a game to play yet. Until there is, visitors see no links to
 * Play and no Sign up button; /play and Sign in keep working.
 */
export const hasGames: boolean = services.length > 0

export function getService(slug: string) {
  return services.find((service) => service.slug === slug)
}

// Where an unlocked service should send the user: its real home if it has one,
// otherwise its placeholder page inside the hub.
export function serviceHref(service: Service) {
  return service.href ?? `/play/${service.slug}`
}

// Services hosted on another origin open in a new tab rather than through the
// router.
export function isExternalHref(href: string) {
  return href.startsWith("http")
}
