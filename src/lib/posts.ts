// Pure post parsing, shared by the site (src/lib/data.ts) and the Node scripts
// (scripts/*), which read posts from disk instead of through import.meta.glob.
// zod/mini keeps validation cheap: this module ships to the client (search, latest posts).
import * as z from "zod/mini"
import { parse as parseYaml } from "yaml"

export interface ArticleSource {
  slug: string
  title: string
  excerpt: string
  date: string
  readTime: string
  tags: string[]
  /** Longer summary shown at the top of the article; falls back to `excerpt`. */
  abstract?: string
  /** ISO date of the last substantive revision. */
  revised?: string
  /** Bibliography keys of work that shaped the post without being cited in the text. */
  furtherReading?: string[]
  /** Raw markdown body (frontmatter stripped). Rendered by the `Markdown` component. */
  content: string
}

const isoDate = z.string().check(z.regex(/^\d{4}-\d{2}-\d{2}$/))

const frontmatterSchema = z.object({
  title: z.string(),
  excerpt: z.string(),
  // ISO date (YYYY-MM-DD); posts are sorted by comparing these strings.
  date: isoDate,
  readTime: z.string(),
  tags: z._default(z.array(z.string()), []),
  abstract: z.optional(z.string()),
  revised: z.optional(isoDate),
  furtherReading: z.optional(z.array(z.string())),
})

type Frontmatter = z.infer<typeof frontmatterSchema>

// Splits "---\n<yaml>\n---\n<body>" into its YAML block and markdown body.
const FRONTMATTER_PATTERN = /^---\r?\n([\s\S]*?)\r?\n---\r?\n?([\s\S]*)$/

interface ParsedPost {
  data: Frontmatter
  body: string
  /** Lines in the file before the body starts, so body line N is file line N + bodyLineOffset. */
  bodyLineOffset: number
}

/** Parses and validates a post's frontmatter, naming the file in any error. */
function parseFrontmatter(path: string, raw: string): ParsedPost {
  const match = FRONTMATTER_PATTERN.exec(raw)
  if (!match) {
    throw new Error(`Article ${path} is missing its "---" YAML frontmatter block.`)
  }
  let yaml: unknown
  try {
    yaml = parseYaml(match[1])
  } catch (error) {
    const reason = error instanceof Error ? error.message : String(error)
    throw new Error(`Article ${path} has invalid YAML frontmatter: ${reason}`)
  }
  const result = frontmatterSchema.safeParse(yaml)
  if (!result.success) {
    throw new Error(
      `Article ${path} has invalid frontmatter (expected title, excerpt, date as YYYY-MM-DD, readTime, tags; optional abstract, revised, furtherReading):\n${z.prettifyError(result.error)}`,
    )
  }
  const bodyStart = raw.length - match[2].length
  const bodyLineOffset = raw.slice(0, bodyStart).split("\n").length - 1
  return { data: result.data, body: match[2], bodyLineOffset }
}

export function slugFromPath(path: string): string {
  return path.slice(path.lastIndexOf("/") + 1).replace(/\.md$/, "")
}

/** A post plus where its body starts in the file, for line numbers in credit problems. */
export interface SourcedPost {
  post: ArticleSource
  bodyLineOffset: number
}

export function parsePost(path: string, raw: string): SourcedPost {
  const { data, body, bodyLineOffset } = parseFrontmatter(path, raw)
  // trim() drops leading blank lines; count them so body lines still map to file lines.
  const leadingLines = body.length - body.trimStart().length
  const skipped = body.slice(0, leadingLines).split("\n").length - 1
  return {
    post: { slug: slugFromPath(path), ...data, content: body.trim() },
    bodyLineOffset: bodyLineOffset + skipped,
  }
}

export function toArticleSource(path: string, raw: string): ArticleSource {
  return parsePost(path, raw).post
}

export function newestFirst(a: Pick<ArticleSource, "date">, b: Pick<ArticleSource, "date">): number {
  return b.date.localeCompare(a.date)
}
