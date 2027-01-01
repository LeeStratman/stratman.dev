import { createFileRoute, redirect } from '@tanstack/react-router'

// Articles used to live at /blog/<slug>. Old links get a permanent redirect to
// the article's address; the article page shows not-found for unknown slugs.
export const Route = createFileRoute('/blog/$slug')({
  beforeLoad: ({ params }) => {
    throw redirect({ to: '/articles/$slug', params: { slug: params.slug }, statusCode: 301 })
  },
})
