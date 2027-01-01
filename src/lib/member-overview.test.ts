import { describe, expect, it } from 'vitest'
import {
  OVERVIEW_SEGMENT,
  joinedLabel,
  lastVisitLabel,
  toMemberOverview,
} from '@/lib/member-overview'
import { toPlayerIdentity } from '@/lib/player-identity'
import { services } from '@/lib/strattyverse'
import type { Service } from '@/lib/strattyverse'

const SAM_ID = '7d4c2b1a-9e8f-4a3b-8c2d-6e5f4a3b2c10'
const ALEX_ID = 'f1e2d3c4-b5a6-4978-8a6b-5c4d3e2f1a09'
const GONE_ID = '0b9a6f3e-2c1d-4e5f-8a7b-1c2d3e4f5a60'
const JAN = '2026-01-15T10:00:00.000Z'
const MAR = '2026-03-02T10:00:00.000Z'
const NOV = '2026-11-14T08:00:00.000Z'

function app(slug: string, title: string): Service {
  return { slug, title, description: '', tech: [], status: 'Live' }
}

const CHESS = app('chess', 'Chess')
const TRIVIA = app('trivia', 'Trivia')
const CATALOG = [CHESS, TRIVIA]

function member(id: string, name: string, lastVisit: string) {
  return {
    identity: toPlayerIdentity({
      id,
      displayName: name,
      profileImageUrl: null,
    }),
    email: `${name.toLowerCase()}@example.com`,
    memberSince: JAN,
    lastVisit,
  }
}

const sam = member(SAM_ID, 'Sam', MAR)
const alex = member(ALEX_ID, 'Alex', NOV)

describe('toMemberOverview', () => {
  it('puts the most recently active member first', () => {
    const overview = toMemberOverview({
      members: [sam, alex],
      unlocks: [],
      catalog: CATALOG,
    })

    expect(overview.members.map((row) => row.identity.name)).toEqual([
      'Alex',
      'Sam',
    ])
  })

  it('counts every listed member', () => {
    const overview = toMemberOverview({
      members: [sam, alex],
      unlocks: [],
      catalog: CATALOG,
    })

    expect(overview.totalMembers).toBe(2)
  })

  it("lists each member's unlocked catalog apps", () => {
    const overview = toMemberOverview({
      members: [sam],
      unlocks: [
        { userId: SAM_ID, slug: 'trivia' },
        { userId: SAM_ID, slug: 'removed-game' },
      ],
      catalog: CATALOG,
    })

    expect(overview.members[0].unlockedApps).toEqual([TRIVIA])
  })

  it('reports N of M uptake for every catalog app, including unused ones', () => {
    const overview = toMemberOverview({
      members: [sam, alex],
      unlocks: [
        { userId: SAM_ID, slug: 'chess' },
        { userId: ALEX_ID, slug: 'chess' },
      ],
      catalog: CATALOG,
    })

    expect(
      overview.uptake.map(({ app: { slug }, unlockedBy, of }) => ({
        slug,
        unlockedBy,
        of,
      })),
    ).toEqual([
      { slug: 'chess', unlockedBy: 2, of: 2 },
      { slug: 'trivia', unlockedBy: 0, of: 2 },
    ])
  })

  it("ignores unlocks of members who aren't listed (e.g. deleted accounts)", () => {
    const overview = toMemberOverview({
      members: [sam],
      unlocks: [{ userId: GONE_ID, slug: 'chess' }],
      catalog: CATALOG,
    })

    expect(overview.uptake[0]).toMatchObject({ unlockedBy: 0, of: 1 })
  })

  it('reads the site catalog by default', () => {
    const overview = toMemberOverview({ members: [sam], unlocks: [] })

    expect(overview.uptake.map(({ app: { slug } }) => slug)).toEqual(
      services.map(({ slug }) => slug),
    )
  })
})

describe('lastVisitLabel', () => {
  it('shows the date, in UTC', () => {
    expect(lastVisitLabel('2026-11-14T23:30:00.000Z')).toBe('14 Nov 2026')
  })
})

describe('joinedLabel', () => {
  it('shows the member-since date in the same format', () => {
    expect(joinedLabel(JAN)).toBe('15 Jan 2026')
  })
})

describe('overview path', () => {
  it('reserves the overview segment from catalog app slugs', () => {
    expect(services.map(({ slug }) => slug)).not.toContain(OVERVIEW_SEGMENT)
  })
})
