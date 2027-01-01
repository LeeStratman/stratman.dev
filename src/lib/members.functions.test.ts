import { beforeEach, describe, expect, it, vi } from 'vitest'
import {
  getMemberProfile,
  joinPlayArea,
  listMembers,
} from '@/lib/members.functions'

const hexclave = vi.hoisted(() => ({ getUser: vi.fn(), listUsers: vi.fn() }))
const store = vi.hoisted(() => ({
  recordPlayVisit: vi.fn(),
  getMembership: vi.fn(),
  listMemberships: vi.fn(),
}))
const unlocks = vi.hoisted(() => ({ getEntitlements: vi.fn() }))

vi.mock('@/lib/hexclave.server', () => ({ hexclaveServerApp: hexclave }))
vi.mock('@/lib/membership', () => store)
vi.mock('@/lib/entitlements', () => unlocks)
vi.mock(
  '@/lib/strattyverse',
  async () => (await import('@/test/fixture-catalog')).mockCatalog(),
)
vi.mock('@tanstack/react-start', async () => {
  const { fakeCreateServerFn } = await import('@/test/fake-server-fn')
  return { createServerFn: fakeCreateServerFn }
})

const VIEWER_ID = '0b9a6f3e-2c1d-4e5f-8a7b-1c2d3e4f5a60'
const SAM_ID = '7d4c2b1a-9e8f-4a3b-8c2d-6e5f4a3b2c10'
const GONE_ID = 'f1e2d3c4-b5a6-4978-8a6b-5c4d3e2f1a09'
const SAM_EMAIL = 'sam@example.com'
const JAN = new Date('2026-01-15T00:00:00.000Z')
const MAR = new Date('2026-03-02T00:00:00.000Z')

function hexclaveUser(id: string, displayName: string) {
  return { id, displayName, profileImageUrl: null, primaryEmail: SAM_EMAIL }
}

const viewer = hexclaveUser(VIEWER_ID, 'Lee')
const sam = hexclaveUser(SAM_ID, 'Sam')

function usersPage(
  users: ReturnType<typeof hexclaveUser>[],
  nextCursor: string | null = null,
) {
  return Object.assign([...users], { nextCursor })
}

function signedInAs(caller: ReturnType<typeof hexclaveUser> | null) {
  hexclave.getUser.mockImplementation(async (id?: string) => {
    if (id === undefined) return caller
    return [viewer, sam].find((user) => user.id === id) ?? null
  })
}

beforeEach(() => {
  vi.resetAllMocks()
  unlocks.getEntitlements.mockResolvedValue([])
})

describe('joinPlayArea', () => {
  it("records the signed-in member's visit", async () => {
    signedInAs(viewer)

    await joinPlayArea()

    expect(store.recordPlayVisit).toHaveBeenCalledWith(VIEWER_ID)
  })

  it('records nothing for a signed-out visitor', async () => {
    signedInAs(null)

    await joinPlayArea()

    expect(store.recordPlayVisit).not.toHaveBeenCalled()
  })
})

describe('getMemberProfile', () => {
  it("returns a listed member's profile without their email", async () => {
    signedInAs(viewer)
    store.getMembership.mockResolvedValue({
      memberId: SAM_ID,
      memberSince: JAN,
    })
    unlocks.getEntitlements.mockResolvedValue(['orbit-duel'])

    const lookup = await getMemberProfile({ data: { memberId: SAM_ID } })

    expect(lookup).toMatchObject({
      status: 'found',
      isYou: false,
      profile: {
        identity: { memberId: SAM_ID, name: 'Sam' },
        memberSince: JAN.toISOString(),
        unlockedApps: [{ slug: 'orbit-duel' }],
      },
    })
    expect(JSON.stringify(lookup)).not.toContain(SAM_EMAIL)
  })

  it("marks the viewer's own profile", async () => {
    signedInAs(viewer)
    store.getMembership.mockResolvedValue({
      memberId: VIEWER_ID,
      memberSince: JAN,
    })

    const lookup = await getMemberProfile({ data: { memberId: VIEWER_ID } })

    expect(lookup).toMatchObject({ status: 'found', isYou: true })
  })

  it('reports not-found for an account that never opened the Play area', async () => {
    signedInAs(viewer)
    store.getMembership.mockResolvedValue(null)

    const lookup = await getMemberProfile({ data: { memberId: SAM_ID } })

    expect(lookup).toEqual({ status: 'not-found' })
  })

  it('reports not-found for a listed member whose account was deleted', async () => {
    signedInAs(viewer)
    store.getMembership.mockResolvedValue({
      memberId: GONE_ID,
      memberSince: JAN,
    })

    const lookup = await getMemberProfile({ data: { memberId: GONE_ID } })

    expect(lookup).toEqual({ status: 'not-found' })
  })

  it('reports not-found for a malformed id without a database lookup', async () => {
    signedInAs(viewer)

    const lookup = await getMemberProfile({
      data: { memberId: 'not-a-member' },
    })

    expect(lookup).toEqual({ status: 'not-found' })
    expect(store.getMembership).not.toHaveBeenCalled()
  })

  it('refuses a signed-out caller without looking anything up', async () => {
    signedInAs(null)

    const lookup = await getMemberProfile({ data: { memberId: SAM_ID } })

    expect(lookup).toEqual({ status: 'unauthorized' })
    expect(store.getMembership).not.toHaveBeenCalled()
  })
})

describe('listMembers', () => {
  it('lists listed members newest first with the viewer marked', async () => {
    signedInAs(viewer)
    store.listMemberships.mockResolvedValue([
      { memberId: VIEWER_ID, memberSince: JAN },
      { memberId: SAM_ID, memberSince: MAR },
    ])
    hexclave.listUsers.mockResolvedValue(usersPage([viewer, sam]))

    const listing = await listMembers()

    expect(listing).toMatchObject({
      status: 'ok',
      members: [
        { identity: { name: 'Sam' }, isYou: false },
        { identity: { name: 'Lee' }, isYou: true },
      ],
    })
  })

  it('leaves out members whose accounts were deleted', async () => {
    signedInAs(viewer)
    store.listMemberships.mockResolvedValue([
      { memberId: SAM_ID, memberSince: JAN },
      { memberId: GONE_ID, memberSince: MAR },
    ])
    hexclave.listUsers.mockResolvedValue(usersPage([viewer, sam]))

    const listing = await listMembers()

    expect(listing).toMatchObject({
      status: 'ok',
      members: [{ identity: { memberId: SAM_ID } }],
    })
  })

  it('reads every page of project users', async () => {
    signedInAs(viewer)
    store.listMemberships.mockResolvedValue([
      { memberId: SAM_ID, memberSince: JAN },
    ])
    hexclave.listUsers
      .mockResolvedValueOnce(usersPage([viewer], 'page-2'))
      .mockResolvedValueOnce(usersPage([sam]))

    const listing = await listMembers()

    expect(listing).toMatchObject({
      status: 'ok',
      members: [{ identity: { name: 'Sam' } }],
    })
  })

  it('does not contain any member email', async () => {
    signedInAs(viewer)
    store.listMemberships.mockResolvedValue([
      { memberId: SAM_ID, memberSince: JAN },
    ])
    hexclave.listUsers.mockResolvedValue(usersPage([sam]))

    const listing = await listMembers()

    expect(JSON.stringify(listing)).not.toContain(SAM_EMAIL)
  })

  it('refuses a signed-out caller', async () => {
    signedInAs(null)

    const listing = await listMembers()

    expect(listing).toEqual({ status: 'unauthorized' })
    expect(store.listMemberships).not.toHaveBeenCalled()
  })
})
