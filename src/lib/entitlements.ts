import '@tanstack/react-start/server-only'

import { getDb, getSql } from '@/db'
import { appEntitlements } from '@/db/schema'
import { eq } from 'drizzle-orm'

// Per-app access for the single Strattyverse account. Rows are keyed by the
// Stack Auth user id (the same id the movie app stores on its own tables).

let schemaReady: Promise<void> | null = null

// Lazily create the table so the app works against a fresh database without a
// separate migration step. Drizzle migrations in
// ./drizzle are the source of truth for production.
function ensureSchema() {
  if (!schemaReady) {
    const sql = getSql()
    schemaReady = (async () => {
      await sql`
        CREATE TABLE IF NOT EXISTS app_entitlements (
          user_id    text        NOT NULL,
          slug       text        NOT NULL,
          created_at timestamptz NOT NULL DEFAULT now(),
          PRIMARY KEY (user_id, slug)
        )
      `
    })().catch((error) => {
      schemaReady = null
      throw error
    })
  }
  return schemaReady
}

export async function getEntitlements(userId: string): Promise<string[]> {
  await ensureSchema()
  const rows = await getDb()
    .select({ slug: appEntitlements.slug })
    .from(appEntitlements)
    .where(eq(appEntitlements.userId, userId))
  return rows.map((row) => row.slug)
}

export async function addEntitlement(userId: string, slug: string) {
  await ensureSchema()
  await getDb()
    .insert(appEntitlements)
    .values({ userId, slug })
    .onConflictDoNothing()
}

export async function addEntitlements(userId: string, slugs: string[]) {
  if (slugs.length === 0) return
  await ensureSchema()
  await getDb()
    .insert(appEntitlements)
    .values(slugs.map((slug) => ({ userId, slug })))
    .onConflictDoNothing()
}

/** Every unlock, for owner reporting (one query for all members). */
export async function listAllEntitlements() {
  await ensureSchema()
  return getDb()
    .select({ userId: appEntitlements.userId, slug: appEntitlements.slug })
    .from(appEntitlements)
}
