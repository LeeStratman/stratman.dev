import { z } from 'zod'

// A member's player identity: what other Strattyverse members may see. It is a
// read-only projection of the member's Stack profile — name and avatar only,
// never an email address or any other account field.

export const PLAYER_NAME_MAX_LENGTH = 32
export const NAMELESS_PLAYER_NAME = 'New player'

export interface PlayerIdentity {
  memberId: string
  name: string
  isNameless: boolean
  avatarUrl: string | null
}

/** The only Stack profile fields identity may be built from. */
export interface StackProfile {
  id: string
  displayName: string | null
  profileImageUrl: string | null
}

export type PlayerNameError = 'empty' | 'too-long'

export type PlayerNameResult =
  | { ok: true; name: string }
  | { ok: false; error: PlayerNameError }

export function toPlayerIdentity(profile: StackProfile): PlayerIdentity {
  const name = profile.displayName?.trim() ?? ''
  const isNameless = name === ''
  return {
    memberId: profile.id,
    name: isNameless ? NAMELESS_PLAYER_NAME : name,
    isNameless,
    avatarUrl: profile.profileImageUrl || null,
  }
}

/** The letter shown in a default avatar; null when the member has no name. */
export function playerInitial(identity: PlayerIdentity): string | null {
  if (identity.isNameless) return null
  const [firstCharacter] = identity.name
  return firstCharacter.toLocaleUpperCase()
}

export function parsePlayerName(input: string): PlayerNameResult {
  const name = input.trim()
  if (name === '') return { ok: false, error: 'empty' }
  if ([...name].length > PLAYER_NAME_MAX_LENGTH) {
    return { ok: false, error: 'too-long' }
  }
  return { ok: true, name }
}

const memberIdSchema = z.uuid()

/** Hexclave user ids are UUIDs; anything else can't identify a member. */
export function isMemberId(value: string): boolean {
  return memberIdSchema.safeParse(value).success
}
