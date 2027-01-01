import { Link } from '@tanstack/react-router'
import { PlayerAvatar } from '@/components/player-avatar'
import { memberProfilePath, memberSinceLabel } from '@/lib/member-profile'
import type { MemberListEntry } from '@/lib/member-profile'

export interface MembersListProps {
  members: MemberListEntry[]
}

export function MembersList({ members }: MembersListProps) {
  if (members.length === 0) {
    return <p className="text-muted-foreground">No members yet.</p>
  }
  return (
    <ul className="divide-y divide-border/60 rounded-xl border border-border/60 bg-card/60 backdrop-blur">
      {members.map((member) => (
        <li key={member.identity.memberId}>
          <Link
            to={memberProfilePath(member.identity.memberId)}
            className="flex items-center gap-4 px-4 py-3 transition-colors hover:bg-muted/40"
          >
            <PlayerAvatar identity={member.identity} />
            <span className="min-w-0 flex-1">
              <span className="flex items-center gap-2">
                <span className="truncate font-medium">
                  {member.identity.name}
                </span>
                {member.isYou && (
                  <span className="shrink-0 rounded-full border border-primary/40 bg-primary/10 px-2 py-0.5 text-[10px] font-mono uppercase tracking-wider text-primary">
                    You
                  </span>
                )}
              </span>
              <span className="block text-sm text-muted-foreground">
                {memberSinceLabel(member.memberSince)}
              </span>
            </span>
          </Link>
        </li>
      ))}
    </ul>
  )
}
