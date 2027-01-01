import { neon } from '@neondatabase/serverless'
import { drizzle } from 'drizzle-orm/neon-http'

import * as schema from './schema'

// Same Neon database the rest of the Strattyverse uses (e.g. the movie app).
// Read lazily so module-level evaluation never touches env (edge-safe).
function readDatabaseUrl(): string {
  const url = process.env.DATABASE_URL
  if (!url) {
    throw new Error(
      'DATABASE_URL is not set. Add the shared Neon connection string to .env.local (see .env.example).',
    )
  }
  return url
}

/** Raw tagged-template client for schema bootstrap / one-off SQL. */
export function getSql() {
  return neon(readDatabaseUrl())
}

export function getDb() {
  return drizzle(getSql(), { schema })
}
