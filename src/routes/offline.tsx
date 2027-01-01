import { createFileRoute, Link } from '@tanstack/react-router'
import { WifiOff } from 'lucide-react'

export const Route = createFileRoute('/offline')({
  head: () => ({
    meta: [
      { title: 'Offline | Lee Stratman' },
      { name: 'description', content: 'You are offline.' },
    ],
  }),
  component: OfflinePage,
})

function OfflinePage() {
  return (
    <main className="flex min-h-screen items-center justify-center px-6 py-20">
      <div className="mx-auto max-w-md text-center">
        <div className="mx-auto mb-6 flex h-16 w-16 items-center justify-center rounded-2xl bg-primary/10 text-primary">
          <WifiOff className="h-8 w-8" />
        </div>
        <h1 className="mb-3 text-3xl font-bold tracking-tight">
          You&apos;re offline
        </h1>
        <p className="mb-8 text-muted-foreground">
          This page isn&apos;t cached and there&apos;s no connection right now.
          Pages you&apos;ve already visited still work offline — try again once
          you&apos;re back online.
        </p>
        <Link
          to="/"
          className="inline-flex items-center justify-center rounded-md bg-primary px-5 py-2.5 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"
        >
          Go home
        </Link>
      </div>
    </main>
  )
}
