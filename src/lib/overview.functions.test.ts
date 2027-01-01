import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { getMemberOverview, getSiteOwnerStatus } from '@/lib/overview.functions'

const hexclave = vi.hoisted(() => ({ getUser: vi.fn() }))
const store = vi.hoisted(() => ({ listMemberships: vi.fn() }))
const projectUsers = vi.hoisted(() => ({ listProjectUsers: vi.fn() }))
const unlocks = vi.hoisted(() => ({ listAllEntitlements: vi.fn() }))

vi.mock('@/lib/hexclave.server', () => ({ hexclaveServerApp: hexclave }))
vi.mock('@/lib/membership', () => store)
vi.mock('@/lib/project-users.server', () => projectUsers)
vi.mock('@/lib/entitlements', () => unlocks)
vi.mock('@tanstack/react-start', async () => {
  const { fakeCreateServerFn } = await import('@/test/fake-server-fn')
  return { createServerFn: fakeCreateServerFn }
})

const OWNER_ID = '0b9a6f3e-2c1d-4e5f-8a7b-1c2d3e4f5a60'
const SAM_ID = '7d4c2b1a-9e8f-4a3b-8c2d-6e5f4a3b2c10'
const GONE_ID = 'f1e2d3c4-b5a6-4978-8a6b-5c4d3e2f1a09'
const JAN = new Date('2026-01-15T00:00:00.000Z')
const NOV = new Date('2026-11-14T00:00:00.000Z')

function hexclaveUser(id: string, displayName: string, primaryEmail: string) {
  return { id, displayName, profileImageUrl: null, primaryEmail }
}

const owner = hexclaveUser(OWNER_ID, 'Lee', 'lee@example.com')
const sam = hexclaveUser(SAM_ID, 'Sam', 'sam@example.com')

beforeEach(() => {
  vi.resetAllMocks()
  vi.stubEnv('SITE_OWNER_USER_ID', OWNER_ID)
  store.listMemberships.mockResolvedValue([
    { memberId: SAM_ID, memberSince: JAN, lastVisit: NOV },
    { memberId: GONE_ID, memberSince: JAN, lastVisit: JAN },
  ])
  projectUsers.listProjectUsers.mockResolvedValue([owner, sam])
  unlocks.listAllEntitlements.mockResolvedValue([])
})

afterEach(() => {
  vi.unstubAllEnvs()
})

describe('getMemberOverview', () => {
  it("gives the owner each member's email and last visit", async () => {
    hexclave.getUser.mockResolvedValue(owner)

    const result = await getMemberOverview()

    expect(result).toMatchObject({
      status: 'ok',
      overview: {
        members: [
          {
            identity: { name: 'Sam' },
            email: 'sam@example.com',
            memberSince: JAN.toISOString(),
            lastVisit: NOV.toISOString(),
          },
        ],
      },
    })
  })

  it('leaves out members whose accounts were deleted', async () => {
    hexclave.getUser.mockResolvedValue(owner)

    const result = await getMemberOverview()

    expect(result).toMatchObject({
      status: 'ok',
      overview: { totalMembers: 1 },
    })
  })

  it('looks like a missing page to a signed-in non-owner and reads nothing', async () => {
    hexclave.getUser.mockResolvedValue(sam)

    const result = await getMemberOverview()

    expect(result).toEqual({ status: 'not-found' })
    expect(store.listMemberships).not.toHaveBeenCalled()
    expect(projectUsers.listProjectUsers).not.toHaveBeenCalled()
  })

  it('looks like a missing page to a signed-out visitor', async () => {
    hexclave.getUser.mockResolvedValue(null)

    expect(await getMemberOverview()).toEqual({ status: 'not-found' })
  })

  it('looks like a missing page to everyone when no owner is configured', async () => {
    vi.stubEnv('SITE_OWNER_USER_ID', '')
    hexclave.getUser.mockResolvedValue(owner)

    expect(await getMemberOverview()).toEqual({ status: 'not-found' })
  })
})

describe('getSiteOwnerStatus', () => {
  it('is true for the owner', async () => {
    hexclave.getUser.mockResolvedValue(owner)

    expect(await getSiteOwnerStatus()).toEqual({ isOwner: true })
  })

  it('is false for any other member', async () => {
    hexclave.getUser.mockResolvedValue(sam)

    expect(await getSiteOwnerStatus()).toEqual({ isOwner: false })
  })

  it('is false when nobody is signed in', async () => {
    hexclave.getUser.mockResolvedValue(null)

    expect(await getSiteOwnerStatus()).toEqual({ isOwner: false })
  })
})
