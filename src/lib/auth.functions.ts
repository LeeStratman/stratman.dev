import { createServerFn } from '@tanstack/react-start'
import { hexclaveServerApp } from '@/lib/hexclave.server'

// Minimal, serializable user shape for route guards and loaders. The full Stack
// user object is not serializable across the server boundary.
export interface SessionUser {
  id: string
  displayName: string | null
  primaryEmail: string | null
}

export const getCurrentUser = createServerFn({ method: 'GET' }).handler(
  async (): Promise<SessionUser | null> => {
    const user = await hexclaveServerApp.getUser()
    if (!user) return null
    return {
      id: user.id,
      displayName: user.displayName ?? null,
      primaryEmail: user.primaryEmail ?? null,
    }
  },
)
