import { createFileRoute, notFound } from '@tanstack/react-router'
import { hasArticles } from '@/lib/data'
import { buildLlmsFullText } from '@/lib/llms-text'
import { classifyHost, requestHost, servingOrigin } from '@/lib/site-hosts'

// Every post's full text for AI tools. Not served on the main host,
// or anywhere before the first article:
// there the request falls through to the app, which renders the not-found page.
export const Route = createFileRoute('/llms-full.txt')({
  server: {
    handlers: {
      GET: ({ request, next }) => {
        if (!hasArticles || classifyHost(requestHost(request)) === 'main') return next()
        return new Response(buildLlmsFullText(servingOrigin(request)), {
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
