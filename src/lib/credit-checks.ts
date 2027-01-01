// Credit checks: the rules that keep every quotation, borrowed idea, figure,
// and link credited and resolvable. Pure; scripts/check-credit.ts runs them
// before the production build, and src/lib/library.ts logs them in dev.
import { missingFields } from "@/lib/bibliography"
import { citedKeys } from "@/lib/articles"
import { isVizId } from "@/lib/vizzes"
import type { Article, Library } from "@/lib/articles"

export type CreditRule =
  | "unknown-source"
  | "incomplete-source"
  | "unused-source"
  | "uncited-quotation"
  | "long-quotation"
  | "figure-without-credit"
  | "unknown-figure"
  | "broken-link"
  | "path-unknown-article"
  | "path-duplicate"
  | "article-without-topic"
  | "legacy-link"

export interface CreditProblem {
  rule: CreditRule
  message: string
  slug?: string
  line?: number
}

/** A single quotation longer than this needs the author's permission; shorten it instead. */
export const LONG_QUOTATION_WORDS = 100

/** Every credit problem in the library at once, in a stable order. */
export function checkCredit(lib: Library): readonly CreditProblem[] {
  return [
    ...lib.articles.flatMap((article) => checkArticle(article, lib)),
    ...checkBibliography(lib),
    ...checkPaths(lib),
  ]
}

function checkArticle(article: Article, lib: Library): CreditProblem[] {
  const slug = article.slug
  const problems: CreditProblem[] = []
  const known = (key: string) => lib.bibliography.has(key)
  const slugs = new Set(lib.articles.map((candidate) => candidate.slug))

  for (const citation of article.citations) {
    for (const { key } of citation.items) {
      if (!known(key)) {
        problems.push({ rule: "unknown-source", slug, line: citation.line, message: `Cites [@${key}], which isn't in src/content/references.yaml.` })
      }
    }
  }
  for (const key of article.furtherReading) {
    if (!known(key)) {
      problems.push({ rule: "unknown-source", slug, message: `furtherReading lists "${key}", which isn't in src/content/references.yaml.` })
    }
  }
  for (const quote of article.quotations) {
    if (!quote.cited) {
      const what = quote.kind === "block" ? "Block quote" : `Quotation of ${quote.words} words`
      problems.push({ rule: "uncited-quotation", slug, line: quote.line, message: `${what} has no citation. Add [@key] after it.` })
    }
    if (quote.words > LONG_QUOTATION_WORDS) {
      problems.push({
        rule: "long-quotation",
        slug,
        line: quote.line,
        message: `Quotation is ${quote.words} words; keep a single quotation to ${LONG_QUOTATION_WORDS} or fewer, or paraphrase it with a citation.`,
      })
    }
  }
  for (const figure of article.figures) {
    if (!figure.credit) {
      problems.push({
        rule: "figure-without-credit",
        slug,
        line: figure.line,
        message: `Figure ${figure.number} needs "credit: original", "credit: adapted" with "source", or "credit: reproduced" with "source" and "permission".`,
      })
    } else if (figure.credit.kind !== "original" && !known(figure.credit.source)) {
      problems.push({ rule: "unknown-source", slug, line: figure.line, message: `Figure ${figure.number} credits "${figure.credit.source}", which isn't in src/content/references.yaml.` })
    }
    if ("viz" in figure.content && !isVizId(figure.content.viz)) {
      problems.push({ rule: "unknown-figure", slug, line: figure.line, message: `Figure ${figure.number} uses viz "${figure.content.viz}", which isn't in src/lib/vizzes.ts.` })
    }
  }
  for (const link of article.links) {
    if (!slugs.has(link.slug)) {
      problems.push({ rule: "broken-link", slug, line: link.line, message: `Links to /articles/${link.slug}, which has no article.` })
    }
    if (link.legacy) {
      problems.push({ rule: "legacy-link", slug, line: link.line, message: `Links to /blog/${link.slug}; write it as /articles/${link.slug}.` })
    }
  }
  return problems
}

function checkBibliography(lib: Library): CreditProblem[] {
  const used = new Set(lib.articles.flatMap((article) => [...citedKeys(article), ...article.furtherReading]))
  const problems: CreditProblem[] = []
  for (const source of lib.bibliography.values()) {
    const missing = missingFields(source)
    if (missing.length > 0) {
      problems.push({ rule: "incomplete-source", message: `Source "${source.key}" (${source.kind}) is missing ${missing.join(", ")}.` })
    }
    if (!used.has(source.key)) {
      problems.push({ rule: "unused-source", message: `Source "${source.key}" isn't cited or listed in furtherReading by any post; remove it or credit it.` })
    }
  }
  return problems
}

function checkPaths(lib: Library): CreditProblem[] {
  const slugs = new Set(lib.articles.map((article) => article.slug))
  /** article slug → "the software track \"complexity\"", where it was first listed. */
  const seen = new Map<string, string>()
  const trackSlugs = new Set<string>()
  const problems: CreditProblem[] = []
  const listed = new Set(lib.tracks.flatMap((track) => track.listed))
  for (const article of lib.articles) {
    if (!listed.has(article.slug)) {
      problems.push({
        rule: "article-without-topic",
        slug: article.slug,
        message: `"${article.slug}" isn't in any topic's tracks; add it to one in src/lib/topics.ts.`,
      })
    }
  }
  for (const track of lib.tracks) {
    const name = `the ${track.topic} track "${track.track}"`
    const key = `${track.topic}/${track.track}`
    if (trackSlugs.has(key)) {
      problems.push({ rule: "path-duplicate", message: `The ${track.topic} topic has two tracks named "${track.track}"; track slugs must be unique.` })
    }
    trackSlugs.add(key)
    for (const slug of track.listed) {
      if (!slugs.has(slug)) {
        problems.push({ rule: "path-unknown-article", message: `${name[0].toUpperCase()}${name.slice(1)} lists "${slug}", which has no post.` })
      }
      const earlier = seen.get(slug)
      if (earlier) {
        const where = earlier === name ? `twice in ${name}` : `in both ${earlier} and ${name}`
        problems.push({ rule: "path-duplicate", slug, message: `"${slug}" is listed ${where}; a post belongs in exactly one track.` })
      }
      seen.set(slug, name)
    }
  }
  return problems
}

export class CreditCheckError extends Error {
  readonly problems: readonly CreditProblem[]

  constructor(problems: readonly CreditProblem[]) {
    super(`Credit checks found ${problems.length} problem(s):\n${formatProblems(problems)}`)
    this.name = "CreditCheckError"
    this.problems = problems
  }
}

export function formatProblems(problems: readonly CreditProblem[]): string {
  return problems
    .map((problem) => {
      const where = problem.slug ? `${problem.slug}${problem.line ? `:${problem.line}` : ""}` : "references/paths"
      return `  [${problem.rule}] ${where} — ${problem.message}`
    })
    .join("\n")
}

/** "fail" throws CreditCheckError (production build); "warn" logs to the terminal (dev). */
export function reportCreditProblems(problems: readonly CreditProblem[], mode: "fail" | "warn"): void {
  if (problems.length === 0) return
  if (mode === "fail") throw new CreditCheckError(problems)
  console.warn(`Credit checks found ${problems.length} problem(s) (the production build will fail until they're fixed):\n${formatProblems(problems)}`)
}
