import { createFileRoute, notFound } from '@tanstack/react-router'
import { PageHero } from '@/components/page-hero'
import { TopicColorSetter } from '@/components/topic-color-setter'
import { TopicTracks } from '@/components/article/topic-tracks'
import { hasArticles } from '@/lib/data'
import { getTopicColor } from '@/lib/topic-colors'
import { isTopicSlug, topics } from '@/lib/topics'

// Every topic page: the hero, then the topic's tracks, or a note that articles
// are coming when it has none yet. Visualizations appear only inside articles.
// The writing host serves these at "/<topic>" (see lib/site-hosts.ts).
export const Route = createFileRoute('/writing/$topic')({
  loader: async ({ params }) => {
    const slug = params.topic.toLowerCase()
    if (!hasArticles || !isTopicSlug(slug)) throw notFound()
    // Lazy, so parsing every article stays out of the main bundle.
    const library = await import('@/lib/library')
    return {
      slug,
      tracks: library.getTopicTracks(slug),
    }
  },
  head: ({ loaderData }) => {
    const topic = topics.find((candidate) => candidate.slug === loaderData?.slug)
    if (!topic) return {}
    return {
      meta: [
        { title: `${topic.title} | Lee Stratman` },
        { name: 'description', content: topic.metaDescription },
      ],
    }
  },
  component: TopicPage,
})

function TopicPage() {
  const { slug, tracks } = Route.useLoaderData()
  const topic = topics.find((candidate) => candidate.slug === slug)!
  const colors = getTopicColor(slug)!

  return (
    <>
      <TopicColorSetter nebulaTint={colors.nebulaTint} accentHue={colors.accentHue} />
      <main>
        <PageHero
          tag={topic.hero.tag}
          title={topic.hero.title}
          description={topic.hero.description}
          icon={topic.hero.icon}
        />
        <div className="relative z-10 mx-auto max-w-6xl px-6">
          <div className="h-px bg-border/30" />
        </div>
        {tracks.some((track) => track.entries.length > 0) ? (
          <TopicTracks tracks={tracks} />
        ) : (
          <p className="relative z-10 mx-auto max-w-3xl px-6 py-20 text-center font-mono text-sm uppercase tracking-wider text-muted-foreground">
            Articles coming soon
          </p>
        )}
      </main>
    </>
  )
}
