// Pure article parsing: turns articles plus the shared bibliography into the
// Library — citations, notes, figures, quotations, links, tracks, the
// and the link map. No file or import.meta access, so the Node scripts can use it too;
// src/lib/library.ts builds the site's library from the bundled content.
import { unified } from "unified"
import remarkParse from "remark-parse"
import remarkGfm from "remark-gfm"
import { visit, SKIP } from "unist-util-visit"
import { parse as parseYaml } from "yaml"
import type { Code, Nodes, Root } from "mdast"
import { parseBibliography } from "@/lib/bibliography"
import { newestFirst, parsePost } from "@/lib/posts"
import type { Bibliography, Source } from "@/lib/bibliography"
import type { ArticleSource } from "@/lib/posts"
import type { Topic } from "@/lib/topics"
import type { TopicSlug } from "@/lib/topic-colors"

// ---------------------------------------------------------------------------
// Types

export interface CitedItem {
  key: string
  /** Page or section, e.g. "p. 5". */
  locator?: string
}

/** One `[@key]` or `[@a; @b, p. 5]` group in the text. */
export interface Citation {
  items: readonly CitedItem[]
  line: number
}

export interface Note {
  id: string
  markdown: string
  line: number
}

export type FigureCredit =
  | { kind: "original" }
  | { kind: "adapted"; source: string }
  | { kind: "reproduced"; source: string; permission: string }

export interface Figure {
  /** 1-based, in order of appearance. */
  number: number
  content: { viz: string } | { image: string; alt: string }
  /** Inline markdown; may contain citations. */
  caption: string
  /** null = missing or incomplete; the credit checks report it. */
  credit: FigureCredit | null
  line: number
}

export interface Quotation {
  kind: "block" | "inline"
  words: number
  cited: boolean
  line: number
}

export interface ArticleLink {
  slug: string
  line: number
  /** Written with the old /blog/<slug> address instead of /articles/<slug>. */
  legacy: boolean
}

export interface Article extends Omit<ArticleSource, "abstract" | "furtherReading"> {
  abstract: string
  furtherReading: readonly string[]
  citations: readonly Citation[]
  notes: readonly Note[]
  figures: readonly Figure[]
  quotations: readonly Quotation[]
  links: readonly ArticleLink[]
}

export interface PathEntry {
  slug: string
  title: string
  abstract: string
  part: number
}

/** One track of a topic, resolved against the articles that exist. */
export interface TrackPath {
  topic: TopicSlug
  /** The track's slug, unique within its topic. */
  track: string
  title: string
  description: string
  /** Slugs as listed in topics.ts, including any with no article (the checks report those). */
  listed: readonly string[]
  /** Listed slugs that have an article, in order. */
  entries: readonly PathEntry[]
}

/** An article's place in its track: "Complexity · Part 2 of 3". */
export interface PathPosition {
  topic: TopicSlug
  track: string
  trackTitle: string
  part: number
  of: number
  /** Shown as "Builds on". */
  previous?: PathEntry
  next?: PathEntry
}

export interface Library {
  /** Newest first. */
  articles: readonly Article[]
  bibliography: Bibliography
  /** Every topic's tracks, topics in display order. */
  tracks: readonly TrackPath[]
  /** slug → slugs of the articles that link to it. */
  linkedFrom: ReadonlyMap<string, readonly string[]>
}

export interface LibraryInput {
  /** File path → raw markdown. */
  rawPosts: Readonly<Record<string, string>>
  bibliographyYaml: string
  topics: readonly Topic[]
}

export interface NumberedReference {
  number: number
  source: Source
}

export interface LinkPreview {
  slug: string
  title: string
  abstract: string
}

export interface ArticleView {
  article: Article
  /** Numbered in order of first citation (figure sources included). */
  references: readonly NumberedReference[]
  furtherReading: readonly Source[]
  linkPreviews: Readonly<Record<string, LinkPreview>>
  linkedFrom: readonly LinkPreview[]
  position?: PathPosition
}

// ---------------------------------------------------------------------------
// Markdown syntax shared with the renderer (src/components/article/remark-article.ts)

