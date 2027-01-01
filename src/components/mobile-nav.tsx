import { Link } from "@tanstack/react-router"
import { ExternalLink, Gamepad2 } from "lucide-react"
import type { ReactNode } from "react"
import { MobileAuthControls } from "@/components/auth-controls"
import {
  appItems,
  isWritingActive,
  hasAccountControls,
  isSectionActive,
  mobileNavTextClass,
  useHostKind,
  usePathname,
} from "@/components/header-nav"
import type { AppNavItem } from "@/components/header-nav"
import { hasArticles } from "@/lib/data"
import { HUB_PATH } from "@/lib/site-hosts"
import { hasGames } from "@/lib/strattyverse"

interface MobileNavProps {
  onNavigate: () => void
}

export function MobileNav({ onNavigate }: MobileNavProps) {
  const pathname = usePathname()
  const hostKind = useHostKind()
  const isActive = (section: `/${string}`) => isSectionActive(pathname, section)

  return (
    <div className="border-t border-border/40 bg-background/95 backdrop-blur-md md:hidden">
      <nav className="mx-auto max-w-5xl px-6 py-4 space-y-4">
        <div className="space-y-1">
          <MobileTopLink to="/about" label="About" isActive={isActive("/about")} onNavigate={onNavigate} />
          <MobileTopLink to="/projects" label="Projects" isActive={isActive("/projects")} onNavigate={onNavigate} />
          {hasArticles && (
            <MobileTopLink to={HUB_PATH} label="Writing" isActive={isWritingActive(pathname)} onNavigate={onNavigate} />
          )}
        </div>

        {hasGames && (
          <MobileNavSection title="Apps">
            <div className="grid grid-cols-2 gap-1">
              {appItems.map((item) => (
                <MobileAppLink key={item.slug} item={item} onNavigate={onNavigate} />
              ))}
            </div>
            <Link
              to="/play"
              onClick={onNavigate}
              className={`mt-1 flex items-center gap-2 rounded-md px-3 py-2 text-sm transition-colors ${mobileNavTextClass(
                isActive("/play"),
              )}`}
            >
              <Gamepad2 className="h-4 w-4" />
              Play hub
            </Link>
          </MobileNavSection>
        )}

        {hasAccountControls(hostKind) && (
          <div className="border-t border-border/40 pt-4">
            <MobileAuthControls onNavigate={onNavigate} />
          </div>
        )}
      </nav>
    </div>
  )
}

function MobileNavSection({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div>
      <p className="mb-2 text-xs font-mono uppercase tracking-widest text-muted-foreground">
        {title}
      </p>
      {children}
    </div>
  )
}

interface MobileTopLinkProps {
  to: string
  label: string
  isActive: boolean
  onNavigate: () => void
}

function MobileTopLink({ to, label, isActive, onNavigate }: MobileTopLinkProps) {
  return (
    <Link
      to={to}
      onClick={onNavigate}
      className={`block rounded-md px-3 py-2 text-sm transition-colors ${mobileNavTextClass(isActive)}`}
    >
      {label}
    </Link>
  )
}

const mobileAppLinkClass =
  "flex items-center gap-2 rounded-md px-3 py-2 text-sm text-muted-foreground transition-colors hover:text-foreground"

function MobileAppLink({ item, onNavigate }: { item: AppNavItem; onNavigate: () => void }) {
  const Icon = item.icon
  if (item.isExternal) {
    return (
      <a
        href={item.href}
        target="_blank"
        rel="noopener noreferrer"
        onClick={onNavigate}
        className={mobileAppLinkClass}
      >
        <Icon className="h-4 w-4 shrink-0" />
        <span className="truncate">{item.label}</span>
        <ExternalLink className="ml-auto h-3 w-3 shrink-0" />
      </a>
    )
  }
  return (
    <Link to={item.href} onClick={onNavigate} className={mobileAppLinkClass}>
      <Icon className="h-4 w-4 shrink-0" />
      <span className="truncate">{item.label}</span>
    </Link>
  )
}
