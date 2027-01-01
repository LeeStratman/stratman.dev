import type { ArticleSummary } from "@/lib/data"
import type { TopicSlug } from "@/lib/topic-colors"

export interface ArticleFilter {
  query: string
  /** Only articles whose home topic this is; undefined for every topic. */
  topic: TopicSlug | undefined
  /** Articles with any of these tags; empty for every tag. */
  tags: readonly string[]
}

export const NO_FILTER: ArticleFilter = { query: "", topic: undefined, tags: [] }

/** The articles matching every part of the filter, in their original order. */
export function filterArticles(articles: readonly ArticleSummary[], filter: ArticleFilter): readonly ArticleSummary[] {
  const query = filter.query.trim().toLowerCase()
  return articles.filter(
    (article) =>
      (!filter.topic || article.topic === filter.topic) &&
      (filter.tags.length === 0 || filter.tags.some((tag) => article.tags.includes(tag))) &&
      (!query ||
        article.title.toLowerCase().includes(query) ||
        article.excerpt.toLowerCase().includes(query) ||
        article.tags.some((tag) => tag.toLowerCase().includes(query))),
  )
}

export function isFiltered(filter: ArticleFilter): boolean {
  return filter.query.trim() !== "" || filter.topic !== undefined || filter.tags.length > 0
}