/** `[@key]`, `[@key, p. 5]`, `[@a; @b]`. */
export const CITATION_PATTERN = /\[(@[^\]\n]+)\]/g
const CITED_ITEM_PATTERN = /^@([A-Za-z0-9_:-]+)(?:\s*,\s*(.+))?$/
export const FIGURE_LANG = "figure"
/** A link to another article, at its address or the old /blog/ one. Group 1: section, group 2: slug. */
export const ARTICLE_LINK_PATTERN = /^(?:https?:\/\/(?:writing\.)?stratman\.dev)?\/(articles|blog)\/([^/?#\s]+)\/?(?:[?#].*)?$/
const QUOTE_PATTERN = /[“"]([^“”"]+)[”"]/g
/** Inline quotes shorter than this many words are treated as phrases, not quotations. */
export const INLINE_QUOTE_MIN_WORDS = 8

/** Parses the inside of a `[...]` group; undefined when it isn't a citation. */
export function parseCitationGroup(inner: string): readonly CitedItem[] | undefined {
  const items: CitedItem[] = []
  for (const part of inner.split(";")) {
    const match = CITED_ITEM_PATTERN.exec(part.trim())
    if (!match) return undefined
    items.push(match[2] ? { key: match[1], locator: match[2].trim() } : { key: match[1] })
  }
  return items
}

const markdownParser = unified().use(remarkParse).use(remarkGfm)

export function parseMarkdown(markdown: string): Root {
  return markdownParser.parse(markdown)
}

// ---------------------------------------------------------------------------
// Parsing one article

/** Parses a raw post file into an article. Structural mistakes in figures throw, naming the file and line. */
export function parseArticle(path: string, raw: string): Article {
  const { post, bodyLineOffset } = parsePost(path, raw)
  const tree = parseMarkdown(post.content)
  const lineOf = (node: Nodes) => (node.position?.start.line ?? 1) + bodyLineOffset

  const citations: Citation[] = []
  const notes: Note[] = []
  const figures: Figure[] = []
  const quotations: Quotation[] = []
  const links: ArticleLink[] = []
  // Inline quotes inside a block quote belong to the block quote.
  const blockQuotes: [number, number][] = []
  visit(tree, "blockquote", (node) => {
    blockQuotes.push([node.position?.start.offset ?? 0, node.position?.end.offset ?? 0])
  })
  const inBlockQuote = (node: Nodes) => {
    const offset = node.position?.start.offset ?? -1
    return blockQuotes.some(([start, end]) => offset >= start && offset <= end)
  }

  visit(tree, (node) => {
    switch (node.type) {
      case "text":
        for (const items of citationsIn(node.value)) citations.push({ items, line: lineOf(node) })
        return
      case "code":
        if (node.lang === FIGURE_LANG) {
          const figure = parseFigure(node, figures.length + 1, path, lineOf(node))
          figures.push(figure)
          for (const items of citationsIn(figure.caption)) citations.push({ items, line: figure.line })
        }
        return
      case "footnoteDefinition":
        notes.push({ id: node.identifier, markdown: sliceSource(post.content, node.children), line: lineOf(node) })
        return
      case "link":
      case "definition": {
        const match = ARTICLE_LINK_PATTERN.exec(node.url)
        if (match) links.push({ slug: match[2], line: lineOf(node), legacy: match[1] === "blog" })
        return
      }
      case "blockquote": {
        const text = plainText(node)
        quotations.push({ kind: "block", words: countWords(text), cited: hasCitation(text), line: lineOf(node) })
        return
      }
      case "paragraph":
      case "heading":
      case "tableCell":
        if (!inBlockQuote(node)) quotations.push(...inlineQuotations(plainText(node), lineOf(node)))
        return
    }
  })

  return {
    ...post,
    abstract: post.abstract ?? post.excerpt,
    furtherReading: post.furtherReading ?? [],
    citations,
    notes,
    figures,
    quotations,
    links,
  }
}

function citationsIn(text: string): (readonly CitedItem[])[] {
  const groups: (readonly CitedItem[])[] = []
  for (const match of text.matchAll(CITATION_PATTERN)) {
    const items = parseCitationGroup(match[1])
    if (items) groups.push(items)
  }
  return groups
}

function hasCitation(text: string): boolean {
  return citationsIn(text).length > 0
}

const figureSchemaKeys = ["viz", "image", "alt", "caption", "credit", "source", "permission"] as const

function parseFigure(node: Code, number: number, path: string, line: number): Figure {
  const where = `Article ${path}, figure at line ${line}`
  let data: unknown
  try {
    data = parseYaml(node.value)
  } catch (error) {
    const reason = error instanceof Error ? error.message : String(error)
    throw new Error(`${where}: invalid YAML: ${reason}`)
  }
  if (typeof data !== "object" || data === null || Array.isArray(data)) {
    throw new Error(`${where}: expected "viz" or "image", "caption", and "credit" fields.`)
  }
  const fields = data as Record<string, unknown>
  const unknown = Object.keys(fields).filter((key) => !(figureSchemaKeys as readonly string[]).includes(key))
  if (unknown.length > 0) throw new Error(`${where}: unknown field(s) ${unknown.join(", ")}.`)
  const field = (key: (typeof figureSchemaKeys)[number]) =>
    typeof fields[key] === "string" ? (fields[key]).trim() || undefined : undefined

  const viz = field("viz")
  const image = field("image")
  const alt = field("alt")
  const caption = field("caption")
  if (!caption) throw new Error(`${where}: needs a "caption".`)
  if ((viz && image) || (!viz && !image)) throw new Error(`${where}: needs exactly one of "viz" or "image".`)
  if (image && !alt) throw new Error(`${where}: an image needs "alt" text.`)

  return {
    number,
    content: viz ? { viz } : { image: image!, alt: alt! },
    caption,
    credit: parseCredit(field("credit"), field("source"), field("permission")),
    line,
  }
}

function parseCredit(kind?: string, source?: string, permission?: string): FigureCredit | null {
  if (kind === "original") return { kind }
  if (kind === "adapted" && source) return { kind, source }
  if (kind === "reproduced" && source && permission) return { kind, source, permission }
  return null
}

/** The markdown source covered by `children`, for note bodies. */
function sliceSource(markdown: string, children: readonly Nodes[]): string {
  const start = children[0]?.position?.start.offset
  const end = children.at(-1)?.position?.end.offset
  return start === undefined || end === undefined ? "" : markdown.slice(start, end).trim()
}

/** Visible text of a node, without code and without nested blocks' own quotes. */
function plainText(node: Nodes): string {
  if (node.type === "text") return node.value
  if (node.type === "inlineCode" || node.type === "code") return ""
  if (node.type === "break") return " "
  if (!("children" in node)) return ""
  const separator = node.type === "blockquote" || node.type === "list" || node.type === "listItem" ? "\n" : ""
  return (node.children as Nodes[]).map(plainText).join(separator)
}

function countWords(text: string): number {
  return text.replace(CITATION_PATTERN, " ").match(/\S+/g)?.length ?? 0
}

function inlineQuotations(text: string, line: number): Quotation[] {
  const quotes: Quotation[] = []
  for (const match of text.matchAll(QUOTE_PATTERN)) {
    const words = countWords(match[1])
    // Short phrases are scare quotes; quoted questions are the writer's own rhetorical voice.
    if (words < INLINE_QUOTE_MIN_WORDS || match[1].trimEnd().endsWith("?")) continue
    const after = text.slice(match.index + match[0].length)
    quotes.push({ kind: "inline", words, cited: citedRightAfter(after), line })
  }
  return quotes
}

/** True when a citation follows the quote before the sentence ends: `"…" [@x].` or `"….". [@x]` */
function citedRightAfter(after: string): boolean {
  return /^[^.!?]*?\[@/.test(after) || /^\s*[.!?,;:]?\s*\[@/.test(after)
}

/**
 * Prose an originality review should compare against sources: paragraphs,
 * headings, list items, and notes, with cited quotations, code, figures, and
 * citation markers removed (cited quotes are allowed to match their source).
 */
export function reviewableProse(article: Pick<Article, "content">, bodyLineOffset = 0): readonly { line: number; text: string }[] {
  const tree = parseMarkdown(article.content)
  const prose: { line: number; text: string }[] = []
  visit(tree, (node) => {
    if (node.type === "code") return SKIP
    if (node.type === "blockquote") {
      return hasCitation(plainText(node)) ? SKIP : undefined
    }
    if (node.type === "paragraph" || node.type === "heading" || node.type === "tableCell") {
      const text = removeCitedQuotes(plainText(node)).replace(CITATION_PATTERN, "").replace(/\s+/g, " ").trim()
      if (text) prose.push({ line: (node.position?.start.line ?? 1) + bodyLineOffset, text })
      return SKIP
    }
    return undefined
  })
  return prose
}

function removeCitedQuotes(text: string): string {
  return text.replace(QUOTE_PATTERN, (quote, _inner: string, offset: number) =>
    citedRightAfter(text.slice(offset + quote.length)) ? " " : quote,
  )
}

// ---------------------------------------------------------------------------
// The library

export function buildLibrary(input: LibraryInput): Library {
  const articles = Object.entries(input.rawPosts)
    .map(([path, raw]) => parseArticle(path, raw))
    .sort(newestFirst)
  const bySlug = new Map(articles.map((article) => [article.slug, article]))

  const tracks = input.topics.flatMap((topic) =>
    topic.tracks.map((track): TrackPath => {
      const existing = track.articles.filter((slug, index, all) => bySlug.has(slug) && all.indexOf(slug) === index)
      return {
        topic: topic.slug,
        track: track.slug,
        title: track.title,
        description: track.description,
        listed: track.articles,
        entries: existing.map((slug, index) => {
          const article = bySlug.get(slug)!
          return { slug, title: article.title, abstract: article.abstract, part: index + 1 }
        }),
      }
    }),
  )

  const linkedFrom = new Map<string, string[]>()
  for (const article of articles) {
    for (const slug of new Set(article.links.map((link) => link.slug))) {
      if (slug === article.slug || !bySlug.has(slug)) continue
      linkedFrom.set(slug, [...(linkedFrom.get(slug) ?? []), article.slug])
    }
  }

  return {
    articles,
    bibliography: parseBibliography(input.bibliographyYaml),
    tracks,
    linkedFrom,
  }
}

/** Source keys an article uses, in order of first use: citations and figure sources by line. */
export function citedKeys(article: Pick<Article, "citations" | "figures">): readonly string[] {
  const uses = [
    ...article.citations.flatMap((citation) => citation.items.map((item) => ({ key: item.key, line: citation.line }))),
    ...article.figures.flatMap((figure) =>
      figure.credit && figure.credit.kind !== "original" ? [{ key: figure.credit.source, line: figure.line }] : [],
    ),
  ]
  // Stable sort keeps text order within a line.
  uses.sort((a, b) => a.line - b.line)
  return [...new Set(uses.map((use) => use.key))]
}

function preview(article: Article): LinkPreview {
  return { slug: article.slug, title: article.title, abstract: article.abstract }
}

export function pathPosition(slug: string, lib: Library): PathPosition | undefined {
  for (const track of lib.tracks) {
    const index = track.entries.findIndex((entry) => entry.slug === slug)
    if (index === -1) continue
    return {
      topic: track.topic,
      track: track.track,
      trackTitle: track.title,
      part: index + 1,
      of: track.entries.length,
      previous: track.entries[index - 1],
      next: track.entries[index + 1],
    }
  }
  return undefined
}

export function getArticleView(slug: string, lib: Library): ArticleView | undefined {
  const article = lib.articles.find((candidate) => candidate.slug === slug)
  if (!article) return undefined
  const bySlug = new Map(lib.articles.map((candidate) => [candidate.slug, candidate]))
  const known = (key: string) => lib.bibliography.get(key)

  const references = citedKeys(article)
    .map(known)
    .filter((source) => source !== undefined)
    .map((source, index) => ({ number: index + 1, source }))

  const linkPreviews: Record<string, LinkPreview> = {}
  for (const link of article.links) {
    const target = bySlug.get(link.slug)
    if (target) linkPreviews[link.slug] = preview(target)
  }

  return {
    article,
    references,
    furtherReading: article.furtherReading.map(known).filter((source) => source !== undefined),
    linkPreviews,
    linkedFrom: (lib.linkedFrom.get(slug) ?? []).map((from) => preview(bySlug.get(from)!)),
    position: pathPosition(slug, lib),
  }
}

/** A topic's tracks in display order, empty ones included (the page skips them). */
export function getTopicTracks(topic: TopicSlug, lib: Library): readonly TrackPath[] {
  return lib.tracks.filter((track) => track.topic === topic)
}
