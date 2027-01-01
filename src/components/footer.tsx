import { Mail } from "lucide-react";
import { GithubIcon } from "@/components/github-icon";
import { StarLog } from "@/components/star-log";
import { siteLinks } from "@/lib/site";

const linkClass = "text-muted-foreground transition-colors hover:text-primary";

export function Footer() {
  return (
    <footer className="border-t border-border px-6 py-12">
      <div className="mx-auto max-w-5xl">
        <div className="flex items-center justify-center gap-6">
          <a
            href={siteLinks.github}
            target="_blank"
            rel="noopener noreferrer"
            aria-label="GitHub"
            className={linkClass}>
            <GithubIcon className="h-5 w-5" />
          </a>
          {siteLinks.email && (
            <a href={`mailto:${siteLinks.email}`} aria-label="Email" className={linkClass}>
              <Mail className="h-5 w-5" />
            </a>
          )}
          <StarLog />
        </div>
      </div>
    </footer>
  );
}
