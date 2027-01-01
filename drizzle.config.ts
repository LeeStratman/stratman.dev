import { config } from 'dotenv'
import { defineConfig } from 'drizzle-kit'

config({ path: ['.env.local', '.env'] })

export default defineConfig({
  out: './drizzle',
  schema: './src/db/schema.ts',
  dialect: 'postgresql',
  // The Neon database is shared with the rest of the Strattyverse (e.g.
  // FlickStack's watchlist/watched_movies/... tables). Without this allowlist,
  // `drizzle-kit push` diffs the whole public schema and offers to DROP every
  // table this app doesn't define. List each table from src/db/schema.ts here.
  tablesFilter: ['app_entitlements', 'play_members'],
  dbCredentials: {
    url: process.env.DATABASE_URL!,
  },
})
