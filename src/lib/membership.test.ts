import { describe, expect, it } from 'vitest'
import { mergeMemberships, withLastVisits } from '@/lib/membership'

const SAM = '7d4c2b1a-9e8f-4a3b-8c2d-6e5f4a3b2c10'
const ALEX = 'f1e2d3c4-b5a6-4978-8a6b-5c4d3e2f1a09'
const JAN_1 = new Date('2026-01-01T00:00:00Z')
const MAR_1 = new Date('2026-03-01T00:00:00Z')

describe('mergeMemberships', () => {
  it('uses the first Play visit for a member with no unlocks', () => {
    const merged = mergeMemberships([{ userId: SAM, since: MAR_1 }], [])

    expect(merged).toEqual([{ memberId: SAM, memberSince: MAR_1 }])
  })

  it('lists a member who unlocked apps before visits were recorded', () => {
    const merged = mergeMemberships([], [{ userId: ALEX, since: JAN_1 }])

    expect(merged).toEqual([{ memberId: ALEX, memberSince: JAN_1 }])
  })

  it('keeps the earlier date when a member has both a visit and an unlock', () => {
    const merged = mergeMemberships(
      [{ userId: SAM, since: MAR_1 }],
      [{ userId: SAM, since: JAN_1 }],
    )

    expect(merged).toEqual([{ memberId: SAM, memberSince: JAN_1 }])
  })

  it('returns one membership per member', () => {
    const merged = mergeMemberships(
      [
        { userId: SAM, since: MAR_1 },
        { userId: ALEX, since: MAR_1 },
      ],
      [{ userId: SAM, since: JAN_1 }],
    )

    expect(merged.map((membership) => membership.memberId).sort()).toEqual(
      [ALEX, SAM].sort(),
    )
  })
})

describe('withLastVisits', () => {
  it('uses the recorded last visit', () => {
    const [member] = withLastVisits(
      [{ memberId: SAM, memberSince: JAN_1 }],
      new Map([[SAM, MAR_1]]),
    )

    expect(member.lastVisit).toEqual(MAR_1)
  })

  it('falls back to member since when no visit was recorded', () => {
    const [member] = withLastVisits(
      [{ memberId: ALEX, memberSince: JAN_1 }],
      new Map([[ALEX, null]]),
    )

    expect(member.lastVisit).toEqual(JAN_1)
  })

  it('falls back to member since for members known only from unlocks', () => {
    const [member] = withLastVisits(
      [{ memberId: ALEX, memberSince: JAN_1 }],
      new Map(),
    )

    expect(member.lastVisit).toEqual(JAN_1)
  })
})
