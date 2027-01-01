import { services } from '@/lib/strattyverse'
import type { Service } from '@/lib/strattyverse'
import type { PlayerIdentity } from '@/lib/player-identity'

// What members can see about each other: identity, how long they've been in
// the Strattyverse, and which catalog apps they've unlocked. Dates cross the
// server boundary as ISO strings.

/** Reserved under /play: no catalog app may use this slug. */
export const MEMBERS_SEGMENT = 'members'

export interface MemberProfile {
  identity: PlayerIdentity
  memberSince: string
  unlockedApps: Service[]
}

export interface MemberListEntry {
  identity: PlayerIdentity
  memberSince: string
  isYou: boolean
}

interface ListedMember {
  identity: PlayerIdentity
  memberSince: string
}

export function toMemberProfile(input: {
  identity: PlayerIdentity
  memberSince: string
  unlockedSlugs: string[]
}): MemberProfile {
  const unlocked = new Set(input.unlockedSlugs)
  return {
    identity: input.identity,
    memberSince: input.memberSince,
    unlockedApps: services.filter((service) => unlocked.has(service.slug)),
  }
}

/** Newest member first; the viewer's own entry is marked. */
export function toMemberList(input: {
  members: ListedMember[]
  viewerId: string
}): MemberListEntry[] {
  return [...input.members]
    .sort((a, b) => b.memberSince.localeCompare(a.memberSince))
    .map((member) => ({
      ...member,
      isYou: member.identity.memberId === input.viewerId,
    }))
}

const MONTH_YEAR = new Intl.DateTimeFormat('en-US', {
  month: 'long',
  year: 'numeric',
  timeZone: 'UTC',
})

/** UTC so the server render and the browser agree on the month. */
export function memberSinceLabel(memberSince: string): string {
  return `Member since ${MONTH_YEAR.format(new Date(memberSince))}`
}

export function memberProfilePath(memberId: string): string {
  return `/play/${MEMBERS_SEGMENT}/${encodeURIComponent(memberId)}`
}
