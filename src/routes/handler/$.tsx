import {
  createFileRoute,
  redirect,
  useRouterState,
} from '@tanstack/react-router'
import { HexclaveHandler } from '@hexclave/tanstack-start'
import { repairedAuthSearch } from '@/lib/auth-return'

// Only the origin's shape matters here: return targets are compared as
// same-site paths, and the real host isn't known during SSR.
const SITE_ORIGIN = 'https://stratman.dev'

// Hexclave's sign-in, sign-up, account-settings and OAuth callback pages,
// rendered on this site (handler-component mode). Hosted pages aren't used
// because the project requires publishable client keys, which the hosted
// pages can't supply.
export const Route = createFileRoute('/handler/$')({
  // Runs on the server for full page loads, so a bad return target is fixed
  // before the browser's Hexclave app reads (and persists) it.
  beforeLoad: ({ location }) => {
    const search = repairedAuthSearch(location.searchStr, SITE_ORIGIN)
    if (search != null) {
      throw redirect({ href: `${location.pathname}${search}`, replace: true })
    }
  },
  component: HandlerPage,
})

function HandlerPage() {
  // Pathname only: HexclaveHandler matches its page on this string, and a
  // query such as ?after_auth_return_to=… would make it "Page does not exist".
  // It reads the query from the URL itself.
  const pathname = useRouterState({ select: (s) => s.location.pathname })
  return (
    <div className="pt-20">
      <HexclaveHandler fullPage location={pathname} />
    </div>
  )
}
