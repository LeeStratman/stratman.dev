import { Link } from "@tanstack/react-router"
import { ArrowRight, Atom, Binary, Brain, CodeXml } from "lucide-react"
import type { LucideIcon } from "lucide-react"
import { topicArticles, topics } from "@/lib/topics"
import type { TopicSlug } from "@/lib/topic-colors"

interface TopicCardStyle {
  icon: LucideIcon
  color: string
  hoverColor: string
  borderColor: string
}

const cardStyles: Record<TopicSlug, TopicCardStyle> = {
  software: {
    icon: CodeXml,
    color: "text-stellar",
    hoverColor: "group-hover:text-stellar",
    borderColor: "hover:border-stellar/50",
  },
  physics: {
    icon: Atom,
    color: "text-primary",
    hoverColor: "group-hover:text-primary",
    borderColor: "hover:border-primary/50",
  },
  algorithms: {
    icon: Binary,
    color: "text-rose",
    hoverColor: "group-hover:text-rose",
    borderColor: "hover:border-rose/50",
  },
  ai: {
    icon: Brain,
    color: "text-nebula",
    hoverColor: "group-hover:text-nebula",
    borderColor: "hover:border-nebula/50",
  },
}

function countOf(count: number, noun: string): string {
  return `${count} ${noun}${count === 1 ? "" : "s"}`
}

/** What a topic holds, e.g. "16 articles", or "Coming soon" before its first article. */
export function topicContents(articleCount: number): string {
  return articleCount > 0 ? countOf(articleCount, "article") : "Coming soon"
}

/** The Writing page's topic row: one compact tile per topic, linking to its page. */
export function TopicHub() {
  return (
    <section aria-labelledby="topics-heading" className="px-6 pt-12">
      <div className="mx-auto max-w-4xl">
        <h2 id="topics-heading" className="mb-4 text-2xl font-semibold">
          Topics
        </h2>

        <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
          {topics.map((topic) => {
            const style = cardStyles[topic.slug]
            const Icon = style.icon
            return (
              <Link
                key={topic.slug}
                to="/writing/$topic"
                params={{ topic: topic.slug }}
                className={`group flex flex-col rounded-xl border border-border/30 bg-card/40 p-4 backdrop-blur-sm transition-colors duration-300 ${style.borderColor}`}
              >
                <div className="mb-3 flex items-center justify-between">
                  <Icon aria-hidden className={`h-5 w-5 ${style.color}`} />
                  <ArrowRight
                    aria-hidden
                    className={`h-4 w-4 text-muted-foreground transition-all duration-300 group-hover:translate-x-0.5 ${style.hoverColor}`}
                  />
                </div>
                <h3 className="font-semibold leading-snug text-foreground">{topic.title}</h3>
                <p className="mb-3 text-xs text-muted-foreground">{topic.subtitle}</p>
                <p className="mt-auto font-mono text-[11px] uppercase tracking-wider text-muted-foreground">
                  {topicContents(topicArticles(topic).length)}
                </p>
              </Link>
            )
          })}
        </div>
      </div>
    </section>
  )
}
