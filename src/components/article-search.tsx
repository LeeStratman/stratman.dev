import { Search, X } from "lucide-react"
import { Input } from "@/components/ui/input"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { NO_FILTER, isFiltered } from "@/lib/article-filter"
import { topics } from "@/lib/topics"
import type { ArticleFilter } from "@/lib/article-filter"
import type { ArticleSummary } from "@/lib/data"

interface ArticleSearchProps {
  articles: readonly ArticleSummary[]
  filter: ArticleFilter
  onChange: (filter: ArticleFilter) => void
}

/** Search box, topic choice, and tag chips for the Writing page's article list. */
export function ArticleSearch({ articles, filter, onChange }: ArticleSearchProps) {
  const allTags = Array.from(new Set(articles.flatMap((article) => article.tags)))
  // Only offer topics that have articles; the rest would always show nothing.
  const topicsWithArticles = topics.filter((topic) => articles.some((article) => article.topic === topic.slug))

  const toggleTag = (tag: string) => {
    const tags = filter.tags.includes(tag) ? filter.tags.filter((t) => t !== tag) : [...filter.tags, tag]
    onChange({ ...filter, tags })
  }

  return (
    <div className="mb-8 space-y-4">
      <div className="relative">
        <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
        <Input
          type="text"
          placeholder="Search articles..."
          aria-label="Search articles"
          value={filter.query}
          onChange={(e) => onChange({ ...filter, query: e.target.value })}
          className="pl-10 pr-10"
        />
        {isFiltered(filter) && (
          <Button
            variant="ghost"
            size="sm"
            aria-label="Clear filters"
            onClick={() => onChange(NO_FILTER)}
            className="absolute right-1 top-1/2 h-7 w-7 -translate-y-1/2 p-0"
          >
            <X className="h-4 w-4" />
          </Button>
        )}
      </div>

      {topicsWithArticles.length > 1 && (
        <div role="group" aria-label="Topic" className="flex flex-wrap gap-2">
          <TopicChip label="All topics" selected={!filter.topic} onSelect={() => onChange({ ...filter, topic: undefined })} />
          {topicsWithArticles.map((topic) => (
            <TopicChip
              key={topic.slug}
              label={topic.title}
              selected={filter.topic === topic.slug}
              onSelect={() => onChange({ ...filter, topic: topic.slug })}
            />
          ))}
        </div>
      )}

      <div className="flex flex-wrap gap-2">
        {allTags.map((tag) => (
          <Badge
            key={tag}
            variant={filter.tags.includes(tag) ? "default" : "outline"}
            className="cursor-pointer transition-colors hover:bg-primary hover:text-primary-foreground"
            onClick={() => toggleTag(tag)}
          >
            {tag}
          </Badge>
        ))}
      </div>
    </div>
  )
}

function TopicChip({ label, selected, onSelect }: { label: string; selected: boolean; onSelect: () => void }) {
  return (
    <button
      type="button"
      aria-pressed={selected}
      onClick={onSelect}
      className={`rounded-lg border px-3 py-1.5 font-mono text-xs uppercase tracking-wider transition-colors ${
        selected
          ? "border-primary/40 bg-primary/15 text-primary"
          : "border-border/30 bg-secondary/30 text-muted-foreground hover:border-border hover:text-foreground"
      }`}
    >
      {label}
    </button>
  )
}
