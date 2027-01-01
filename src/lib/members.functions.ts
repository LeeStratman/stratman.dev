import { createServerFn } from '@tanstack/react-start'
import { z } from 'zod'
import { getEntitlements } from '@/lib/entitlements'
import { hexclaveServerApp } from '@/lib/hexclave.server'
import { listProjectUsers } from '@/lib/project-users.server'
import {
  getMembership,
  listMemberships,
  recordPlayVisit,
} from '@/lib/membership'
import { toMemberList, toMemberProfile } from '@/lib/member-profile'
import type { MemberListEntry, MemberProfile } from '@/lib/member-profile'
import { isMemberId, toPlayerIdentity } from '@/lib/player-identity'

export type MemberProfileLookup =
  | { status: 'found'; profile: MemberProfile; isYou: boolean }
  | { status: 'not-found' }
  | { status: 'unauthorized' }

export type MembersListing =
  | { status: 'ok'; members: MemberListEntry[] }
  | { status: 'unauthorized' }

const MEMBER_ID_MAX_LENGTH = 128

const memberLookupSchema = z.object({
  memberId: z.string().trim().min(1).max(MEMBER_ID_MAX_LENGTH),
})

export const joinPlayArea = createServerFn({ method: 'POST' }).handler(
  async () => {
    const user = await hexclaveServerApp.getUser()
    if (!user) return
    await recordPlayVisit(user.id)
  },
)

// Every way a specific member can't be shown (malformed id, never visited,
// deleted account) collapses to not-found, so nothing reveals which accounts
// exist.
export const getMemberProfile = createServerFn({ method: 'GET' })
  .validator(memberLookupSchema)
  .handler(async ({ data }): Promise<MemberProfileLookup> => {
    const caller = await hexclaveServerApp.getUser()
    if (!caller) return { status: 'unauthorized' }
    if (!isMemberId(data.memberId)) return { status: 'not-found' }

    const [membership, member] = await Promise.all([
      getMembership(data.memberId),
      hexclaveServerApp.getUser(data.memberId),
    ])
    if (!membership || !member) return { status: 'not-found' }

    const profile = toMemberProfile({
      identity: toPlayerIdentity(member),
      memberSince: membership.memberSince.toISOString(),
      unlockedSlugs: await getEntitlements(member.id),
    })
    return { status: 'found', profile, isYou: caller.id === member.id }
  })

// Members whose Hexclave account no longer exists are treated as deleted and
// left out.
export const listMembers = createServerFn({ method: 'GET' }).handler(
  async (): Promise<MembersListing> => {
    const caller = await hexclaveServerApp.getUser()
    if (!caller) return { status: 'unauthorized' }

    const memberships = await listMemberships()
    const users = memberships.length > 0 ? await listProjectUsers() : []
    const usersById = new Map(users.map((user) => [user.id, user]))

    const members = memberships.flatMap(({ memberId, memberSince }) => {
      const user = usersById.get(memberId)
      if (!user) return []
      return [
        {
          identity: toPlayerIdentity(user),
          memberSince: memberSince.toISOString(),
        },
      ]
    })
    return {
      status: 'ok',
      members: toMemberList({ members, viewerId: caller.id }),
    }
  },
)
