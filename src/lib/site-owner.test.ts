import { afterEach, describe, expect, it, vi } from 'vitest'
import { isSiteOwner } from '@/lib/site-owner.server'

const OWNER_ID = '0b9a6f3e-2c1d-4e5f-8a7b-1c2d3e4f5a60'
const OTHER_ID = '7d4c2b1a-9e8f-4a3b-8c2d-6e5f4a3b2c10'

afterEach(() => {
  vi.unstubAllEnvs()
})

describe('isSiteOwner', () => {
  it("recognises the owner's account", () => {
    vi.stubEnv('SITE_OWNER_USER_ID', OWNER_ID)

    expect(isSiteOwner(OWNER_ID)).toBe(true)
  })

  it('rejects any other account', () => {
    vi.stubEnv('SITE_OWNER_USER_ID', OWNER_ID)

    expect(isSiteOwner(OTHER_ID)).toBe(false)
  })

  it.each([undefined, '', '   '])(
    'treats nobody as the owner when the variable is %j',
    (value) => {
      vi.stubEnv('SITE_OWNER_USER_ID', value)

      expect(isSiteOwner('')).toBe(false)
    },
  )
})
