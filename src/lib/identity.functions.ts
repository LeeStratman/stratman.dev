import { createServerFn } from '@tanstack/react-start'
import { z } from 'zod'
import { hexclaveServerApp } from '@/lib/hexclave.server'
import { isMemberId, toPlayerIdentity } from '@/lib/player-identity'
import type { PlayerIdentity } from '@/lib/player-identity'

export type PlayerIdentityLookup =
  | { status: 'found'; identity: PlayerIdentity }
  | { status: 'not-found' }
  | { status: 'unauthorized' }

const MEMBER_ID_MAX_LENGTH = 128

const memberLookupSchema = z.object({
  memberId: z.string().trim().min(1).max(MEMBER_ID_MAX_LENGTH),
})

export const getMyPlayerIdentity = createServerFn({ method: 'GET' }).handler(
  async (): Promise<PlayerIdentity | null> => {
    const user = await hexclaveServerApp.getUser()
    return user ? toPlayerIdentity(user) : null
  },
)

// The caller is verified before any lookup so a signed-out request learns
// nothing — not even whether the member exists.
export const getPlayerIdentity = createServerFn({ method: 'GET' })
  .validator(memberLookupSchema)
  .handler(async ({ data }): Promise<PlayerIdentityLookup> => {
    const caller = await hexclaveServerApp.getUser()
    if (!caller) return { status: 'unauthorized' }
    // Asking Hexclave about a non-UUID would surface as an error, not "not found".
    if (!isMemberId(data.memberId)) return { status: 'not-found' }

    const member = await hexclaveServerApp.getUser(data.memberId)
    if (!member) return { status: 'not-found' }

    return { status: 'found', identity: toPlayerIdentity(member) }
  })
