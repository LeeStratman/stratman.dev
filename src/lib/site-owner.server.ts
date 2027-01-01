import '@tanstack/react-start/server-only'

// The site owner is the one account whose Hexclave user id is in
// SITE_OWNER_USER_ID (server-only — never VITE_-prefixed). Fails closed: with
// the variable unset or blank, nobody is the owner.
export function isSiteOwner(userId: string): boolean {
  const ownerId = process.env.SITE_OWNER_USER_ID?.trim()
  return Boolean(ownerId) && userId === ownerId
}
