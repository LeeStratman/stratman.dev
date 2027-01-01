import { createServerFn } from '@tanstack/react-start'
import { listAllEntitlements } from '@/lib/entitlements'
import { hexclaveServerApp } from '@/lib/hexclave.server'
import { listMemberships } from '@/lib/membership'
import { toMemberOverview } from '@/lib/member-overview'
import type { MemberOverview } from '@/lib/member-overview'
import { toPlayerIdentity } from '@/lib/player-identity'
import { listProjectUsers } from '@/lib/project-users.server'
import { isSiteOwner } from '@/lib/site-owner.server'

export type MemberOverviewResult =
  | { status: 'ok'; overview: MemberOverview }
  | { status: 'not-found' }

async function callerIsSiteOwner() {
  const caller = await hexclaveServerApp.getUser()
  return caller ? isSiteOwner(caller.id) : false
}

export const getSiteOwnerStatus = createServerFn({ method: 'GET' }).handler(
  async (): Promise<{ isOwner: boolean }> => ({
    isOwner: await callerIsSiteOwner(),
  }),
)

// The owner is checked before anything is read, so for everyone else this
// looks exactly like a page that doesn't exist. Emails leave the server only
// here.
export const getMemberOverview = createServerFn({ method: 'GET' }).handler(
  async (): Promise<MemberOverviewResult> => {
    if (!(await callerIsSiteOwner())) return { status: 'not-found' }

    const [memberships, users, unlocks] = await Promise.all([
      listMemberships(),
      listProjectUsers(),
      listAllEntitlements(),
    ])
    const usersById = new Map(users.map((user) => [user.id, user]))

    const members = memberships.flatMap(
      ({ memberId, memberSince, lastVisit }) => {
        const user = usersById.get(memberId)
        if (!user) return []
        return [
          {
            identity: toPlayerIdentity(user),
            email: user.primaryEmail ?? null,
            memberSince: memberSince.toISOString(),
            lastVisit: lastVisit.toISOString(),
          },
        ]
      },
    )
    return { status: 'ok', overview: toMemberOverview({ members, unlocks }) }
  },
)
