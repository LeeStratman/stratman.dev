import { useState } from 'react'
import { createFileRoute, Link, useRouter } from '@tanstack/react-router'
import { useServerFn } from '@tanstack/react-start'
import { ChartColumn, Gamepad2, Sparkles, Users } from 'lucide-react'
import { HubIdentity } from '@/components/hub-identity'
import { ServiceCard } from '@/components/service-card'
import { Button } from '@/components/ui/button'
import { services } from '@/lib/strattyverse'
import { getMyPlayerIdentity } from '@/lib/identity.functions'
import { getSiteOwnerStatus } from '@/lib/overview.functions'
import {
  getMyEntitlements,
  unlockAll,
  unlockService,
} from '@/lib/play.functions'
import { hexclaveClientApp, saveMyDisplayName } from '@/lib/hexclave-client'

export const Route = createFileRoute('/play/')({
  head: () => ({
    meta: [
      { title: 'Play | The Strattyverse' },
      {
        name: 'description',
        content:
          'Games to play with friends on stratman.dev. Unlock each one on your account.',
      },
    ],
  }),
  loader: async () => {
    const [entitlements, identity, { isOwner }] = await Promise.all([
      getMyEntitlements(),
      getMyPlayerIdentity(),
      getSiteOwnerStatus(),
    ])
    return { entitlements, identity, isOwner }
  },
  component: PlayPage,
})

function PlayPage() {
  const router = useRouter()
  const { entitlements, identity, isOwner } = Route.useLoaderData()
  const unlockOne = useServerFn(unlockService)
  const unlockEverything = useServerFn(unlockAll)
  const [pendingSlugs, setPendingSlugs] = useState<string[]>([])
  const [unlockError, setUnlockError] = useState<string | null>(null)

  const lockedSlugs = services
    .map((service) => service.slug)
    .filter((slug) => !entitlements.includes(slug))
  const unlockedCount = services.length - lockedSlugs.length
  const isUnlocking = pendingSlugs.length > 0

  async function runUnlock(slugs: string[], unlock: () => Promise<unknown>) {
    setPendingSlugs(slugs)
    setUnlockError(null)
    try {
      await unlock()
      await router.invalidate()
    } catch (error) {
      console.error('Unlock failed for', slugs, error)
      setUnlockError(
        "Couldn't unlock right now. Check your connection and try again.",
      )
    } finally {
      setPendingSlugs([])
    }
  }

  const handleUnlock = (slug: string) =>
    void runUnlock([slug], () => unlockOne({ data: slug }))
  const handleUnlockAll = () =>
    void runUnlock(lockedSlugs, () => unlockEverything())

  const reportRedirectError = (error: unknown) =>
    console.error("Couldn't open the Hexclave page", error)
  const handleOpenAccountSettings = () =>
    void hexclaveClientApp
      .redirectToAccountSettings()
      .catch(reportRedirectError)
  const handleSignIn = () =>
    void hexclaveClientApp.redirectToSignIn().catch(reportRedirectError)

  async function handleSaveName(name: string) {
    const outcome = await saveMyDisplayName(name)
    if (outcome === 'saved') await router.invalidate()
    return outcome
  }

  return (
    <main className="min-h-screen px-6 pb-24 pt-32">
      <div className="mx-auto max-w-5xl">
        <header className="mb-10">
          <p className="mb-3 flex items-center gap-2 font-mono text-sm text-primary">
            <Sparkles className="h-4 w-4" />
            The Strattyverse
          </p>
          <h1 className="mb-4 text-4xl font-bold tracking-tight md:text-5xl">
            Games to play with friends.
          </h1>
          <p className="max-w-2xl text-lg leading-relaxed text-muted-foreground">
            Each game is unlocked on your stratman.dev account. Unlock one to
            try it, or unlock everything at once. You can come back any time —
            your access travels with your account.
          </p>

          {identity && (
            <div className="mt-6">
              <HubIdentity
                identity={identity}
                onOpenAccountSettings={handleOpenAccountSettings}
                onSignIn={handleSignIn}
                onSaveName={handleSaveName}
              />
            </div>
          )}

          <div className="mt-6 flex flex-wrap items-center gap-4">
            {services.length > 0 && (
              <span className="font-mono text-sm text-muted-foreground">
                {unlockedCount} / {services.length} unlocked
              </span>
            )}
            <Link
              to="/play/members"
              className="inline-flex items-center gap-1.5 text-sm text-primary underline-offset-4 hover:underline"
            >
              <Users className="h-4 w-4" />
              Members
            </Link>
            {isOwner && (
              <Link
                to="/play/overview"
                className="inline-flex items-center gap-1.5 text-sm text-primary underline-offset-4 hover:underline"
              >
                <ChartColumn className="h-4 w-4" />
                Member overview
              </Link>
            )}
            {lockedSlugs.length > 0 && (
              <Button
                type="button"
                variant="outline"
                className="gap-2"
                disabled={isUnlocking}
                onClick={handleUnlockAll}
              >
                <Sparkles className="h-4 w-4" />
                Unlock all
              </Button>
            )}
          </div>
          {unlockError && (
            <p role="alert" className="mt-4 text-sm text-destructive">
              {unlockError}
            </p>
          )}
        </header>

        {services.length > 0 ? (
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {services.map((service) => (
              <ServiceCard
                key={service.slug}
                service={service}
                isUnlocked={entitlements.includes(service.slug)}
                isUnlocking={pendingSlugs.includes(service.slug)}
                onUnlock={handleUnlock}
              />
            ))}
          </div>
        ) : (
          <div className="flex flex-col items-center gap-3 rounded-xl border border-dashed border-border/60 px-6 py-16 text-center">
            <Gamepad2 className="h-8 w-8 text-primary" />
            <p className="text-lg font-medium">The first game is on its way.</p>
            <p className="max-w-md text-sm text-muted-foreground">
              Nothing to unlock yet. Your account is ready, so you can jump in
              as soon as it lands.
            </p>
          </div>
        )}
      </div>
    </main>
  )
}
