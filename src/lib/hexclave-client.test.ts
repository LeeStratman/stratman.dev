import { beforeEach, describe, expect, it, vi } from 'vitest'
import { saveMyDisplayName } from '@/lib/hexclave-client'

const stack = vi.hoisted(() => ({ getUser: vi.fn(), setDisplayName: vi.fn() }))

vi.mock('@hexclave/tanstack-start', () => ({
  HexclaveClientApp: class {
    getUser = stack.getUser
  },
}))

const NEW_NAME = 'Sam'

function stackError(errorCode: string) {
  return Object.assign(new Error(errorCode), { errorCode })
}

function signedIn() {
  stack.getUser.mockResolvedValue({ setDisplayName: stack.setDisplayName })
}

beforeEach(() => {
  stack.getUser.mockReset()
  stack.setDisplayName.mockReset().mockResolvedValue(undefined)
  vi.spyOn(console, 'error').mockImplementation(() => {})
})

describe('saveMyDisplayName', () => {
  it("saves the name on the signed-in member's Stack profile", async () => {
    signedIn()

    const outcome = await saveMyDisplayName(NEW_NAME)

    expect(outcome).toBe('saved')
    expect(stack.setDisplayName).toHaveBeenCalledWith(NEW_NAME)
  })

  it('reports signed-out when the browser has no session', async () => {
    stack.getUser.mockResolvedValue(null)

    expect(await saveMyDisplayName(NEW_NAME)).toBe('signed-out')
  })

  it.each([
    'ACCESS_TOKEN_EXPIRED',
    'INVALID_ACCESS_TOKEN',
    'REFRESH_TOKEN_NOT_FOUND_OR_EXPIRED',
    'USER_AUTHENTICATION_REQUIRED',
  ])('reports signed-out when Stack rejects the save with %s', async (errorCode) => {
    signedIn()
    stack.setDisplayName.mockRejectedValue(stackError(errorCode))

    expect(await saveMyDisplayName(NEW_NAME)).toBe('signed-out')
  })

  it('reports failed for any other Stack error', async () => {
    signedIn()
    stack.setDisplayName.mockRejectedValue(stackError('INTERNAL_SERVER_ERROR'))

    expect(await saveMyDisplayName(NEW_NAME)).toBe('failed')
  })

  it('reports failed when the network request itself fails', async () => {
    stack.getUser.mockRejectedValue(new TypeError('Failed to fetch'))

    expect(await saveMyDisplayName(NEW_NAME)).toBe('failed')
  })
})
