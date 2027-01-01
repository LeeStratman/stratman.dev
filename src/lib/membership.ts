import '@tanstack/react-start/server-only'

import { eq, min, sql } from 'drizzle-orm'
import { getDb, getSql } from '@/db'
import { appEntitlements, playMembers } from '@/db/schema'

// Listed Strattyverse members: anyone who has opened the Play area (a
// play_members row) or unlocked an app before visits were recorded. A member's
// "member since" is the earliest of those two dates, derived at read time so
// members from before this feature need no backfill. "Last visit" is the most
// recent recorded Play visit, or member since when none was recorded.

export interface MemberSince {
  memberId: string
  memberSince: Date
}

export interface Membership extends MemberSince {
  lastVisit: Date
}

interface DatedMember {
  userId: string
  since: Date
}

let schemaReady: Promise<void> | null = null

// Lazily create the table so a fresh database works without a migration step
// (same pattern as entitlements.ts). app_entitlements is created there.
function ensureSchema() {
  if (!schemaReady) {
    const runSql = getSql()
    schemaReady = (async () => {
      await runSql`
        CREATE TABLE IF NOT EXISTS play_members (
          user_id   text        PRIMARY KEY,
          joined_at timestamptz NOT NULL DEFAULT now()
        )
      `
      await runSql`
        ALTER TABLE play_members
        ADD COLUMN IF NOT EXISTS last_visited_at timestamptz
      `
    })().catch((error) => {
      schemaReady = null
      throw error
    })
  }
  return schemaReady
}

/** Keeps each member's earliest date across both sources. */
export function mergeMemberships(...sources: DatedMember[][]): MemberSince[] {
  const earliest = new Map<string, Date>()
  for (const { userId, since } of sources.flat()) {
    const current = earliest.get(userId)
    if (!current || since < current) earliest.set(userId, since)
  }
  return [...earliest].map(([memberId, memberSince]) => ({
    memberId,
    memberSince,
  }))
}

/** Members without a recorded visit fall back to their member-since date. */
export function withLastVisits(
  members: MemberSince[],
  lastVisits: Map<string, Date | null>,
): Membership[] {
  return members.map((member) => ({
    ...member,
    lastVisit: lastVisits.get(member.memberId) ?? member.memberSince,
  }))
}

// Start of today in UTC, as a timestamptz.
const startOfTodayUtc = sql`date_trunc('day', now() at time zone 'utc') at time zone 'utc'`

// First visit inserts the row; later visits bump last_visited_at at most once
// per UTC day. The database enforces this, so concurrent requests are safe.
export async function recordPlayVisit(memberId: string) {
  await ensureSchema()
  await getDb()
    .insert(playMembers)
    .values({ userId: memberId, lastVisitedAt: sql`now()` })
    .onConflictDoUpdate({
      target: playMembers.userId,
      set: { lastVisitedAt: sql`now()` },
      setWhere: sql`${playMembers.lastVisitedAt} is null or ${playMembers.lastVisitedAt} < ${startOfTodayUtc}`,
    })
}

function selectVisits(memberId?: string) {
  const query = getDb()
    .select({
      userId: playMembers.userId,
      since: playMembers.joinedAt,
      lastVisitedAt: playMembers.lastVisitedAt,
    })
    .from(playMembers)
  return memberId ? query.where(eq(playMembers.userId, memberId)) : query
}

function selectFirstUnlocks(memberId?: string) {
  const query = getDb()
    .select({
      userId: appEntitlements.userId,
      since: min(appEntitlements.createdAt),
    })
    .from(appEntitlements)
  const filtered = memberId
    ? query.where(eq(appEntitlements.userId, memberId))
    : query
  return filtered.groupBy(appEntitlements.userId)
}

async function readMemberships(memberId?: string) {
  await ensureSchema()
  const [visits, firstUnlocks] = await Promise.all([
    selectVisits(memberId),
    selectFirstUnlocks(memberId),
  ])
  const datedUnlocks = firstUnlocks.flatMap(({ userId, since }) =>
    since ? [{ userId, since }] : [],
  )
  const lastVisits = new Map(
    visits.map(({ userId, lastVisitedAt }) => [userId, lastVisitedAt]),
  )
  return withLastVisits(mergeMemberships(visits, datedUnlocks), lastVisits)
}

export function listMemberships(): Promise<Membership[]> {
  return readMemberships()
}

export async function getMembership(
  memberId: string,
): Promise<Membership | null> {
  const memberships = await readMemberships(memberId)
  return memberships.at(0) ?? null
}
