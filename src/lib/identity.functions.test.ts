import { beforeEach, describe, expect, it, vi } from 'vitest'
import { getMyPlayerIdentity, getPlayerIdentity } from '@/lib/identity.functions'

const stack = vi.hoisted(() => ({ getUser: vi.fn() }))
vi.mock('@/lib/hexclave.server', () => ({ hexclaveServerApp: stack }))
vi.mock('@tanstack/react-start', async () => {
  const { fakeCreateServerFn } = await import('@/test/fake-server-fn')
  return { createServerFn: fakeCreateServerFn }
})

const CALLER_ID = '0b9a6f3e-2c1d-4e5f-8a7b-1c2d3e4f5a60'
const MEMBER_ID = '7d4c2b1a-9e8f-4a3b-8c2d-6e5f4a3b2c10'
const UNKNOWN_MEMBER_ID = 'f1e2d3c4-b5a6-4978-8a6b-5c4d3e2f1a09'
const MEMBER_EMAIL = 'sam@example.com'

function stackUser(id: string, displayName: string | null = 'Sam') {
  return {
    id,
    displayName,
    profileImageUrl: null,
    primaryEmail: MEMBER_EMAIL,
    signedUpAt: new Date('2026-01-01'),
  }
}

function signedInAs(caller: ReturnType<typeof stackUser> | null) {
  stack.getUser.mockImplementation(async (id?: string) => {
    if (id === undefined) return caller
    return id === MEMBER_ID ? stackUser(MEMBER_ID) : null
  })
}

beforeEach(() => {
  stack.getUser.mockReset()
})

describe('getMyPlayerIdentity', () => {
  it("returns the signed-in member's identity", async () => {
    signedInAs(stackUser(CALLER_ID, 'Lee'))

    const identity = await getMyPlayerIdentity()

    expect(identity).toEqual({
      memberId: CALLER_ID,
      name: 'Lee',
      isNameless: false,
      avatarUrl: null,
    })
  })

  it('returns null when nobody is signed in', async () => {
    signedInAs(null)

    expect(await getMyPlayerIdentity()).toBeNull()
  })
})

describe('getPlayerIdentity', () => {
  it("returns another member's name and avatar without their email", async () => {
    signedInAs(stackUser(CALLER_ID))

    const lookup = await getPlayerIdentity({ data: { memberId: MEMBER_ID } })

    expect(lookup).toEqual({
      status: 'found',
      identity: { memberId: MEMBER_ID, name: 'Sam', isNameless: false, avatarUrl: null },
    })
    expect(JSON.stringify(lookup)).not.toContain(MEMBER_EMAIL)
  })

  it('reports not-found for an unknown member', async () => {
    signedInAs(stackUser(CALLER_ID))

    const lookup = await getPlayerIdentity({ data: { memberId: UNKNOWN_MEMBER_ID } })

    expect(lookup).toEqual({ status: 'not-found' })
  })

  it('reports not-found for a malformed member id without asking Stack', async () => {
    signedInAs(stackUser(CALLER_ID))

    const lookup = await getPlayerIdentity({ data: { memberId: 'not-a-member-id' } })

    expect(lookup).toEqual({ status: 'not-found' })
    expect(stack.getUser).not.toHaveBeenCalledWith('not-a-member-id')
  })

  it('refuses a signed-out caller without looking the member up', async () => {
    signedInAs(null)

    const lookup = await getPlayerIdentity({ data: { memberId: MEMBER_ID } })

    expect(lookup).toEqual({ status: 'unauthorized' })
    expect(stack.getUser).not.toHaveBeenCalledWith(MEMBER_ID)
  })

  it('rejects an empty member id', async () => {
    signedInAs(stackUser(CALLER_ID))

    await expect(getPlayerIdentity({ data: { memberId: '  ' } })).rejects.toThrow()
  })
})
