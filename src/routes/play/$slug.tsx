import { useState } from 'react'
import {
  createFileRoute,
  Link,
  notFound,
  redirect,
  useRouter,
} from '@tanstack/react-router'
import { useServerFn } from '@tanstack/react-start'
import { ArrowLeft, Construction, Lock } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { getService } from '@/lib/strattyverse'
import { getMyEntitlements, unlockService } from '@/lib/play.functions'

export const Route = createFileRoute('/play/$slug')({
  loader: async ({ params }) => {
    const service = getService(params.slug)
    if (!service) throw notFound()

    const entitlements = await getMyEntitlements()
    const unlocked = entitlements.includes(service.slug)

    // If the app has a real home elsewhere (e.g. Night Sky), send unlocked users there.
    if (unlocked && service.href) {
      throw redirect({ href: service.href })
    }

    return { service, unlocked }
  },
  head: ({ loaderData }) => ({
    meta: loaderData
      ? [
          { title: `${loaderData.service.title} | The Strattyverse` },
          { name: 'description', content: loaderData.service.description },
        ]
      : [],
  }),
  component: PlayServicePage,
})

function PlayServicePage() {
  const router = useRouter()
  const { service, unlocked } = Route.useLoaderData()
  const unlockOne = useServerFn(unlockService)
  const [isUnlocking, setIsUnlocking] = useState(false)
  const [unlockError, setUnlockError] = useState<string | null>(null)

  async function unlock() {
    setIsUnlocking(true)
    setUnlockError(null)
    try {
      await unlockOne({ data: service.slug })
      await router.invalidate()
    } catch (error) {
      console.error(`Unlock failed for ${service.slug}`, error)
      setUnlockError(
        `Couldn't unlock ${service.title} right now. Check your connection and try again.`,
      )
    } finally {
      setIsUnlocking(false)
    }
  }

  const handleUnlock = () => void unlock()

  return (
    <main className="min-h-screen px-6 pb-24 pt-32">
      <div className="mx-auto max-w-2xl">
        <Link
          to="/play"
          className="mb-8 inline-flex items-center gap-2 text-sm text-muted-foreground transition-colors hover:text-primary"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to Play
        </Link>

        <div className="mb-2 flex items-center gap-3">
          <h1 className="text-3xl font-bold tracking-tight md:text-4xl">
            {service.title}
          </h1>
          <Badge variant="secondary" className="font-mono text-xs uppercase">
            {service.status}
          </Badge>
        </div>
        <p className="mb-8 text-lg leading-relaxed text-muted-foreground">
          {service.description}
        </p>

        {unlocked ? (
          <div className="rounded-xl border border-border/40 bg-card/40 p-8 text-center backdrop-blur-sm">
            <Construction className="mx-auto mb-4 h-10 w-10 text-rose" />
            <h2 className="mb-2 text-xl font-semibold">
              You&apos;re in. This one&apos;s still being built.
            </h2>
            <p className="mx-auto max-w-md text-sm leading-relaxed text-muted-foreground">
              {service.title} is unlocked on your account. It isn&apos;t live yet
              — when it ships, it&apos;ll open right here, no second signup
              required.
            </p>
          </div>
        ) : (
          <div className="rounded-xl border border-border/40 bg-card/40 p-8 text-center backdrop-blur-sm">
            <Lock className="mx-auto mb-4 h-10 w-10 text-primary" />
            <h2 className="mb-2 text-xl font-semibold">
              Unlock {service.title}
            </h2>
            <p className="mx-auto mb-6 max-w-md text-sm leading-relaxed text-muted-foreground">
              You&apos;re signed in to the Strattyverse, but you haven&apos;t
              added {service.title} yet. Unlock it to add it to your account —
              this is the difference between signing up for one app and unlocking
              them all.
            </p>
            <Button
              type="button"
              className="gap-2"
              disabled={isUnlocking}
              onClick={handleUnlock}
            >
              <Lock className="h-4 w-4" />
              {isUnlocking ? 'Unlocking…' : `Unlock ${service.title}`}
            </Button>
            {unlockError && (
              <p role="alert" className="mt-4 text-sm text-destructive">
                {unlockError}
              </p>
            )}
          </div>
        )}
      </div>
    </main>
  )
}
