import { createRouter as createTanStackRouter } from '@tanstack/react-router'
import { createIsomorphicFn } from '@tanstack/react-start'
import { getRequest } from '@tanstack/react-start/server'
import { routeTree } from './routeTree.gen'

import { setupRouterSsrQueryIntegration } from '@tanstack/react-router-ssr-query'
import { getContext } from './integrations/tanstack-query/root-provider'
import { NotFound } from './components/not-found'
import { createPageViewTransition } from './lib/page-transitions'
import type { RoutePattern, RoutePatternLookup } from './lib/page-transitions'
import { classifyHost, requestHost, toPublicUrl, toRouterUrl } from './lib/site-hosts'
import type { SiteHostKind } from './lib/site-hosts'

// The host this page is on. The server reads the request's raw Host header and
// the browser its own address; both classify the same way, so links rendered
// on the server match the ones the browser hydrates.
const currentHostKind = createIsomorphicFn()
  .server((): SiteHostKind => classifyHost(requestHost(getRequest())))
  .client((): SiteHostKind => classifyHost(window.location.host))

export function getRouter() {
  const hostKind = currentHostKind()
  const context = { ...getContext(), hostKind }

  // A path's route pattern ('/play/snake' -> '/play/$slug'), from the router's
  // own matching. Called only during navigation, after `router` exists.
  const routePatternFor: RoutePatternLookup = (pathname) =>
    router.getMatchedRoutes(pathname)[2]?.to as RoutePattern | undefined

  const router = createTanStackRouter({
    routeTree,
    context,
    // Each host serves only its own pages, at the same paths. The input rewrite
    // routes a path this host doesn't serve to one no route matches (the 404
    // page) — otherwise the router's own URL check would redirect it through the
    // output rewrite. The output rewrite gives links to the other host's pages
    // that host's origin, which the router treats as external (full page load).
    // Navigate with `to`, not `href`: an `href` goes through the input rewrite
    // first, so a link to the other host would stay here and show the 404 page.
    rewrite: {
      input: ({ url }) => toRouterUrl(hostKind, url),
      output: ({ url }) => toPublicUrl(hostKind, url),
    },
    scrollRestoration: true,
    // Without this the reset/restore inherits `scroll-behavior: smooth` from
    // styles.css and is still scrolling when a page transition takes its
    // "after" snapshot, so the new page would slide in scrolled, then jump.
    // Hash links keep their smooth scroll (they use their own options).
    scrollRestorationBehavior: 'instant',
    defaultPreload: 'intent',
    defaultPreloadStaleTime: 0,
    defaultNotFoundComponent: () => <NotFound />,
    // Slides, fades, or switches instantly per the rule in lib/page-transitions.ts.
    defaultViewTransition: createPageViewTransition(routePatternFor),
  })

  setupRouterSsrQueryIntegration({ router, queryClient: context.queryClient })

  return router
}

declare module '@tanstack/react-router' {
  interface Register {
    router: ReturnType<typeof getRouter>
  }
}
