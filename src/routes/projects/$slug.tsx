import { createFileRoute, Link, notFound } from '@tanstack/react-router'
import { ArrowLeft, ExternalLink, CheckCircle2 } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { CodeBlock } from '@/components/code-block'
import { GithubIcon } from '@/components/github-icon'
import { ProjectLogo } from '@/components/project-logos'
import { getProjects } from '@/lib/data'

export const Route = createFileRoute('/projects/$slug')({
  loader: ({ params }) => {
    const project = getProjects().find((p) => p.slug === params.slug)
    if (!project) throw notFound()
    return project
  },
  head: ({ loaderData }) => ({
    meta: loaderData
      ? [
          { title: `${loaderData.title} | Lee Stratman` },
          { name: 'description', content: loaderData.description },
        ]
      : [],
  }),
  component: ProjectPage,
})

function ProjectPage() {
  const project = Route.useLoaderData()

  return (
    <main className="px-6 pb-24 pt-32">
      <article className="mx-auto max-w-3xl">
        <Link
          to="/projects"
          className="mb-8 inline-flex items-center gap-2 text-sm text-muted-foreground transition-colors hover:text-primary"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to Projects
        </Link>

        <header className="mb-12">
          <h1 className="mb-4 flex items-center gap-4 text-3xl font-bold tracking-tight md:text-4xl">
            <ProjectLogo
              slug={project.slug}
              className="h-10 w-10 shrink-0 md:h-12 md:w-12"
            />
            {project.title}
          </h1>
          <p className="mb-6 text-lg text-muted-foreground">
            {project.description}
          </p>
          <div className="mb-6 flex flex-wrap gap-2">
            {project.tech?.map((tech) => (
              <Badge key={tech} variant="secondary">
                {tech}
              </Badge>
            ))}
          </div>
          <div className="flex gap-3">
            {project.github && (
              <Button asChild variant="outline" size="sm">
                <a href={project.github} target="_blank" rel="noopener noreferrer">
                  <GithubIcon className="mr-2 h-4 w-4" />
                  View Code
                </a>
              </Button>
            )}
            {project.demo && (
              <Button asChild size="sm">
                <a href={project.demo} target="_blank" rel="noopener noreferrer">
                  <ExternalLink className="mr-2 h-4 w-4" />
                  Live Demo
                </a>
              </Button>
            )}
          </div>
        </header>

        <section className="mb-12">
          <h2 className="mb-4 text-2xl font-semibold">Overview</h2>
          <p className="leading-relaxed text-muted-foreground">
            {project.longDescription}
          </p>
        </section>

        <section className="mb-12">
          <h2 className="mb-4 text-2xl font-semibold">Key Features</h2>
          <ul className="space-y-3">
            {project.features.map((feature) => (
              <li key={feature} className="flex items-start gap-3">
                <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-primary" />
                <span className="text-muted-foreground">{feature}</span>
              </li>
            ))}
          </ul>
        </section>

        {project.codeHighlight && (
          <section className="mb-12">
            <h2 className="mb-4 text-2xl font-semibold">Code Highlights</h2>
            <div className="mb-8">
              <h3 className="mb-2 text-lg font-medium">
                {project.codeHighlight.title}
              </h3>
              <p className="mb-4 text-muted-foreground">
                {project.codeHighlight.description}
              </p>
              <CodeBlock
                code={project.codeHighlight.code}
                language={project.codeHighlight.language}
                filename={project.codeHighlight.filename}
              />
            </div>
          </section>
        )}

        <section className="mb-12">
          <h2 className="mb-4 text-2xl font-semibold">Challenges & Solutions</h2>
          <p className="leading-relaxed text-muted-foreground">
            {project.challenges}
          </p>
        </section>

        <section className="rounded-lg border border-border bg-card p-6">
          <h2 className="mb-4 text-xl font-semibold">Tech Stack</h2>
          <div className="flex flex-wrap gap-3">
            {project.tech?.map((tech) => (
              <span
                key={tech}
                className="rounded-md bg-muted px-3 py-1.5 font-mono text-sm"
              >
                {tech}
              </span>
            ))}
          </div>
        </section>
      </article>
    </main>
  )
}
