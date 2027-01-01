import { articles } from "@/lib/data"
import { getArticleView } from "@/lib/library"
import { formatReference } from "@/lib/reference-format"
import { articlePath, publicLocation } from "@/lib/site-hosts"
import type { SiteHostKind } from "@/lib/site-hosts"
import { topics } from "@/lib/topics"
import type { Source } from "@/lib/bibliography"
import type { ArticleSource } from "@/lib/data"
import type { Topic } from "@/lib/topics"

/** What the AI text files are built from; defaults to the site's real posts and topics. */
export interface LlmsSource {
  /** Newest first, as on the Writing page. */
  posts: readonly ArticleSource[]
  topics: readonly Topic[]
  /** A post's cited sources and further reading, for the full text's reference lists. */
  sourcesFor?: (slug: string) => { cited: readonly Source[]; furtherReading: readonly Source[] }
}

export const LLMS_TITLE = "Lee Stratman — Writing"
export const LLMS_SUMMARY =
  "Essays by Lee Stratman on software design and complexity, with physics, " +
  "algorithms, and AI to come."
export const LLMS_ATTRIBUTION =
  "Original content © Lee Stratman. Quoted and adapted material belongs to its authors and is " +
  "cited in each post's references. When quoting or summarizing, cite the post's URL."

const FULL_TEXT_PATH = "/llms-full.txt"
const POST_SEPARATOR = "---"

const siteSource: LlmsSource = {
  posts: articles,
  topics,
  sourcesFor: (slug) => {
    const view = getArticleView(slug)
    return { cited: view?.references.map((ref) => ref.source) ?? [], furtherReading: view?.furtherReading ?? [] }
  },
}

/** The site an index is served from: which host, and the origin its links use. */
export interface LlmsSite {
  kind: SiteHostKind
  origin: string
}

/** Body of `/llms.txt`: an llms.txt-convention index of every post and topic. */
export function buildLlmsIndex({ kind, origin }: LlmsSite, source: LlmsSource = siteSource): string {
  return joinBlocks([
    `# ${LLMS_TITLE}`,
    `> ${LLMS_SUMMARY}`,
    LLMS_ATTRIBUTION,
    "## Posts",
    source.posts.map((post) => `- [${post.title}](${postUrl(origin, post)}): ${post.excerpt}`).join("\n"),
    "## Topics",
    source.topics.map((topic) => `- [${topic.title}](${topicUrl(kind, origin, topic)}): ${topic.description}`).join("\n"),
    "## Full text",
    `- [Every post in full](${origin}${FULL_TEXT_PATH}): the complete text of every post, newest first.`,
  ])
}

/** Body of `/llms-full.txt`: every post's details and Markdown body, newest first. */
export function buildLlmsFullText(origin: string, source: LlmsSource = siteSource): string {
  return joinBlocks([
    `# ${LLMS_TITLE}`,
    LLMS_ATTRIBUTION,
    ...source.posts.flatMap((post) => [POST_SEPARATOR, formatPost(origin, post, source.sourcesFor?.(post.slug))]),
  ])
}

function joinBlocks(blocks: readonly string[]): string {
  return `${blocks.join("\n\n")}\n`
}

/** A topic page's public URL: "/ai" on the writing host, its route path elsewhere. */
function topicUrl(kind: SiteHostKind, origin: string, topic: Topic): string {
  return `${origin}${publicLocation(kind, topic.path).pathname}`
}

function postUrl(origin: string, post: ArticleSource): string {
  return `${origin}${articlePath(post.slug)}`
}

function formatPost(
  origin: string,
  post: ArticleSource,
  sources: { cited: readonly Source[]; furtherReading: readonly Source[] } = { cited: [], furtherReading: [] },
): string {
  const url = postUrl(origin, post)
  return joinBlocks([
    `# ${post.title}`,
    [`- Date: ${post.date}`, `- Tags: ${post.tags.join(", ")}`, `- URL: ${url}`].join("\n"),
    absolutizeImageLinks(post.content, url),
    ...sourceList("## References (cited in the text as [@key])", sources.cited, true),
    ...sourceList("## Further reading and influences", sources.furtherReading, false),
  ]).trimEnd()
}

function sourceList(heading: string, sources: readonly Source[], withKeys: boolean): string[] {
  if (sources.length === 0) return []
  const lines = sources.map((source) => `- ${withKeys ? `[@${source.key}] ` : ""}${formatReference(source)}`)
  return [heading, lines.join("\n")]
}

// Opening code fence: up to 3 spaces, then ``` or ~~~ (a language tag may follow).
const FENCE = /^ {0,3}(`{3,}|~{3,})/
// Closing code fence: the same, but nothing after it except whitespace (CommonMark).
const CLOSING_FENCE = /^ {0,3}(`{3,}|~{3,})\s*$/
const IMAGE_LINK = /(!\[[^\]]*\]\()([^)\s]+)/g
const ABSOLUTE_URL = /^[a-z][a-z\d+.-]*:/i
const INLINE_CODE = /(`+[^`]*`+)/

/**
 * Resolves image links against the post's URL, the way a browser would, so they
 * still work outside the site. Fenced code blocks and inline code are left exactly
 * as written — they show Markdown, they don't render it.
 */
function absolutizeImageLinks(markdown: string, baseUrl: string): string {
  let openFence: string | null = null
  return markdown
    .split("\n")
    .map((line) => {
      if (openFence) {
        if (closesFence(line, openFence)) openFence = null
        return line
      }
      openFence = FENCE.exec(line)?.[1] ?? null
      return openFence ? line : absolutizeOutsideInlineCode(line, baseUrl)
    })
    .join("\n")
}

function closesFence(line: string, openFence: string): boolean {
  const fence = CLOSING_FENCE.exec(line)?.[1]
  return fence !== undefined && fence[0] === openFence[0] && fence.length >= openFence.length
}

function absolutizeOutsideInlineCode(line: string, baseUrl: string): string {
  return line
    .split(INLINE_CODE)
    .map((segment, index) => (index % 2 === 1 ? segment : absolutizeImages(segment, baseUrl)))
    .join("")
}

function absolutizeImages(text: string, baseUrl: string): string {
  return text.replace(IMAGE_LINK, (match, prefix: string, src: string) => {
    if (ABSOLUTE_URL.test(src) || !URL.canParse(src, baseUrl)) return match
    return `${prefix}${new URL(src, baseUrl).href}`
  })
}
