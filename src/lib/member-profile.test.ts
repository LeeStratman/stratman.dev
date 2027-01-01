import { describe, expect, it, vi } from 'vitest'
import {
  MEMBERS_SEGMENT,
  memberProfilePath,
  memberSinceLabel,
  toMemberList,
  toMemberProfile,
} from '@/lib/member-profile'
import { toPlayerIdentity } from '@/lib/player-identity'
import { services } from '@/lib/strattyverse'
import type * as Catalog from '@/lib/strattyverse'

vi.mock(
  '@/lib/strattyverse',
  async () => (await import('@/test/fixture-catalog')).mockCatalog(),
)

const SAM_ID = '7d4c2b1a-9e8f-4a3b-8c2d-6e5f4a3b2c10'
const ALEX_ID = 'f1e2d3c4-b5a6-4978-8a6b-5c4d3e2f1a09'
const REMOVED_APP_SLUG = 'scavenger-hunt'
const OLDER = '2026-01-15T10:00:00.000Z'
const NEWER = '2026-03-02T10:00:00.000Z'

function identity(id: string, displayName: string) {
  return toPlayerIdentity({ id, displayName, profileImageUrl: null })
}

describe('toMemberProfile', () => {
  it('lists unlocked catalog apps in catalog order', () => {
    const slugs = services.map((service) => service.slug)

    const profile = toMemberProfile({
      identity: identity(SAM_ID, 'Sam'),
      memberSince: OLDER,
      unlockedSlugs: [...slugs].reverse(),
    })

    expect(profile.unlockedApps.map((app) => app.slug)).toEqual(slugs)
  })

  it('leaves out unlocks of apps no longer in the catalog', () => {
    const profile = toMemberProfile({
      identity: identity(SAM_ID, 'Sam'),
      memberSince: OLDER,
      unlockedSlugs: [REMOVED_APP_SLUG],
    })

    expect(profile.unlockedApps).toEqual([])
  })
})

describe('toMemberList', () => {
  const members = [
    { identity: identity(SAM_ID, 'Sam'), memberSince: OLDER },
    { identity: identity(ALEX_ID, 'Alex'), memberSince: NEWER },
  ]

  it('puts the newest member first', () => {
    const list = toMemberList({ members, viewerId: SAM_ID })

    expect(list.map((entry) => entry.identity.name)).toEqual(['Alex', 'Sam'])
  })

  it("marks only the viewer's own entry as You", () => {
    const list = toMemberList({ members, viewerId: SAM_ID })

    expect(
      list.filter((entry) => entry.isYou).map((entry) => entry.identity.name),
    ).toEqual(['Sam'])
  })
})

describe('memberSinceLabel', () => {
  it('shows the month and year', () => {
    expect(memberSinceLabel(NEWER)).toBe('Member since March 2026')
  })

  it('uses UTC so a late-evening join keeps its UTC month', () => {
    expect(memberSinceLabel('2026-03-31T23:30:00.000Z')).toBe(
      'Member since March 2026',
    )
  })
})

describe('member profile paths', () => {
  it('lives under /play/members', () => {
    expect(memberProfilePath(SAM_ID)).toBe(`/play/members/${SAM_ID}`)
  })

  it('reserves the members segment from catalog app slugs', async () => {
    const realCatalog = await vi.importActual<typeof Catalog>('@/lib/strattyverse')
    const slugs = realCatalog.services.map((service) => service.slug)

    expect(slugs).not.toContain(MEMBERS_SEGMENT)
  })
})
