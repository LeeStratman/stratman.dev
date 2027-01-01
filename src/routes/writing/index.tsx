import { createFileRoute, Link, notFound } from '@tanstack/react-router'
import { useState } from 'react'
import { Calendar, Clock } from 'lucide-react'
import { ArticleSearch } from '@/components/article-search'
import { TopicHub } from '@/components/topic-hub'
import { NO_FILTER, filterArticles } from '@/lib/article-filter'
import { groupByTrack } from '@/lib/article-groups'
import type { TrackGroup } from '@/lib/article-groups'
import { formatArticleDate } from '@/lib/article-date'
import { getArticleSummaries, hasArticles } from '@/lib/data'
import type { ArticleSummary } from '@/lib/data'
import { topics } from '@/lib/topics'

// The Writing page: every topic, then every article grouped by its track. The writing host serves it at "/"
// (see lib/site-hosts.ts); previews and localhost serve it here.
export const Route = createFileRoute('/writing/')({
  beforeLoad: () => {
    if (!hasArticles) throw notFound()
  },
  head: () => ({
    meta: [
      { title: 'Writing | Lee Stratman' },
      {
        name: 'description',
        content:
          'Essays by Lee Stratman on how software works, with physics, algorithms, and AI to come.',
      },
    ],
  }),
  component: WritingPage,
})

function WritingPage() {
  return (
    <main className="pt-20 md:pt-24">
      <section className="px-6 pt-12 text-center">
        <h1 className="mb-4 text-4xl font-bold tracking-tight md:text-5xl">
          Writing
        </h1>
        <p className="mx-auto max-w-2xl leading-relaxed text-muted-foreground">
          Essays on how software works, with physics, algorithms, and AI to
          come.
        </p>
      </section>

      <TopicHub />

      <AllArticles />
    </main>
  )
}

function AllArticles() {
  const articles = getArticleSummaries()
  const [filter, setFilter] = useState(NO_FILTER)
  const filteredPosts = filterArticles(articles, filter)
  const groups = groupByTrack(filteredPosts, topics)

  return (
    <section aria-labelledby="articles-heading" className="px-6 pt-12 pb-24">
      <div className="mx-auto max-w-4xl">
        <h2 id="articles-heading" className="mb-4 text-2xl font-semibold">
          Articles
        </h2>

        <ArticleSearch
          articles={articles}
          filter={filter}
          onChange={setFilter}
        />

        {filteredPosts.length === 0 ? (
          <div className="py-12 text-center text-muted-foreground">
            No articles match your search.
          </div>
        ) : (
          <div className="space-y-12">
            {groups.tracks.map((group) => (
              <TrackSection key={`${group.topic.slug}/${group.track.slug}`} group={group} />
            ))}
            {groups.other.length > 0 && (
              <ul className="divide-y divide-border/40 border-y border-border/40">
                {groups.other.map((post) => (
                  <li key={post.slug}>
                    <ArticleRow post={post} />
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}
      </div>
    </section>
  )
}

/** One track: where it lives, what it covers, then its articles in reading order. */
function TrackSection({ group }: { group: TrackGroup }) {
  const { topic, track, entries } = group
  const headingId = `track-${topic.slug}-${track.slug}`
  return (
    <section aria-labelledby={headingId}>
      <Link
        to="/writing/$topic"
        params={{ topic: topic.slug }}
        hash={track.slug}
        className="font-mono text-xs uppercase tracking-wider text-muted-foreground transition-colors hover:text-primary"
      >
        {topic.title}
      </Link>
      <h3 id={headingId} className="mt-1 text-xl font-semibold">
        {track.title}
      </h3>
      <p className="mt-1 mb-4 text-sm leading-relaxed text-muted-foreground">
        {track.description}
      </p>
      <ol className="divide-y divide-border/40 border-y border-border/40">
        {entries.map(({ article, part, of }) => (
          <li key={article.slug}>
            <ArticleRow post={article} place={`Part ${part} of ${of}`} />
          </li>
        ))}
      </ol>
    </section>
  )
}

function ArticleRow({ post, place }: { post: ArticleSummary; place?: string }) {
  return (
    <Link
      to="/articles/$slug"
      params={{ slug: post.slug }}
      className="group -mx-3 block rounded-lg px-3 py-4 transition-colors hover:bg-card/60"
    >
      <h4 className="font-semibold leading-snug transition-colors group-hover:text-primary">
        {post.title}
      </h4>
      <p className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
        {place && (
          <span className="font-mono uppercase tracking-wider">
            {place}
          </span>
        )}
        <span className="flex items-center gap-1">
          <Calendar aria-hidden className="h-3.5 w-3.5" />
          {formatArticleDate(post.date)}
        </span>
        <span className="flex items-center gap-1">
          <Clock aria-hidden className="h-3.5 w-3.5" />
          {post.readTime}
        </span>
      </p>
      <p className="mt-1.5 line-clamp-1 text-sm text-muted-foreground">
        {post.excerpt}
      </p>
    </Link>
  )
}
