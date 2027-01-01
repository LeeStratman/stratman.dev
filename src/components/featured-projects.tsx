import { ArrowRight, Folder } from "lucide-react"
import { Link } from "@tanstack/react-router"
import { Badge } from "@/components/ui/badge"
import { Card, CardContent } from "@/components/ui/card"
import { ProjectLogo } from "@/components/project-logos"
import { getProjects } from "@/lib/data"
import { hasGames } from "@/lib/strattyverse"
import type { ServiceStatus } from "@/lib/strattyverse"

const statusStyles: Record<ServiceStatus, string> = {
  Live: "border-primary/40 bg-primary/10 text-primary",
  "In progress": "border-rose/40 bg-rose/10 text-rose-ink",
  Rebuilding: "border-solar/40 bg-solar/10 text-solar",
  Concept: "border-border/60 bg-muted/40 text-muted-foreground",
}

const projects = getProjects()

export function FeaturedProjects() {
  return (
    <section id="projects" className="scroll-mt-20 px-6 py-16 md:py-24">
      <div className="mx-auto max-w-5xl">
        <h2 className="mb-3 flex items-center gap-4 text-2xl font-semibold">
          Projects
          <span className="h-px flex-1 bg-border" />
        </h2>
        <p className="mb-12 max-w-2xl text-sm text-muted-foreground leading-relaxed">
          Standalone apps I build to push browser APIs and the web platform.
          Each one runs on its own, with its own accounts.
        </p>

        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {projects.map((project) => (
            <Link
              key={project.slug}
              to="/projects/$slug"
              params={{ slug: project.slug }}
              className="block h-full">
              <Card className="group flex h-full flex-col gap-0 overflow-hidden bg-card py-0 transition-all duration-300 hover:border-primary/50 hover:shadow-lg">
                <div className="flex aspect-video items-center justify-center bg-muted/50">
                  <ProjectLogo
                    slug={project.slug}
                    className="h-16 w-16 transition-transform duration-300 group-hover:scale-105"
                    fallback={<Folder className="h-12 w-12 text-primary/40" />}
                  />
                </div>

                <CardContent className="flex flex-1 flex-col p-5">
                  <div className="mb-3 flex items-center justify-between gap-2">
                    <h3 className="font-semibold leading-tight transition-colors group-hover:text-primary">
                      {project.title}
                    </h3>
                    <Badge
                      variant="outline"
                      className={`shrink-0 text-[10px] font-mono uppercase tracking-wider ${
                        statusStyles[project.status]
                      }`}
                    >
                      {project.status}
                    </Badge>
                  </div>

                  <p className="mb-4 flex-1 text-sm leading-relaxed text-muted-foreground">
                    {project.description}
                  </p>

                  <div className="flex flex-wrap gap-1.5">
                    {project.tags.map((tag) => (
                      <Badge key={tag} variant="secondary" className="text-xs">
                        {tag}
                      </Badge>
                    ))}
                  </div>
                </CardContent>
              </Card>
            </Link>
          ))}
        </div>

        {hasGames && (
          <div className="mt-12 text-center">
            <Link
              to="/play"
              className="inline-flex items-center gap-2 font-mono text-sm text-primary hover:underline"
            >
              Play games in the Strattyverse
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        )}
      </div>
    </section>
  )
}
