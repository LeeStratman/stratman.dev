import type { ArticleSummary } from "@/lib/data"
import type { Topic, Track } from "@/lib/topics"

/** An article in a track listing, with its place in the whole track. */
export interface TrackEntry {
  article: ArticleSummary
  part: number
  of: number
}

/** One track's articles, in reading order. */
export interface TrackGroup {
  topic: Topic
  track: Track
  entries: readonly TrackEntry[]
}

export interface ArticleGroups {
  /** Topics, then tracks, in display order; tracks with none of the articles are left out. */
  tracks: readonly TrackGroup[]
  /** Articles no track lists (the credit checks report these), in their given order. */
  other: readonly ArticleSummary[]
}

/**
 * Sorts `articles` (often a filtered subset) into the tracks that list them.
 * Part numbers count the whole track, so a search hit still reads "Part 4 of 5".
 */
export function groupByTrack(articles: readonly ArticleSummary[], topics: readonly Topic[]): ArticleGroups {
  const bySlug = new Map(articles.map((article) => [article.slug, article]))
  const placed = new Set<string>()

  const tracks = topics.flatMap((topic) =>
    topic.tracks.flatMap((track) => {
      const entries = track.articles.flatMap((slug, index) => {
        const article = bySlug.get(slug)
        if (!article || placed.has(slug)) return []
        placed.add(slug)
        return [{ article, part: index + 1, of: track.articles.length }]
      })
      return entries.length > 0 ? [{ topic, track, entries }] : []
    }),
  )

  return { tracks, other: articles.filter((article) => !placed.has(article.slug)) }
}
