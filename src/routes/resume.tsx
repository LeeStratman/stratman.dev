import { createFileRoute, redirect } from '@tanstack/react-router'

// The old site's resume page; About covers it now.
export const Route = createFileRoute('/resume')({
  beforeLoad: () => {
    throw redirect({ to: '/about', statusCode: 301 })
  },
})
