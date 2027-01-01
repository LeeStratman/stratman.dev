import { createFileRoute, Outlet, redirect } from '@tanstack/react-router'
import { NotFound } from '@/components/not-found'
import { getCurrentUser } from '@/lib/auth.functions'
import { signInPath } from '@/lib/hexclave-client'
import { joinPlayArea } from '@/lib/members.functions'

// Sign-in gate for /play/*. It runs during SSR too, so unknown Play pages get
// a real HTTP 404. Signed-out visitors go to the on-site sign-in page and come
// back to the page they asked for. This guard is UX only — every Play server
// function re-checks the user itself.
export const Route = createFileRoute('/play')({
  beforeLoad: async ({ location }) => {
    const user = await getCurrentUser()
    if (!user) throw redirect({ href: signInPath(location.href) })
    await recordVisit()
  },
  notFoundComponent: () => (
    <NotFound backTo={{ to: '/play', label: 'Back to Play' }} />
  ),
  component: () => <Outlet />,
})

// Opening any Play page makes a member "listed". On the server this runs once
// per request; in the browser once per page load (no shared module state on
// the server, where it would leak across users).
let visitRecordedInBrowser = false

async function recordVisit() {
  const inBrowser = typeof window !== 'undefined'
  if (inBrowser && visitRecordedInBrowser) return
  try {
    await joinPlayArea()
    if (inBrowser) visitRecordedInBrowser = true
  } catch (error) {
    // Never block Play on this; the visit is recorded on a later page load.
    console.error("Couldn't record the Play visit", error)
  }
}
