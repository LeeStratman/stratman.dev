// How sources and articles are cited: an APA-like author–year reference style
// for the References list and llms-full.txt, and BibTeX for "Cite this article".
import type { Person, Source } from "@/lib/bibliography"

/** A reference split into parts, so the page can italicize the work's name. */
export interface ReferenceParts {
  authors: string
  year: number
  /** The title, italic when the source is a whole work (book, web page). */
  title: string
  titleItalic: boolean
  /** Journal, book, or venue, italic; for chapters this is the book. */
  container?: string
  /** Volume, issue, pages, publisher, access date. */
  details?: string
  /** DOI link when known, otherwise the URL. */
  link?: string
}

function initials(given: string): string {
  return given
    .split(/[\s-]+/)
    .filter(Boolean)
    .map((name) => `${name[0].toUpperCase()}.`)
    .join(" ")
}

function personName(person: Person): string {
  // An organization as author ("PostgreSQL Global Development Group") has no given name.
  if (!person.given.trim()) return person.family
  return `${person.family}, ${initials(person.given)}`
}

export function formatAuthors(authors: readonly Person[]): string {
  const names = authors.map(personName)
  if (names.length <= 1) return names.join("")
  if (names.length === 2) return `${names[0]}, and ${names[1]}`
  return `${names.slice(0, -1).join(", ")}, and ${names.at(-1)}`
}

const WHOLE_WORKS = new Set<Source["kind"]>(["book", "web"])

function details(source: Source): string | undefined {
  const pieces: string[] = []
  switch (source.kind) {
    case "article": {
      const volume = source.volume ? `${source.volume}${source.issue ? `(${source.issue})` : ""}` : undefined
      pieces.push(...[volume, source.pages].filter((piece) => piece !== undefined))
      break
    }
    case "chapter":
      if (source.pages) pieces.push(`pp. ${source.pages}`)
      if (source.publisher) pieces.push(source.publisher)
      break
    case "book":
      if (source.publisher) pieces.push(source.publisher)
      break
    case "web":
      if (source.accessed) pieces.push(`accessed ${source.accessed}`)
      break
    case "paper":
    case "talk":
      if (source.pages) pieces.push(source.pages)
      break
  }
  return pieces.length > 0 ? pieces.join(", ") : undefined
}

export function referenceParts(source: Source): ReferenceParts {
  return {
    authors: formatAuthors(source.authors),
    year: source.year,
    title: source.title,
    titleItalic: WHOLE_WORKS.has(source.kind),
    container: source.container,
    details: details(source),
    link: source.doi ? `https://doi.org/${source.doi}` : source.url,
  }
}

/** Ends a title with a period unless it already ends in punctuation ("Why?" stays "Why?"). */
export function withPeriod(title: string): string {
  return /[.?!]$/.test(title) ? title : `${title}.`
}

/** Plain-text reference, e.g. "Brooks, F. P. (1987). No silver bullet. Computer, 20(4), 10–19. https://doi.org/…" */
export function formatReference(source: Source): string {
  const parts = referenceParts(source)
  const container = parts.container ? ` ${source.kind === "chapter" ? "In " : ""}${parts.container}${parts.details ? `, ${parts.details}` : ""}.` : parts.details ? ` ${parts.details}.` : ""
  return `${parts.authors} (${parts.year}). ${withPeriod(parts.title)}${container}${parts.link ? ` ${parts.link}` : ""}`
}

const STOP_WORDS = new Set(["a", "an", "the", "is", "are", "of", "on", "in", "and", "to", "how", "what", "why"])

/** BibTeX for citing an article of this site. */
export function bibtexFor(article: { title: string; date: string; slug: string }, url: string): string {
  const year = article.date.slice(0, 4)
  const word = article.title
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .find((candidate) => candidate && !STOP_WORDS.has(candidate))
  return [
    `@online{stratman${year}${word ?? article.slug.replace(/[^a-z0-9]/g, "")},`,
    "  author  = {Stratman, Lee},",
    `  title   = {${article.title}},`,
    `  year    = {${year}},`,
    `  date    = {${article.date}},`,
    `  url     = {${url}},`,
    "}",
  ].join("\n")
}
