// The site's Library, built from the bundled articles and bibliography on first use.
// Kept out of src/lib/data.ts so search and the latest-posts list (in every
// page's bundle) don't pay for parsing every article; routes import this lazily.
import {
  buildLibrary,
  getArticleView as viewIn,
  getTopicTracks as tracksIn,
} from "@/lib/articles"
import { checkCredit, reportCreditProblems } from "@/lib/credit-checks"
import { topics } from "@/lib/topics"
import type { ArticleView, Library, TrackPath } from "@/lib/articles"
import type { TopicSlug } from "@/lib/topic-colors"

const rawPosts = import.meta.glob<string>("../content/articles/*.md", {
  query: "?raw",
  import: "default",
  eager: true,
})

const rawBibliography = import.meta.glob<string>("../content/references.yaml", {
  query: "?raw",
  import: "default",
  eager: true,
})

let cached: Library | undefined

export function getLibrary(): Library {
  if (!cached) {
    cached = buildLibrary({
      rawPosts,
      bibliographyYaml: Object.values(rawBibliography)[0] ?? "",
      topics,
    })
    // The production build is gated by scripts/check-credit.ts; in dev, warn in the terminal.
    if (import.meta.env.DEV && import.meta.env.SSR) reportCreditProblems(checkCredit(cached), "warn")
  }
  return cached
}

export function getArticleView(slug: string): ArticleView | undefined {
  return viewIn(slug, getLibrary())
}

export function getTopicTracks(topic: TopicSlug): readonly TrackPath[] {
  return tracksIn(topic, getLibrary())
}
