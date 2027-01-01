import { useState } from "react"
import type { ReactNode } from "react"
import { Link } from "@tanstack/react-router"
import { ArrowLeft, ArrowRight, Check, Copy } from "lucide-react"
import { ReferenceText } from "@/components/article/reference-text"
import { bibtexFor } from "@/lib/reference-format"
import { WRITING_ORIGIN, articlePath } from "@/lib/site-hosts"
import { topics } from "@/lib/topics"
import type { Source } from "@/lib/bibliography"
import type { ArticleView, LinkPreview, PathEntry, PathPosition } from "@/lib/articles"

function ArticleLink({ slug, ...props }: { slug: string; className?: string; children: ReactNode }) {
  return <Link to="/articles/$slug" params={{ slug }} {...props} />
}

function topicOf(position: PathPosition) {
  return topics.find((topic) => topic.slug === position.topic)
}

/**
 * "← Software · Complexity · Part 2 of 3": the way back to the article's track on
 * its topic page, and the article's place in that track.
 */
export function PathLine({ position }: { position: PathPosition | undefined }) {
  const topic = position && topicOf(position)
  const className =
    "mb-8 inline-flex items-center gap-2 text-sm text-muted-foreground transition-colors hover:text-primary"
  const back = <ArrowLeft className="h-4 w-4" />
  if (!position || !topic) {
    return (
      <Link to="/writing" className={className}>
        {back}
        Writing
      </Link>
    )
  }
  return (
    <Link to="/writing/$topic" params={{ topic: topic.slug }} hash={position.track} className={className}>
      {back}
      {topic.title} · {position.trackTitle} · Part {position.part} of {position.of}
    </Link>
  )
}

/** The abstract as the article's lead-in: set apart by size, not a box. */
export function Abstract({ text }: { text: string }) {
  return (
    <section aria-label="Abstract" className="mb-4 last:mb-0">
      <p className="text-lg leading-relaxed text-muted-foreground">{text}</p>
    </section>
  )
}

export function BuildsOn({ entry }: { entry: PathEntry }) {
  return (
    <p className="text-sm text-muted-foreground">
      Builds on{" "}
      <ArticleLink slug={entry.slug} className="text-foreground underline decoration-primary/60 decoration-dotted underline-offset-4 hover:decoration-solid">
        Part {entry.part}: {entry.title}
      </ArticleLink>
    </p>
  )
}

function SectionHeading({ children }: { children: ReactNode }) {
  return <h2 className="mb-4 text-lg font-semibold text-foreground">{children}</h2>
}

export function References({ view }: { view: ArticleView }) {
  if (view.references.length === 0) return null
  return (
    <section aria-labelledby="references" className="mt-16 border-t border-border/60 pt-8">
      <h2 id="references" className="mb-4 text-lg font-semibold text-foreground">
        References
      </h2>
      <ol className="space-y-3 text-sm leading-relaxed text-muted-foreground">
        {view.references.map((ref) => (
          <li key={ref.number} id={`ref-${ref.number}`} className="grid scroll-mt-28 grid-cols-[2.5rem_1fr] target:rounded target:bg-primary/10">
            <span className="text-foreground">[{ref.number}]</span>
            <span>
              <ReferenceText source={ref.source} />
            </span>
          </li>
        ))}
      </ol>
    </section>
  )
}

export function FurtherReading({ sources }: { sources: readonly Source[] }) {
  if (sources.length === 0) return null
  return (
    <section aria-labelledby="further-reading" className="mt-10">
      <SectionHeading>
        <span id="further-reading">Further reading and influences</span>
      </SectionHeading>
      <ul className="space-y-3 text-sm leading-relaxed text-muted-foreground">
        {sources.map((source) => (
          <li key={source.key}>
            <ReferenceText source={source} />
          </li>
        ))}
      </ul>
    </section>
  )
}

export function LinkedFrom({ previews }: { previews: readonly LinkPreview[] }) {
  if (previews.length === 0) return null
  return (
    <section aria-labelledby="linked-from" className="rounded-lg bg-muted/30 px-5 py-4">
      <p id="linked-from" className="mb-2 text-xs font-medium uppercase tracking-wider text-muted-foreground">
        Linked from
      </p>
      <ul className="space-y-1 text-sm">
        {previews.map((preview) => (
          <li key={preview.slug}>
            <ArticleLink slug={preview.slug} className="text-muted-foreground hover:text-primary">
              {preview.title}
            </ArticleLink>
          </li>
        ))}
      </ul>
    </section>
  )
}

export function CiteThis({ article }: { article: ArticleView["article"] }) {
  const [copied, setCopied] = useState(false)
  const bibtex = bibtexFor(article, `${WRITING_ORIGIN}${articlePath(article.slug)}`)
  const copy = async () => {
    await navigator.clipboard.writeText(bibtex)
    setCopied(true)
    setTimeout(() => setCopied(false), 2000)
  }
  return (
    <section aria-labelledby="cite-this" className="rounded-lg bg-muted/30 px-5 py-4">
      <div className="mb-2 flex items-center justify-between">
        <p id="cite-this" className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
          Cite this article
        </p>
        <button type="button" onClick={copy} className="inline-flex items-center gap-1 text-xs text-muted-foreground hover:text-primary">
          {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
          {copied ? "Copied" : "Copy BibTeX"}
        </button>
      </div>
      <pre className="overflow-x-auto whitespace-pre font-mono text-xs leading-relaxed text-muted-foreground">{bibtex}</pre>
    </section>
  )
}

export function PathNav({ position }: { position: PathPosition }) {
  if (!position.previous && !position.next) return null
  return (
    <nav aria-label="Reading path" className="mt-10 grid gap-4 border-t border-border/60 pt-6 text-sm sm:grid-cols-2">
      {position.previous ? (
        <ArticleLink slug={position.previous.slug} className="group text-muted-foreground hover:text-primary">
          <span className="mb-1 flex items-center gap-1 text-xs">
            <ArrowLeft className="h-3.5 w-3.5" /> Part {position.previous.part}
          </span>
          <span className="text-foreground group-hover:text-primary">{position.previous.title}</span>
        </ArticleLink>
      ) : (
        <span />
      )}
      {position.next && (
        <ArticleLink slug={position.next.slug} className="group text-right text-muted-foreground hover:text-primary">
          <span className="mb-1 flex items-center justify-end gap-1 text-xs">
            Part {position.next.part} <ArrowRight className="h-3.5 w-3.5" />
          </span>
          <span className="text-foreground group-hover:text-primary">{position.next.title}</span>
        </ArticleLink>
      )}
    </nav>
  )
}
