import { createFileRoute, redirect } from '@tanstack/react-router'
import { hasArticles } from '@/lib/data'
import { HUB_PATH } from '@/lib/site-hosts'

// The old site's blog page. Temporary, since where it leads changes once the
// first article is out.
export const Route = createFileRoute('/blog/')({
  beforeLoad: () => {
    throw redirect({ to: hasArticles ? HUB_PATH : '/', statusCode: 302 })
  },
})
