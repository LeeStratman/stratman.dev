import { pgTable, text, timestamp, primaryKey } from 'drizzle-orm/pg-core'

// Per-app access for the single Strattyverse account. Rows are keyed by the
// Stack Auth user id (the same id the movie app stores on its own tables).
export const appEntitlements = pgTable(
  'app_entitlements',
  {
    userId: text('user_id').notNull(),
    slug: text('slug').notNull(),
    createdAt: timestamp('created_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [primaryKey({ columns: [table.userId, table.slug] })],
)

// Strattyverse members who have opened the Play area, keyed by Hexclave user
// id. A member is "listed" (members list, viewable profile) once they have a
// row here or any unlock in app_entitlements.
export const playMembers = pgTable('play_members', {
  userId: text('user_id').primaryKey(),
  joinedAt: timestamp('joined_at', { withTimezone: true })
    .notNull()
    .defaultNow(),
  // Most recent Play visit, updated at most once per UTC day. Null for rows
  // recorded before last visits were tracked.
  lastVisitedAt: timestamp('last_visited_at', { withTimezone: true }),
})
