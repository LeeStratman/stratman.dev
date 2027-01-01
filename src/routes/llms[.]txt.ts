import { createFileRoute, notFound } from '@tanstack/react-router'
import { hasArticles } from '@/lib/data'
import { buildLlmsIndex } from '@/lib/llms-text'
import { classifyHost, requestHost, servingOrigin } from '@/lib/site-hosts'

// AI-readable index of the writing content. Not served on the main host,
// or anywhere before the first article:
// there the request falls through to the app, which renders the not-found page.
export const Route = createFileRoute('/llms.txt')({
  server: {
    handlers: {
      GET: ({ request, next }) => {
        const kind = classifyHost(requestHost(request))
        if (!hasArticles || kind === 'main') return next()
        return new Response(buildLlmsIndex({ kind, origin: servingOrigin(request) }), {
          headers: { 'Content-Type': 'text/plain; charset=utf-8' },
        })
      },
    },
  },
  // The page side is only reached via next(). Start allows
  // next() only on routes with a component; the loader turns it into the 404 page.
  loader: () => {
    throw notFound()
  },
  component: () => null,
})
