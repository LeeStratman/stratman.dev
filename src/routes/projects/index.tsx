import { createFileRoute, Link } from '@tanstack/react-router'
import { ExternalLink, Folder } from 'lucide-react'
import { Card, CardContent, CardHeader } from '@/components/ui/card'
import { GithubIcon } from '@/components/github-icon'
import { ProjectLogo } from '@/components/project-logos'
import { getProjects } from '@/lib/data'
import type { ReactNode } from 'react'
import type { Project } from '@/lib/data'

export const Route = createFileRoute('/projects/')({
  head: () => ({
    meta: [
      { title: 'Projects | Lee Stratman' },
      {
        name: 'description',
        content:
          'A collection of projects, from full-stack applications to open-source tools and experiments.',
      },
    ],
  }),
  component: ProjectsPage,
})

function ProjectsPage() {
  const projects = getProjects()

  return (
    <main className="px-6 pb-24 pt-32">
      <div className="mx-auto max-w-5xl">
        <h1 className="mb-4 text-4xl font-bold tracking-tight">Projects</h1>
        <p className="mb-12 max-w-2xl text-lg text-muted-foreground">
          A collection of projects I've built, from full-stack applications to
          open-source tools and experiments.
        </p>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {projects.map((project) => (
            <ProjectCard key={project.slug} project={project} />
          ))}
        </div>

        <div className="mt-12 max-w-2xl rounded-xl border border-border/40 bg-card/40 p-5 text-sm leading-relaxed text-muted-foreground backdrop-blur-sm">
          <span className="font-medium text-foreground">
            Why isn&apos;t this open source?
          </span>{" "}
          It&apos;s not a stance against open source — it&apos;s that this is my
          journey. I learn the most by building the whole thing myself, mistakes
          and all. The work is the point, not the repo. Maybe that changes
          someday.
        </div>
      </div>
    </main>
  )
}

// The title's link is stretched over the whole card, border included, so the
// card can be clicked anywhere while the icon links stay outside that link.
function ProjectCard({ project }: { project: Project }) {
  return (
    <Card className="group relative flex h-full flex-col bg-card transition-all duration-300 hover:border-primary/50 hover:-translate-y-1">
      <CardHeader className="flex flex-row items-start justify-between pb-2">
        <ProjectLogo
          slug={project.slug}
          className="h-10 w-10"
          fallback={<Folder className="h-10 w-10 text-primary" />}
        />
        <div className="flex gap-3">
          {project.github && (
            <ProjectIconLink href={project.github} label={`${project.title} source code on GitHub`}>
              <GithubIcon className="h-5 w-5" />
            </ProjectIconLink>
          )}
          {project.demo && (
            <ProjectIconLink href={project.demo} label={`${project.title} live demo`}>
              <ExternalLink aria-hidden className="h-5 w-5" />
            </ProjectIconLink>
          )}
        </div>
      </CardHeader>
      <CardContent className="flex flex-1 flex-col">
        <h3 className="mb-2 text-lg font-semibold transition-colors group-hover:text-primary">
          <Link
            to="/projects/$slug"
            params={{ slug: project.slug }}
            className="outline-none after:absolute after:-inset-px after:rounded-xl focus-visible:after:outline-2 focus-visible:after:outline-ring"
          >
            {project.title}
          </Link>
        </h3>
        <p className="mb-4 flex-1 text-sm text-muted-foreground">
          {project.description}
        </p>
        <div className="flex flex-wrap gap-2 font-mono text-xs text-muted-foreground">
          {project.tech?.map((tech) => (
            <span key={tech}>{tech}</span>
          ))}
        </div>
      </CardContent>
    </Card>
  )
}

interface ProjectIconLinkProps {
  href: string
  label: string
  children: ReactNode
}

function ProjectIconLink({ href, label, children }: ProjectIconLinkProps) {
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      aria-label={label}
      className="relative z-10 text-muted-foreground transition-colors hover:text-primary"
    >
      {children}
    </a>
  )
}
