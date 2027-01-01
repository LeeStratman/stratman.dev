import { Link } from '@tanstack/react-router'
import { PlayerAvatar } from '@/components/player-avatar'
import { joinedLabel, lastVisitLabel } from '@/lib/member-overview'
import type { MemberOverview, OverviewMember } from '@/lib/member-overview'
import { memberProfilePath } from '@/lib/member-profile'

export interface MemberOverviewViewProps {
  overview: MemberOverview
}

export function MemberOverviewView({ overview }: MemberOverviewViewProps) {
  return (
    <div className="space-y-12">
      <section aria-labelledby="overview-members">
        <div className="mb-4 flex items-baseline justify-between gap-4">
          <h2 id="overview-members" className="text-lg font-semibold">
            Members
          </h2>
          <p className="font-mono text-sm text-muted-foreground">
            {overview.totalMembers}{' '}
            {overview.totalMembers === 1 ? 'member' : 'members'}
          </p>
        </div>
        <MembersTable members={overview.members} />
      </section>

      <section aria-labelledby="overview-uptake">
        <h2 id="overview-uptake" className="mb-4 text-lg font-semibold">
          App uptake
        </h2>
        {overview.uptake.length > 0 ? (
          <ul className="grid gap-3 sm:grid-cols-2">
            {overview.uptake.map(({ app, unlockedBy, of }) => (
              <li
                key={app.slug}
                className="flex items-center justify-between gap-3 rounded-lg border border-border/60 bg-card/60 px-4 py-3 backdrop-blur"
              >
                <span className="font-medium">{app.title}</span>
                <span className="font-mono text-sm text-muted-foreground">
                  {unlockedBy} of {of} members unlocked
                </span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-muted-foreground">No apps in the catalog.</p>
        )}
      </section>
    </div>
  )
}

function MembersTable({ members }: { members: OverviewMember[] }) {
  if (members.length === 0) {
    return <p className="text-muted-foreground">No members yet.</p>
  }
  return (
    <div className="overflow-x-auto rounded-xl border border-border/60 bg-card/60 backdrop-blur">
      <table className="w-full text-left text-sm">
        <thead className="border-b border-border/60 text-muted-foreground">
          <tr>
            <th scope="col" className="px-4 py-3 font-medium">
              Member
            </th>
            <th scope="col" className="px-4 py-3 font-medium">
              Email
            </th>
            <th scope="col" className="px-4 py-3 font-medium">
              Joined
            </th>
            <th scope="col" className="px-4 py-3 font-medium">
              Last visit
            </th>
            <th scope="col" className="px-4 py-3 font-medium">
              Unlocked apps
            </th>
          </tr>
        </thead>
        <tbody className="divide-y divide-border/60">
          {members.map((member) => (
            <tr key={member.identity.memberId}>
              <td className="px-4 py-3">
                <Link
                  to={memberProfilePath(member.identity.memberId)}
                  className="flex items-center gap-3 hover:underline"
                >
                  <PlayerAvatar identity={member.identity} size="sm" />
                  <span className="font-medium">{member.identity.name}</span>
                </Link>
              </td>
              <td className="px-4 py-3 text-muted-foreground">
                {member.email ?? '—'}
              </td>
              <td className="whitespace-nowrap px-4 py-3 text-muted-foreground">
                {joinedLabel(member.memberSince)}
              </td>
              <td className="whitespace-nowrap px-4 py-3">
                {lastVisitLabel(member.lastVisit)}
              </td>
              <td className="px-4 py-3 text-muted-foreground">
                {member.unlockedApps.length > 0
                  ? member.unlockedApps.map((app) => app.title).join(', ')
                  : 'None'}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
