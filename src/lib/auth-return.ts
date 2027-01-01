// Hexclave's own "Sign in" / "Sign up" links on its auth forms record the page
// they were clicked on as the after-auth return target. Switching from the
// sign-up form to the sign-in form therefore sets
// ?after_auth_return_to=/handler/sign-up, which the SDK also persists for the
// rest of the flow. Once the visitor is signed in, the sign-up page redirects
// "back" to itself and Hexclave stops it as a redirect loop.
//
// The handler route rewrites such a target to the Play hub before the page
// renders. Any other target (Play pages, account settings, other origins) is
// left for Hexclave's own trust checks.

export const AFTER_AUTH_RETURN_PARAM = 'after_auth_return_to'
export const DEFAULT_AFTER_AUTH_PATH = '/play'

const AUTH_FORM_PATHS = new Set(['/handler/sign-in', '/handler/sign-up'])

function isAuthFormPath(pathname: string) {
  return AUTH_FORM_PATHS.has(pathname.replace(/\/+$/, ''))
}

/** True when `target`, read relative to `origin`, is this site's sign-in or sign-up page. */
export function isAuthFormReturnTarget(
  target: string,
  origin: string,
): boolean {
  let url: URL
  try {
    url = new URL(target, origin)
  } catch {
    return false
  }
  return url.origin === new URL(origin).origin && isAuthFormPath(url.pathname)
}

/**
 * The search string to use instead of `searchStr`, or null when it is fine.
 * Only the return target is changed; every other parameter is kept.
 */
export function repairedAuthSearch(
  searchStr: string,
  origin: string,
): string | null {
  const params = new URLSearchParams(searchStr)
  const target = params.get(AFTER_AUTH_RETURN_PARAM)
  if (target == null || !isAuthFormReturnTarget(target, origin)) return null
  params.set(AFTER_AUTH_RETURN_PARAM, DEFAULT_AFTER_AUTH_PATH)
  return `?${params}`
}
