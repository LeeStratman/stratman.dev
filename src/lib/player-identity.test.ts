import { describe, expect, it } from 'vitest'
import {
  NAMELESS_PLAYER_NAME,
  isMemberId,
  PLAYER_NAME_MAX_LENGTH,
  parsePlayerName,
  playerInitial,
  toPlayerIdentity,
} from '@/lib/player-identity'
import type { StackProfile } from '@/lib/player-identity'

const MEMBER_ID = 'member-123'
const MEMBER_UUID = '7d4c2b1a-9e8f-4a3b-8c2d-6e5f4a3b2c10'
const AVATAR_URL = 'https://cdn.example.com/sam.png'

function profile(overrides: Partial<StackProfile> = {}): StackProfile {
  return {
    id: MEMBER_ID,
    displayName: 'Sam Rivera',
    profileImageUrl: AVATAR_URL,
    ...overrides,
  }
}

describe('toPlayerIdentity', () => {
  it('uses the trimmed display name and profile image', () => {
    const identity = toPlayerIdentity(profile({ displayName: '  Sam Rivera ' }))

    expect(identity).toEqual({
      memberId: MEMBER_ID,
      name: 'Sam Rivera',
      isNameless: false,
      avatarUrl: AVATAR_URL,
    })
  })

  it.each([
    ['missing', null],
    ['empty', ''],
    ['whitespace-only', '   '],
  ])('treats a %s display name as nameless "New player"', (_label, displayName) => {
    const identity = toPlayerIdentity(profile({ displayName }))

    expect(identity.isNameless).toBe(true)
    expect(identity.name).toBe(NAMELESS_PLAYER_NAME)
  })

  it('has no avatar URL when the member has no profile image', () => {
    const identity = toPlayerIdentity(profile({ profileImageUrl: null }))

    expect(identity.avatarUrl).toBeNull()
  })

  it('carries only identity fields even when given a full account object', () => {
    const stackUser = { ...profile(), primaryEmail: 'sam@example.com' }

    const identity = toPlayerIdentity(stackUser)

    expect(Object.keys(identity).sort()).toEqual(
      ['avatarUrl', 'isNameless', 'memberId', 'name'],
    )
    expect(JSON.stringify(identity)).not.toContain('sam@example.com')
  })
})

describe('playerInitial', () => {
  it('is the upper-cased first letter of the name', () => {
    const identity = toPlayerIdentity(profile({ displayName: 'sam' }))

    expect(playerInitial(identity)).toBe('S')
  })

  it('is null for a nameless member', () => {
    const identity = toPlayerIdentity(profile({ displayName: null }))

    expect(playerInitial(identity)).toBeNull()
  })
})

describe('parsePlayerName', () => {
  it('accepts a name and returns it trimmed', () => {
    expect(parsePlayerName('  Sam  ')).toEqual({ ok: true, name: 'Sam' })
  })

  it.each(['', '    '])('rejects %j as empty', (input) => {
    expect(parsePlayerName(input)).toEqual({ ok: false, error: 'empty' })
  })

  it('accepts a name at exactly the length limit', () => {
    const name = 'a'.repeat(PLAYER_NAME_MAX_LENGTH)

    expect(parsePlayerName(name)).toEqual({ ok: true, name })
  })

  it('rejects a name one character over the limit', () => {
    const name = 'a'.repeat(PLAYER_NAME_MAX_LENGTH + 1)

    expect(parsePlayerName(name)).toEqual({ ok: false, error: 'too-long' })
  })

  it('counts surrounding whitespace out of the limit', () => {
    const name = ` ${'a'.repeat(PLAYER_NAME_MAX_LENGTH)} `

    expect(parsePlayerName(name).ok).toBe(true)
  })

  it('counts an emoji as one character', () => {
    const name = '🚀'.repeat(PLAYER_NAME_MAX_LENGTH)

    expect(parsePlayerName(name).ok).toBe(true)
  })
})

describe('isMemberId', () => {
  it('accepts a Hexclave user id', () => {
    expect(isMemberId(MEMBER_UUID)).toBe(true)
  })

  it.each(['member-123', '', 'not-a-uuid-at-all'])('rejects %j', (value) => {
    expect(isMemberId(value)).toBe(false)
  })
})
