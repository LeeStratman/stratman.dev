import '@tanstack/react-start/server-only'

import { hexclaveServerApp } from '@/lib/hexclave.server'

const USERS_PAGE_SIZE = 1000

/** Every user in the Hexclave project, reading all pages. */
export async function listProjectUsers() {
  const users = []
  let cursor: string | undefined
  do {
    const page = await hexclaveServerApp.listUsers({
      limit: USERS_PAGE_SIZE,
      cursor,
    })
    users.push(...page)
    cursor = page.nextCursor ?? undefined
  } while (cursor)
  return users
}
