import { createFileRoute, Link } from '@tanstack/react-router'
import { FileText, FolderOpen } from 'lucide-react'
import { AboutSection } from '@/components/about-section'
import { hasArticles } from '@/lib/data'
import { HUB_PATH } from '@/lib/site-hosts'

export const Route = createFileRoute('/about/')({
  head: () => ({
    meta: [
      { title: 'About | Lee Stratman' },
      {
        name: 'description',
        content:
          'Learn more about Lee Stratman, a software developer building web applications and APIs.',
      },
    ],
  }),
  component: AboutPage,
})

function AboutPage() {
  return (
    <main className="min-h-screen pt-20">
      <AboutSection />

      <section className="px-6 pb-24">
        <div className="mx-auto max-w-5xl">
          <div className="grid gap-6 md:grid-cols-2">
            {hasArticles && (
              <Link
                to={HUB_PATH}
                className="group flex items-start gap-4 rounded-xl border border-border/40 bg-card/40 p-6 backdrop-blur-sm transition-all hover:border-primary/50 hover:bg-card/60"
              >
                <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
                  <FileText className="h-6 w-6" />
                </div>
                <div>
                  <h3 className="text-lg font-semibold text-foreground group-hover:text-primary transition-colors">
                    Writing
                  </h3>
                  <p className="mt-1 text-sm text-muted-foreground">
                    Essays on how software works, with physics, algorithms, and AI to come.
                  </p>
                </div>
              </Link>
            )}

            <Link
              to="/projects"
              className="group flex items-start gap-4 rounded-xl border border-border/40 bg-card/40 p-6 backdrop-blur-sm transition-all hover:border-primary/50 hover:bg-card/60"
            >
              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
                <FolderOpen className="h-6 w-6" />
              </div>
              <div>
                <h3 className="text-lg font-semibold text-foreground group-hover:text-primary transition-colors">
                  Projects
                </h3>
                <p className="mt-1 text-sm text-muted-foreground">
                  Standalone apps built to push the web platform.
                </p>
              </div>
            </Link>
          </div>
        </div>
      </section>
    </main>
  )
}
