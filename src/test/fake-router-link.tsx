import type { ComponentProps } from 'react'

// Test double for TanStack Router's <Link>: a plain anchor, so components can
// render without a router. Path params fill in their `$name` segments. Usage:
// vi.mock('@tanstack/react-router', async () => (await import('@/test/fake-router-link')).routerLinkMock)

type LinkProps = Omit<ComponentProps<'a'>, 'href'> & {
  to: string
  params?: Record<string, string>
}

function Link({ to, params = {}, ...anchorProps }: LinkProps) {
  const href = to.replace(/\$(\w+)/g, (segment, name: string) => params[name] ?? segment)
  return <a href={href} {...anchorProps} />
}

export const routerLinkMock = { Link }
