import { HexclaveClientApp } from '@hexclave/tanstack-start'

// The Hexclave (formerly Stack Auth) app behind <HexclaveProvider>, useUser()
// and <UserButton>. stratman.dev has its OWN Hexclave project and user pool;
// FlickStack and FootyStack are separate projects with their own accounts.
//
// It is isomorphic — the provider renders on the server and hydrates on the
// client — so this must NOT be a ".client." module (Start's import protection
// would keep it out of the server bundle). Only VITE_-prefixed env vars reach
// the browser, so the project id and publishable key are passed explicitly.
// Don't also set the old VITE_STACK_* names: the SDK falls back to them when
// these are missing, which could silently point the site at another project.
//
// Auth pages render on this site at /handler/* (handler-component mode, via
// <HexclaveHandler> in src/routes/handler/$.tsx). Hexclave's hosted pages
// can't be used while the project requires publishable client keys, which
// hosted pages don't have. Navigate with redirectToSignIn() /
// redirectToSignUp() / redirectToAccountSettings(), which also bring the
// visitor back to the page they started on.
export const hexclaveClientApp = new HexclaveClientApp({
  tokenStore: 'cookie',
  projectId: import.meta.env.VITE_HEXCLAVE_PROJECT_ID,
  publishableClientKey: import.meta.env.VITE_HEXCLAVE_PUBLISHABLE_CLIENT_KEY,
  redirectMethod: 'tanstack-start',
  urls: {
    default: { type: 'handler-component' },
    afterSignIn: '/play',
    afterSignUp: '/play',
    afterSignOut: '/',
    home: '/',
  },
})

/** The on-site sign-in page, returning the visitor to `returnTo` afterwards. */
export function signInPath(returnTo: string): string {
  const params = new URLSearchParams({ after_auth_return_to: returnTo })
  return `${hexclaveClientApp.urls.signIn}?${params}`
}

export type SaveNameOutcome = 'saved' | 'signed-out' | 'failed'

// Hexclave known-error codes meaning the browser no longer has a valid session.
// Matched by code so no internal Hexclave package has to be imported.
const SIGNED_OUT_ERROR_CODES = new Set([
  'ACCESS_TOKEN_EXPIRED',
  'INVALID_ACCESS_TOKEN',
  'REFRESH_TOKEN_NOT_FOUND_OR_EXPIRED',
  'USER_AUTHENTICATION_REQUIRED',
  'CANNOT_GET_OWN_USER_WITHOUT_USER',
])

function isSignedOutError(error: unknown) {
  const errorCode = (error as { errorCode?: unknown } | null)?.errorCode
  return typeof errorCode === 'string' && SIGNED_OUT_ERROR_CODES.has(errorCode)
}

// Saved through Hexclave's browser SDK (not a server function) so the header's
// UserButton, which reads the same client cache, shows the new name at once.
// Hexclave only lets the signed-in user change their own display name.
export async function saveMyDisplayName(
  name: string,
): Promise<SaveNameOutcome> {
  try {
    const user = await hexclaveClientApp.getUser()
    if (!user) return 'signed-out'
    await user.setDisplayName(name)
    return 'saved'
  } catch (error) {
    if (isSignedOutError(error)) return 'signed-out'
    console.error('Saving the player name failed', error)
    return 'failed'
  }
}
