import { Link } from "@tanstack/react-router"
import { ExternalLink, Gamepad2 } from "lucide-react"
import type { ReactNode } from "react"
import {
  NavigationMenu,
  NavigationMenuContent,
  NavigationMenuItem,
  NavigationMenuLink,
  NavigationMenuList,
  NavigationMenuTrigger,
} from "@/components/ui/navigation-menu"
import {
  appItems,
  isWritingActive,
  isSectionActive,
  navTextClass,
  usePathname,
} from "@/components/header-nav"
import type { AppNavItem } from "@/components/header-nav"
import { hasArticles } from "@/lib/data"
import { HUB_PATH } from "@/lib/site-hosts"

const menuLinkClass =
  "flex items-start gap-3 rounded-md p-3 transition-colors hover:bg-accent/50"

export function DesktopNav() {
  const pathname = usePathname()
  const isActive = (section: `/${string}`) => isSectionActive(pathname, section)

  return (
    <NavigationMenu viewport={false} className="hidden md:flex">
      <NavigationMenuList>
        <TopLevelLink to="/about" label="About" isActive={isActive("/about")} />

        <TopLevelLink to="/projects" label="Projects" isActive={isActive("/projects")} />

        {hasArticles && (
          <TopLevelLink to={HUB_PATH} label="Writing" isActive={isWritingActive(pathname)} />
        )}

        {appItems.length > 0 ? (
          <NavMenuSection
            label="Apps"
            isActive={isActive("/play")}
            contentClassName="md:left-auto md:right-0"
          >
            <div className="grid w-[520px] grid-cols-2">
              {appItems.map((item) => (
                <AppNavLink key={item.slug} {...item} />
              ))}
            </div>
            <NavigationMenuLink asChild>
              <Link
                to="/play"
                className="mt-1 flex items-center justify-center gap-1.5 rounded-md border-t border-border/40 p-3 text-xs font-medium text-muted-foreground transition-colors hover:text-foreground"
              >
                <Gamepad2 className="h-3.5 w-3.5" />
                Open the Play hub
              </Link>
            </NavigationMenuLink>
          </NavMenuSection>
        ) : (
          <TopLevelLink to="/play" label="Play" isActive={isActive("/play")} />
        )}

      </NavigationMenuList>
    </NavigationMenu>
  )
}

function TopLevelLink({ to, label, isActive }: { to: string; label: string; isActive: boolean }) {
  return (
    <NavigationMenuItem>
      <NavigationMenuLink asChild>
        <Link
          to={to}
          className={`inline-flex h-9 items-center justify-center rounded-md bg-transparent px-4 py-2 text-sm font-medium transition-colors ${navTextClass(
            isActive,
          )}`}
        >
          {label}
        </Link>
      </NavigationMenuLink>
    </NavigationMenuItem>
  )
}

interface NavMenuSectionProps {
  label: string
  isActive: boolean
  contentClassName?: string
  children: ReactNode
}

function NavMenuSection({ label, isActive, contentClassName, children }: NavMenuSectionProps) {
  return (
    <NavigationMenuItem>
      <NavigationMenuTrigger className={`bg-transparent text-sm ${navTextClass(isActive)}`}>
        {label}
      </NavigationMenuTrigger>
      <NavigationMenuContent className={contentClassName}>{children}</NavigationMenuContent>
    </NavigationMenuItem>
  )
}

function AppNavLink(item: AppNavItem) {
  const content = <AppNavLinkContent {...item} />
  return (
    <NavigationMenuLink asChild>
      {item.isExternal ? (
        <a href={item.href} target="_blank" rel="noopener noreferrer" className={menuLinkClass}>
          {content}
        </a>
      ) : (
        <Link to={item.href} className={menuLinkClass}>
          {content}
        </Link>
      )}
    </NavigationMenuLink>
  )
}

function AppNavLinkContent({ label, description, status, isExternal, icon: Icon }: AppNavItem) {
  const statusClass =
    status === "Live" ? "bg-primary/10 text-primary" : "bg-muted/60 text-muted-foreground"
  return (
    <>
      <Icon className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
      <div className="min-w-0">
        <div className="flex items-center gap-1.5">
          <span className="text-sm font-medium text-foreground">{label}</span>
          {isExternal && <ExternalLink className="h-3 w-3 shrink-0 text-muted-foreground" />}
          <span
            className={`ml-auto shrink-0 rounded-full px-1.5 py-0.5 text-[10px] font-mono uppercase tracking-wider ${statusClass}`}
          >
            {status}
          </span>
        </div>
        <div className="line-clamp-2 text-xs text-muted-foreground">{description}</div>
      </div>
    </>
  )
}
