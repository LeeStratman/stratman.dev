import { Link } from '@tanstack/react-router'
import { BlackHoleZero } from '@/components/black-hole-zero'
import { useSite } from '@/components/header-nav'
import { siteHome } from '@/lib/site-hosts'

const LINK_CLASS =
  'inline-flex items-center justify-center rounded-md px-5 py-2.5 text-sm font-medium transition-colors'

interface NotFoundProps {
  /** An extra way back, e.g. to the Play hub from a Play page. */
  backTo?: { to: string; label: string }
}

export function NotFound({ backTo }: NotFoundProps = {}) {
  // On writing pages "home" is the Writing page; elsewhere it's the homepage.
  const home = siteHome(useSite())
  return (
    <main className="flex min-h-screen items-center justify-center px-6 py-20">
      <div className="mx-auto max-w-md text-center">
        <p className="mb-10 text-8xl font-bold leading-none md:text-9xl">
          <span className="sr-only">404</span>
          <span aria-hidden="true" className="flex items-center justify-center gap-[0.12em]">
            4
            <BlackHoleZero />4
          </span>
        </p>
        <p className="mb-2 font-mono text-sm uppercase tracking-widest text-primary">
          Page not found
        </p>
        <h1 className="mb-3 text-balance text-3xl font-bold tracking-tight">
          This page crossed the event horizon
        </h1>
        <p className="mb-8 text-muted-foreground">
          Nothing that falls in comes back out, including the page you were
          looking for. Luckily, you&apos;re still at a safe distance.
        </p>
        <div className="flex flex-wrap items-center justify-center gap-3">
          {backTo && (
            <Link
              to={backTo.to}
              className={`${LINK_CLASS} bg-primary text-primary-foreground hover:bg-primary/90`}
            >
              {backTo.label}
            </Link>
          )}
          <Link
            to={home}
            className={
              backTo
                ? `${LINK_CLASS} border border-border hover:bg-muted/40`
                : `${LINK_CLASS} bg-primary text-primary-foreground hover:bg-primary/90`
            }
          >
            Go home
          </Link>
        </div>
      </div>
    </main>
  )
}
