import { services } from '@/lib/strattyverse'
import type { Service } from '@/lib/strattyverse'
import type { PlayerIdentity } from '@/lib/player-identity'

// The site owner's view of the Strattyverse: who's in it, when they last came
// back, and which apps they've taken up. Dates are ISO strings.

/** Reserved under /play: no catalog app may use this slug. */
export const OVERVIEW_SEGMENT = 'overview'

export interface OverviewMember {
  identity: PlayerIdentity
  email: string | null
  memberSince: string
  lastVisit: string
  unlockedApps: Service[]
}

export interface AppUptake {
  app: Service
  unlockedBy: number
  of: number
}

export interface MemberOverview {
  members: OverviewMember[]
  totalMembers: number
  uptake: AppUptake[]
}

interface OverviewMemberInput {
  identity: PlayerIdentity
  email: string | null
  memberSince: string
  lastVisit: string
}

interface Unlock {
  userId: string
  slug: string
}

function unlockedSlugsByMember(unlocks: Unlock[]) {
  const slugs = new Map<string, Set<string>>()
  for (const { userId, slug } of unlocks) {
    const memberSlugs = slugs.get(userId) ?? new Set<string>()
    memberSlugs.add(slug)
    slugs.set(userId, memberSlugs)
  }
  return slugs
}

/**
 * Most recently active member first. Uptake counts only current catalog apps
 * and only the members listed here, so unlocks of removed apps or deleted
 * accounts never count.
 */
export function toMemberOverview(input: {
  members: OverviewMemberInput[]
  unlocks: Unlock[]
  catalog?: Service[]
}): MemberOverview {
  const catalog = input.catalog ?? services
  const slugsByMember = unlockedSlugsByMember(input.unlocks)

  const members = input.members
    .map((member) => {
      const slugs = slugsByMember.get(member.identity.memberId)
      return {
        ...member,
        unlockedApps: catalog.filter((app) => slugs?.has(app.slug)),
      }
    })
    .sort((a, b) => b.lastVisit.localeCompare(a.lastVisit))

  const uptake = catalog.map((app) => ({
    app,
    unlockedBy: members.filter((member) => member.unlockedApps.includes(app))
      .length,
    of: members.length,
  }))

  return { members, totalMembers: members.length, uptake }
}

const DAY_MONTH_YEAR = new Intl.DateTimeFormat('en-GB', {
  day: 'numeric',
  month: 'short',
  year: 'numeric',
  timeZone: 'UTC',
})

/** Always a date (e.g. "14 Nov 2026"), in UTC so server and browser agree. */
export function lastVisitLabel(lastVisit: string): string {
  return DAY_MONTH_YEAR.format(new Date(lastVisit))
}

/** The member-since date in the same format as last visits. */
export function joinedLabel(memberSince: string): string {
  return DAY_MONTH_YEAR.format(new Date(memberSince))
}
