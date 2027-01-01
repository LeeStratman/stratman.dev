import { Link } from "@tanstack/react-router"
import { useState } from "react"
import { Menu, X } from "lucide-react"
import { DesktopAuthControls } from "@/components/auth-controls"
import { DesktopNav } from "@/components/desktop-nav"
import { GithubIcon } from "@/components/github-icon"
import { GlobalSearch } from "@/components/global-search"
import { hasAccountControls, useHostKind } from "@/components/header-nav"
import { MobileNav } from "@/components/mobile-nav"
import { siteLinks } from "@/lib/site"

export function Header() {
  const [isMobileOpen, setIsMobileOpen] = useState(false)
  const closeMobileNav = () => setIsMobileOpen(false)
  const hostKind = useHostKind()

  return (
    <header className="page-transition-frame fixed left-0 top-0 z-50 w-full border-b border-border/40 bg-background/80 backdrop-blur-md">
      <div className="mx-auto flex max-w-5xl items-center justify-between px-6 py-4">
        <Link to="/" className="text-lg font-semibold tracking-tight">
          <span className="text-primary">{"<"}</span>
          stratman.dev
          <span className="text-primary">{" />"}</span>
        </Link>

        <DesktopNav />

        <div className="flex items-center gap-3">
          <GlobalSearch />
          <div className="h-5 w-px bg-border" />
          <a
            href={siteLinks.github}
            target="_blank"
            rel="noopener noreferrer"
            aria-label="GitHub"
            className="text-muted-foreground transition-colors hover:text-primary"
          >
            <GithubIcon className="h-5 w-5" />
          </a>

          {hasAccountControls(hostKind) && <DesktopAuthControls />}

          <button
            className="ml-1 md:hidden text-muted-foreground hover:text-foreground"
            onClick={() => setIsMobileOpen((isOpen) => !isOpen)}
            aria-label="Toggle menu"
            aria-expanded={isMobileOpen}
          >
            {isMobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {isMobileOpen && <MobileNav onNavigate={closeMobileNav} />}
    </header>
  )
}
