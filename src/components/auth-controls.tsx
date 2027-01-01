import { Link } from '@tanstack/react-router'
import { Gamepad2, UserRound } from 'lucide-react'
import { Suspense } from 'react'
import { UserButton, useHexclaveApp, useUser } from '@hexclave/tanstack-start'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { navTextClass, usePathname } from '@/components/header-nav'
import { memberProfilePath } from '@/lib/member-profile'
import { hasGames } from '@/lib/strattyverse'

// useUser() bails out of SSR (suspendIfSsr), so it must sit under a Suspense
// boundary. The Header renders in the root route, so the auth-dependent UI is
// isolated behind these boundaries.

// Sign-in and sign-up pages are hosted by Hexclave. noRedirectBack sends the
// visitor to the Play hub (afterSignIn/afterSignUp) rather than back here.
function useAuthRedirects() {
  const app = useHexclaveApp()
  const report = (error: unknown) =>
    console.error("Couldn't open the Hexclave auth page", error)
  return {
    signIn: () =>
      void app.redirectToSignIn({ noRedirectBack: true }).catch(report),
    signUp: () =>
      void app.redirectToSignUp({ noRedirectBack: true }).catch(report),
  }
}

export function DesktopAuthControls() {
  return (
    <Suspense fallback={<Skeleton className="h-9 w-9 rounded-full" />}>
      <DesktopAuthControlsContent />
    </Suspense>
  )
}

export function MobileAuthControls({ onNavigate }: { onNavigate: () => void }) {
  return (
    <Suspense fallback={<Skeleton className="mx-3 h-9 w-24 rounded-md" />}>
      <MobileAuthControlsContent onNavigate={onNavigate} />
    </Suspense>
  )
}

function DesktopAuthControlsContent() {
  const pathname = usePathname()
  const user = useUser()
  const auth = useAuthRedirects()

  if (user) {
    return (
      <>
        <Link
          to="/play"
          className={`hidden items-center gap-1.5 text-sm transition-colors md:inline-flex ${navTextClass(
            pathname.startsWith('/play'),
          )}`}
        >
          <Gamepad2 className="h-4 w-4" />
          Play
        </Link>
        <Link
          to={memberProfilePath(user.id)}
          className={`hidden items-center gap-1.5 text-sm transition-colors md:inline-flex ${navTextClass(
            pathname.startsWith('/play/members'),
          )}`}
        >
          <UserRound className="h-4 w-4" />
          Your profile
        </Link>
        <UserButton />
      </>
    )
  }

  return (
    <>
      <button
        type="button"
        onClick={auth.signIn}
        className="hidden text-sm text-muted-foreground transition-colors hover:text-foreground md:inline-flex"
      >
        Sign in
      </button>
      {hasGames && (
        <Button size="sm" className="hidden md:inline-flex" onClick={auth.signUp}>
          Sign up
        </Button>
      )}
    </>
  )
}

function MobileAuthControlsContent({ onNavigate }: { onNavigate: () => void }) {
  const pathname = usePathname()
  const user = useUser()
  const auth = useAuthRedirects()

  if (user) {
    return (
      <div className="flex items-center justify-between px-3">
        <div className="flex items-center gap-4">
          <Link
            to="/play"
            onClick={onNavigate}
            className={`flex items-center gap-2 text-sm transition-colors ${navTextClass(
              pathname.startsWith('/play'),
            )}`}
          >
            <Gamepad2 className="h-4 w-4" />
            Play
          </Link>
          <Link
            to={memberProfilePath(user.id)}
            onClick={onNavigate}
            className={`flex items-center gap-2 text-sm transition-colors ${navTextClass(
              pathname.startsWith('/play/members'),
            )}`}
          >
            <UserRound className="h-4 w-4" />
            Your profile
          </Link>
        </div>
        <UserButton />
      </div>
    )
  }

  return (
    <div className="flex items-center gap-3 px-3">
      <button
        type="button"
        onClick={() => {
          onNavigate()
          auth.signIn()
        }}
        className="text-sm text-muted-foreground transition-colors hover:text-foreground"
      >
        Sign in
      </button>
      {hasGames && (
        <Button
          size="sm"
          onClick={() => {
            onNavigate()
            auth.signUp()
          }}
        >
          Sign up
        </Button>
      )}
    </div>
  )
}
