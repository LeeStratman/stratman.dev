import { UserRound } from 'lucide-react'
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'
import { playerInitial } from '@/lib/player-identity'
import type { PlayerIdentity } from '@/lib/player-identity'
import { cn } from '@/lib/utils'

export interface PlayerAvatarProps {
  identity: PlayerIdentity
  size?: 'sm' | 'md' | 'lg'
  className?: string
}

const SIZE_CLASSES: Record<NonNullable<PlayerAvatarProps['size']>, string> = {
  sm: 'size-7 text-xs',
  md: 'size-9 text-sm',
  lg: 'size-14 text-xl',
}

const HUE_STEPS = 360

/** A stable hue per member so nameless players are still told apart. */
function memberHue(memberId: string) {
  let hash = 0
  for (const character of memberId) {
    hash = (hash * 31 + character.charCodeAt(0)) % HUE_STEPS
  }
  return hash
}

// Decorative: the member's name is always shown next to it.
export function PlayerAvatar({ identity, size = 'md', className }: PlayerAvatarProps) {
  const initial = playerInitial(identity)
  return (
    <Avatar aria-hidden className={cn(SIZE_CLASSES[size], className)}>
      {identity.avatarUrl && <AvatarImage src={identity.avatarUrl} alt="" />}
      {initial ? (
        <AvatarFallback data-avatar-fallback="initial" className="font-semibold">
          {initial}
        </AvatarFallback>
      ) : (
        <AvatarFallback
          data-avatar-fallback="generated"
          className="text-white"
          style={{ backgroundColor: `oklch(0.62 0.13 ${memberHue(identity.memberId)})` }}
        >
          <UserRound className="size-3/5" />
        </AvatarFallback>
      )}
    </Avatar>
  )
}
