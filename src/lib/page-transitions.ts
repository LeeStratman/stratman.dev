import type { AnyRouter, NavigateOptions } from '@tanstack/react-router'
import type { FileRoutesByTo } from '@/routeTree.gen'

// The router's view-transition options. `@tanstack/react-router` doesn't
// re-export `ViewTransitionOptions`, so take it from the navigate options.
// `AnyRouter` rather than the registered router: the router is built from this
// module, so typing against it would be circular.
type ViewTransitionOptions = Exclude<
  NonNullable<NavigateOptions<AnyRouter>['viewTransition']>,
  boolean
>

/** A route pattern, e.g. '/', '/projects', '/play/$slug'. Typos fail typecheck. */
export type RoutePattern = keyof FileRoutesByTo

/**
 * What a navigation does, and the view-transition type the styles animate:
 * `forward` slides in from the right, `back` from the left, `fade` crossfades.
 * `undefined` (no transition) means instant.
 */
export type PageTransition = 'forward' | 'back' | 'fade'

export interface PageTransitionOverride {
  from: RoutePattern
  to: RoutePattern
  transition: PageTransition
}

/**
 * Never animate when either side is one of these: games start a canvas that a
 * snapshot would catch half-drawn, and Hexclave owns the sign-in pages.
 */
export const INSTANT_ROUTES: ReadonlyArray<RoutePattern> = ['/play/$slug', '/handler/$']

/** Explicit pairs; win over the home and depth rules. */
export const TRANSITION_OVERRIDES: ReadonlyArray<PageTransitionOverride> = [
  // The hero's "About me" button points right, so About lies to the right of Home.
  { from: '/', to: '/about', transition: 'forward' },
  { from: '/about', to: '/', transition: 'back' },
  // The Writing page lists the articles, and a topic page its reading path, so an
  // article sits one level below either.
  { from: '/writing', to: '/articles/$slug', transition: 'forward' },
  { from: '/articles/$slug', to: '/writing', transition: 'back' },
  { from: '/writing/$topic', to: '/articles/$slug', transition: 'forward' },
  { from: '/articles/$slug', to: '/writing/$topic', transition: 'back' },
]

/**
 * Home pages: the site home and the Writing page (served at writing.stratman.dev's
 * "/"). They're parents of everything by path, so the depth rule skips them.
 */
export const HOME_ROUTES: ReadonlyArray<RoutePattern> = ['/', '/writing']

/** Whether `pattern` sits below `ancestor`, at any depth. */
function isUnder(pattern: RoutePattern, ancestor: RoutePattern): boolean {
  return pattern.startsWith(`${ancestor}/`)
}

/**
 * The transition between two pages. Patterns are `undefined` for a path no
 * route matches (the 404 page), which fades.
 */
export function pageTransition(
  from: RoutePattern | undefined,
  to: RoutePattern | undefined,
): PageTransition | undefined {
  if (from && INSTANT_ROUTES.includes(from)) return undefined
  if (to && INSTANT_ROUTES.includes(to)) return undefined

  const override = TRANSITION_OVERRIDES.find(
    (pair) => pair.from === from && pair.to === to,
  )
  if (override) return override.transition

  if (!from || !to) return 'fade'
  if (HOME_ROUTES.includes(from) || HOME_ROUTES.includes(to)) return 'fade'
  if (isUnder(to, from)) return 'forward'
  if (isUnder(from, to)) return 'back'
  return 'fade'
}

/** Turns a router path into its route pattern; supplied by the router. */
export type RoutePatternLookup = (pathname: string) => RoutePattern | undefined

/**
 * Router setting: instant on first load and when only the hash or query
 * changes; otherwise labels the navigation with `pageTransition`. Browsers that
 * can't label transitions start an unlabelled one, which the styles leave
 * unanimated.
 */
export function createPageViewTransition(
  routePatternFor: RoutePatternLookup,
): ViewTransitionOptions {
  return {
    types: ({ fromLocation, toLocation, pathChanged }) => {
      if (!fromLocation || !pathChanged) return false
      const transition = pageTransition(
        routePatternFor(fromLocation.pathname),
        routePatternFor(toLocation.pathname),
      )
      return transition ? [transition] : false
    },
  }
}
