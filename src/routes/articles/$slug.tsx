import { createFileRoute, notFound, redirect } from '@tanstack/react-router'
import { ArticleMarkdown } from '@/components/article/article-markdown'
import { ArticleOutline } from '@/components/article/article-outline'
import { FocusToggle } from '@/components/article/focus-toggle'
import {
  Abstract,
  BuildsOn,
  CiteThis,
  FurtherReading,
  LinkedFrom,
  PathLine,
  PathNav,
  References,
} from '@/components/article/article-parts'
import { useFocusArea } from '@/components/focus-mode-context'
import { TopicColorSetter } from '@/components/topic-color-setter'
import { replacementFor } from '@/lib/retired-articles'
import { getTopicColor } from '@/lib/topic-colors'
import type { TopicSlug } from '@/lib/topic-colors'

function formatDate(date: string): string {
  return new Date(date).toLocaleDateString('en-US', {
    month: 'long',
    day: 'numeric',
    year: 'numeric',
    timeZone: 'UTC',
  })
}

export const Route = createFileRoute('/articles/$slug')({
  // A retired article's address redirects permanently to the one that replaced it.
  beforeLoad: ({ params }) => {
    const replacement = replacementFor(params.slug)
    if (replacement) {
      throw redirect({ to: '/articles/$slug', params: { slug: replacement }, statusCode: 301 })
    }
  },
  // The library is imported lazily so parsing every article stays out of the main bundle.
  loader: async ({ params }) => {
    const { getArticleView } = await import('@/lib/library')
    const view = getArticleView(params.slug)
    if (!view) throw notFound()
    return view
  },
  head: ({ loaderData }) => ({
    meta: loaderData
      ? [
          { title: `${loaderData.article.title} | Lee Stratman` },
          { name: 'description', content: loaderData.article.excerpt },
        ]
      : [],
  }),
  component: ArticlePage,
})

/** The article's home topic colors, so it reads as part of its topic. */
function HomeTopicColors({ topic }: { topic: TopicSlug }) {
  const colors = getTopicColor(topic)
  return colors ? <TopicColorSetter nebulaTint={colors.nebulaTint} accentHue={colors.accentHue} /> : null
}

function ArticlePage() {
  const view = Route.useLoaderData()
  const { article, position } = view
  const sourceCount = view.references.length
  const isFocused = useFocusArea()

  return (
    <main className="px-6 pb-24 pt-32">
      {position && <HomeTopicColors topic={position.topic} />}
      {/* Focus mode's backing: a dark veil between the still sky and the page, behind the margins too. */}
      {isFocused && <div className="pointer-events-none fixed inset-0 -z-10 bg-background/85" aria-hidden="true" />}
      <article className="mx-auto max-w-[40rem]">
        <PathLine position={position} />

        <header className="mb-10 border-b border-border/60 pb-8">
          <h1 className="mb-3 text-3xl font-bold tracking-tight md:text-4xl">
            {article.title}
          </h1>
          <p className="mb-6 text-sm text-muted-foreground">
            {formatDate(article.date)}
            {article.revised && <> · revised {formatDate(article.revised)}</>}
            {' · '}
            {article.readTime}
            {sourceCount > 0 && (
              <>
                {' · '}
                <a href="#references" className="hover:text-primary">
                  {sourceCount} {sourceCount === 1 ? 'source' : 'sources'}
                </a>
              </>
            )}
            {' · '}
            <FocusToggle />
          </p>
          <Abstract text={article.abstract} />
          {position?.previous && <BuildsOn entry={position.previous} />}
        </header>

        {/* The outline hangs in the left margin, as tall as the body so it can stay in view. */}
        <div className="relative">
          <ArticleOutline markdown={article.content} />
          <div className="prose prose-neutral dark:prose-invert max-w-none [&_blockquote_p]:before:content-none [&_blockquote_p]:after:content-none prose-headings:font-semibold prose-headings:text-foreground prose-h2:mt-12 prose-h2:text-2xl prose-p:text-muted-foreground prose-p:leading-relaxed prose-p:text-[1.0625rem] prose-li:text-[1.0625rem] prose-code:text-foreground">
            <ArticleMarkdown view={view} />
          </div>
        </div>

        <References view={view} />
        <FurtherReading sources={view.furtherReading} />

        <div className="mt-10 grid grid-cols-1 gap-4 sm:grid-cols-2">
          <LinkedFrom previews={view.linkedFrom} />
          <CiteThis article={article} />
        </div>

        {position && <PathNav position={position} />}
      </article>
    </main>
  )
}
