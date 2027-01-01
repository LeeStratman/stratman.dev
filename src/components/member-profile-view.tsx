import { Link } from '@tanstack/react-router'
import { ArrowUpRight } from 'lucide-react'
import { PlayerAvatar } from '@/components/player-avatar'
import { Button } from '@/components/ui/button'
import { memberSinceLabel } from '@/lib/member-profile'
import type { MemberProfile } from '@/lib/member-profile'
import { isExternalHref, serviceHref } from '@/lib/strattyverse'
import type { Service } from '@/lib/strattyverse'

export interface MemberProfileViewProps {
  profile: MemberProfile
  isYou: boolean
  onEdit: () => void
}

export function MemberProfileView({
  profile,
  isYou,
  onEdit,
}: MemberProfileViewProps) {
  const { identity } = profile
  return (
    <article>
      <header className="mb-10 flex flex-wrap items-center gap-5">
        <PlayerAvatar identity={identity} size="lg" />
        <div className="min-w-0 flex-1">
          <h1 className="break-words text-3xl font-bold tracking-tight md:text-4xl">
            {identity.name}
          </h1>
          <p className="mt-1 text-muted-foreground">
            {memberSinceLabel(profile.memberSince)}
          </p>
        </div>
        {isYou && (
          <Button type="button" variant="outline" onClick={onEdit}>
            Edit
          </Button>
        )}
      </header>

      <section aria-labelledby="unlocked-apps">
        <h2 id="unlocked-apps" className="mb-4 text-lg font-semibold">
          Unlocked apps
        </h2>
        {profile.unlockedApps.length > 0 ? (
          <ul className="grid gap-3 sm:grid-cols-2">
            {profile.unlockedApps.map((service) => (
              <li key={service.slug}>
                <UnlockedAppLink service={service} />
              </li>
            ))}
          </ul>
        ) : (
          <NoUnlockedApps isYou={isYou} name={identity.name} />
        )}
      </section>
    </article>
  )
}

const APP_LINK_CLASS =
  'flex items-center justify-between gap-3 rounded-lg border border-border/60 bg-card/60 px-4 py-3 backdrop-blur transition-colors hover:border-primary/60'

// Opens exactly like the hub's "Open": another domain in a new tab, this site
// in the same tab.
function UnlockedAppLink({ service }: { service: Service }) {
  const href = serviceHref(service)
  const content = (
    <>
      <span className="font-medium">{service.title}</span>
      <ArrowUpRight aria-hidden className="h-4 w-4 text-muted-foreground" />
    </>
  )
  return isExternalHref(href) ? (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      className={APP_LINK_CLASS}
    >
      {content}
    </a>
  ) : (
    <Link to={href} className={APP_LINK_CLASS}>
      {content}
    </Link>
  )
}

function NoUnlockedApps({ isYou, name }: { isYou: boolean; name: string }) {
  if (!isYou) {
    return (
      <p className="text-muted-foreground">
        {name} hasn&rsquo;t unlocked any apps yet.
      </p>
    )
  }
  return (
    <p className="text-muted-foreground">
      You haven&rsquo;t unlocked any apps yet.{' '}
      <Link
        to="/play"
        className="text-primary underline-offset-4 hover:underline"
      >
        Browse the Play hub
      </Link>
    </p>
  )
}
