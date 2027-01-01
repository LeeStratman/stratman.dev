import { createContext, useContext, useEffect, useState } from "react"
import { Check, Link2 } from "lucide-react"
import ReactMarkdown from "react-markdown"
import remarkGfm from "remark-gfm"
import type { Components } from "react-markdown"
import type { ReactNode } from "react"
import { markdownComponents } from "@/components/markdown"
import { HoverCard, HoverCardContent, HoverCardTrigger } from "@/components/ui/hover-card"
import { figureVisualizations } from "@/components/article/figure-registry"
import { decodeCite, remarkCitations, remarkFigures, remarkSections, remarkSidenotes } from "@/components/article/remark-article"
import { ReferenceText } from "@/components/article/reference-text"
import type { ArticleView, NumberedReference } from "@/lib/articles"

const ViewContext = createContext<ArticleView | null>(null)

function useView(): ArticleView {
  const view = useContext(ViewContext)
  if (!view) throw new Error("Article markdown must be rendered inside <ArticleMarkdown>.")
  return view
}

// A link to another article; old /blog/ links still get previews.
const ARTICLE_HREF = /^(?:https?:\/\/(?:writing\.)?stratman\.dev)?\/(?:articles|blog)\/([^/?#\s]+)/

const remarkPlugins = [remarkGfm, remarkSidenotes, remarkCitations, remarkFigures, remarkSections]

const components: Components = {
  ...markdownComponents,
  sup: ({ node: _node, children, ...props }) => {
    const cite = (props as Record<string, unknown>)["data-cite"]
    return typeof cite === "string" ? <Citation cite={cite} /> : <sup {...props}>{children}</sup>
  },
  span: ({ node: _node, children, ...props }) => {
    const label = (props as Record<string, unknown>)["data-sidenote"]
    return typeof label === "string" ? <Sidenote label={label}>{children}</Sidenote> : <span {...props}>{children}</span>
  },
  figure: ({ node: _node, children, ...props }) => {
    const number = Number((props as Record<string, unknown>)["data-figure"])
    return Number.isInteger(number) && number > 0 ? <ArticleFigure number={number} /> : <figure {...props}>{children}</figure>
  },
  a: ({ node: _node, href, children, ...props }) => <ArticleLink href={href} {...props}>{children}</ArticleLink>,
  h2: ({ node: _node, children, ...props }) => (
    <SectionHeading level={2} {...sectionProps(props)}>
      {children}
    </SectionHeading>
  ),
  h3: ({ node: _node, children, ...props }) => (
    <SectionHeading level={3} {...sectionProps(props)}>
      {children}
    </SectionHeading>
  ),
}

function sectionProps(props: object): { id?: string; section?: string } {
  const { id, "data-section": section } = props as { id?: string; "data-section"?: string }
  return { id, section }
}

/** An article body: citations with previews, margin notes, numbered figures, and link previews. */
export function ArticleMarkdown({ view }: { view: ArticleView }) {
  return (
    <ViewContext.Provider value={view}>
      <ReactMarkdown remarkPlugins={remarkPlugins} components={components}>
        {view.article.content}
      </ReactMarkdown>
    </ViewContext.Provider>
  )
}

/** Inline markdown (figure captions) with the same citation handling, without a wrapping <p>. */
function InlineMarkdown({ markdown }: { markdown: string }) {
  return (
    <ReactMarkdown remarkPlugins={[remarkGfm, remarkCitations]} components={{ ...components, p: ({ children }) => <>{children}</> }}>
      {markdown}
    </ReactMarkdown>
  )
}

function Citation({ cite }: { cite: string }) {
  const view = useView()
  const items = decodeCite(cite).map((item) => ({
    ...item,
    reference: view.references.find((ref) => ref.source.key === item.key),
  }))
  const known = items.flatMap((item) => (item.reference ? [item.reference] : []))
  // "[1, 2]" for plain groups; "[1, p. 5; 2]" once a locator needs the comma.
  const separator = items.some((item) => item.locator) ? "; " : ", "
  const label = items.map((item) => `${item.reference?.number ?? "?"}${item.locator ? `, ${item.locator}` : ""}`).join(separator)
  const first = known[0] as NumberedReference | undefined

  return (
    <HoverCard openDelay={150} closeDelay={100}>
      <HoverCardTrigger asChild>
        <a
          href={first ? `#ref-${first.number}` : undefined}
          className="ml-0.5 whitespace-nowrap align-super text-[0.7em] font-medium text-primary no-underline hover:underline"
          aria-label={`Reference ${label}`}
        >
          [{label}]
        </a>
      </HoverCardTrigger>
      {known.length > 0 && (
        <HoverCardContent className="w-80 space-y-2 text-xs leading-relaxed text-muted-foreground" align="start">
          {known.map((ref) => (
            <p key={ref.number}>
              <span className="mr-1 text-foreground">[{ref.number}]</span>
              <ReferenceText source={ref.source} />
            </p>
          ))}
        </HoverCardContent>
      )}
    </HoverCard>
  )
}

/**
 * A margin note. On wide screens it floats into the right margin beside its line;
 * on narrower ones the letter is a button that opens the note below the line.
 */
function Sidenote({ label, children }: { label: string; children: ReactNode }) {
  const [open, setOpen] = useState(false)
  return (
    <>
      <button
        type="button"
        onClick={() => setOpen((value) => !value)}
        aria-expanded={open}
        aria-label={`Note ${label}`}
        className="ml-0.5 cursor-pointer align-super text-[0.7em] italic text-primary xl:pointer-events-none xl:cursor-default"
      >
        {label}
      </button>
      <span
        role="note"
        className={`${open ? "my-3 block" : "hidden"} border-l-2 border-primary/30 pl-3 text-sm leading-relaxed text-muted-foreground xl:float-right xl:clear-right xl:-mr-60 xl:mb-4 xl:mt-1 xl:block xl:w-52 xl:border-l xl:pl-3`}
      >
        <span className="mr-1 italic text-primary">{label}</span>
        {children}
      </span>
    </>
  )
}

const headingClasses = {
  2: "mt-14 mb-6 text-2xl leading-snug",
  3: "mt-10 mb-4 text-xl leading-snug",
} as const

/**
 * A numbered section heading (§2, §2.1). The link beside it jumps to the section
 * and copies its address; it sits outside the heading so the heading's name stays
 * just its number and text.
 */
function SectionHeading({
  level,
  id,
  section,
  children,
}: {
  level: 2 | 3
  id?: string
  section?: string
  children?: ReactNode
}) {
  const [copied, setCopied] = useState(false)
  const Tag = level === 2 ? "h2" : "h3"

  useEffect(() => {
    if (!copied) return
    const timer = setTimeout(() => setCopied(false), 2000)
    return () => clearTimeout(timer)
  }, [copied])

  function copyLink() {
    if (!id) return
    const url = `${window.location.origin}${window.location.pathname}#${id}`
    // Clipboard access can be refused (insecure origin, permissions); the link still jumps.
    navigator.clipboard.writeText(url).then(
      () => setCopied(true),
      () => {},
    )
  }

  return (
    <div className={`not-prose group flex items-baseline gap-2 ${headingClasses[level]}`}>
      <Tag id={id} className="section-heading scroll-mt-28 font-semibold tracking-tight text-foreground">
        {section && (
          <span className="mr-2 inline-block font-mono text-[0.8em] font-medium text-primary motion-safe:transition-transform motion-safe:duration-300 group-hover:-rotate-6">
            §{section}
          </span>
        )}
        {/* Keeps "§2" and the title apart when read aloud. */}
        {section && " "}
        <span className="section-title">{children}</span>
      </Tag>
      {id && (
        <a
          href={`#${id}`}
          onClick={copyLink}
          aria-label={`Copy link to ${section ? `section ${section}` : "this section"}`}
          className="shrink-0 self-center rounded p-1 text-muted-foreground opacity-60 transition-opacity hover:text-primary focus-visible:opacity-100 md:opacity-0 md:group-hover:opacity-100"
        >
          {copied ? <Check className="h-4 w-4" /> : <Link2 className="h-4 w-4" />}
        </a>
      )}
      <span role="status" className="sr-only">
        {copied ? "Link copied" : ""}
      </span>
    </div>
  )
}

function ArticleFigure({ number }: { number: number }) {
  const view = useView()
  const figure = view.article.figures.at(number - 1)
  if (!figure) return null
  const source = figure.credit && figure.credit.kind !== "original" ? figure.credit.source : undefined
  const reference = source ? view.references.find((ref) => ref.source.key === source) : undefined

  let body: ReactNode
  if ("viz" in figure.content) {
    const viz = figure.content.viz
    const Viz = figureVisualizations[viz]
    body = Viz ? <Viz /> : null
  } else {
    body = <img src={figure.content.image} alt={figure.content.alt} className="mx-auto rounded-md" />
  }

  return (
    // On phones the figure has no frame of its own, so the visualization gets the full column.
    <figure id={`figure-${number}`} className="not-prose my-10 sm:rounded-xl sm:border sm:border-border/60 sm:p-4">
      <div className="overflow-hidden">{body}</div>
      <figcaption className="mt-4 text-sm leading-relaxed text-muted-foreground">
        <span className="mr-1 font-semibold text-foreground">Figure {number}.</span>
        <InlineMarkdown markdown={figure.caption} />
        {figure.credit && figure.credit.kind !== "original" && (
          <span className="block mt-1">
            {figure.credit.kind === "adapted" ? "Adapted from" : "Reproduced from"}{" "}
            {reference ? (
              <a href={`#ref-${reference.number}`} className="text-primary hover:underline">
                [{reference.number}]
              </a>
            ) : (
              "[?]"
            )}
            .{figure.credit.kind === "reproduced" && ` ${figure.credit.permission}`}
          </span>
        )}
      </figcaption>
    </figure>
  )
}

function ArticleLink({ href, children, ...props }: { href?: string; children?: ReactNode }) {
  const view = useView()
  const slug = href ? ARTICLE_HREF.exec(href)?.[1] : undefined
  const preview = slug ? view.linkPreviews[slug] : undefined
  const external = href && /^https?:\/\//.test(href) && !slug
  const link = (
    <a
      href={href}
      {...props}
      {...(external ? { target: "_blank", rel: "noreferrer" } : {})}
      className={preview ? "underline decoration-primary/60 decoration-dotted underline-offset-4 hover:decoration-solid" : undefined}
    >
      {children}
    </a>
  )
  if (!preview) return link
  return (
    <HoverCard openDelay={200} closeDelay={100}>
      <HoverCardTrigger asChild>{link}</HoverCardTrigger>
      <HoverCardContent className="w-80 text-xs leading-relaxed" align="start">
        <p className="mb-1 text-sm font-semibold text-foreground">{preview.title}</p>
        <p className="text-muted-foreground">{preview.abstract}</p>
      </HoverCardContent>
    </HoverCard>
  )
}
