import { Link } from '@tanstack/react-router'
import { ArrowUpRight, Check, Folder, Lock } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { isExternalHref, serviceHref } from '@/lib/strattyverse'
import type { Service, ServiceStatus } from '@/lib/strattyverse'

const statusStyles: Record<ServiceStatus, string> = {
  Live: 'border-primary/40 bg-primary/10 text-primary',
  'In progress': 'border-rose/40 bg-rose/10 text-rose-ink',
  Rebuilding: 'border-solar/40 bg-solar/10 text-solar',
  Concept: 'border-border/60 bg-muted/40 text-muted-foreground',
}

interface ServiceCardProps {
  service: Service
  isUnlocked: boolean
  isUnlocking: boolean
  onUnlock: (slug: string) => void
}

export function ServiceCard(props: ServiceCardProps) {
  const { service, isUnlocked } = props
  return (
    <Card className="flex h-full flex-col overflow-hidden bg-card">
      <div className="relative flex aspect-video items-center justify-center bg-muted/50">
        <Folder className="h-12 w-12 text-primary/40" />
        <div className="absolute right-3 top-3">
          <AccessBadge isUnlocked={isUnlocked} />
        </div>
      </div>

      <CardContent className="flex flex-1 flex-col p-5">
        <div className="mb-3 flex items-center justify-between gap-2">
          <h2 className="font-semibold leading-tight">{service.title}</h2>
          <Badge
            variant="outline"
            className={`shrink-0 text-[10px] font-mono uppercase tracking-wider ${statusStyles[service.status]}`}
          >
            {service.status}
          </Badge>
        </div>

        <p className="mb-4 flex-1 text-sm leading-relaxed text-muted-foreground">
          {service.description}
        </p>

        <div className="mb-4 flex flex-wrap gap-1.5">
          {service.tech.map((tech) => (
            <Badge key={tech} variant="secondary" className="text-xs">
              {tech}
            </Badge>
          ))}
        </div>

        <ServiceAction {...props} />
      </CardContent>
    </Card>
  )
}

function AccessBadge({ isUnlocked }: { isUnlocked: boolean }) {
  if (isUnlocked) {
    return (
      <span className="flex items-center gap-1 rounded-full border border-primary/40 bg-primary/10 px-2 py-0.5 text-[10px] font-mono uppercase tracking-wider text-primary">
        <Check className="h-3 w-3" />
        Unlocked
      </span>
    )
  }
  return (
    <span className="flex items-center gap-1 rounded-full border border-border/60 bg-background/80 px-2 py-0.5 text-[10px] font-mono uppercase tracking-wider text-muted-foreground">
      <Lock className="h-3 w-3" />
      Locked
    </span>
  )
}

function ServiceAction({
  service,
  isUnlocked,
  isUnlocking,
  onUnlock,
}: ServiceCardProps) {
  if (!isUnlocked) {
    return (
      <Button
        type="button"
        variant="outline"
        className="w-full gap-2"
        disabled={isUnlocking}
        onClick={() => onUnlock(service.slug)}
      >
        <Lock className="h-4 w-4" />
        {isUnlocking ? 'Unlocking…' : 'Unlock'}
      </Button>
    )
  }

  const href = serviceHref(service)
  const openLabel = (
    <>
      Open
      <ArrowUpRight className="h-4 w-4" />
    </>
  )
  return (
    <Button asChild className="w-full gap-2">
      {isExternalHref(href) ? (
        <a href={href} target="_blank" rel="noopener noreferrer">
          {openLabel}
        </a>
      ) : (
        <Link to={href}>{openLabel}</Link>
      )}
    </Button>
  )
}
