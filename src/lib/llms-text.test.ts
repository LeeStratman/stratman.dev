import { describe, expect, it } from "vitest"
import { Atom } from "lucide-react"
import { articles as posts } from "@/lib/data"
import {
  LLMS_ATTRIBUTION,
  LLMS_SUMMARY,
  LLMS_TITLE,
  buildLlmsFullText,
  buildLlmsIndex,
} from "@/lib/llms-text"
import type { ArticleSource } from "@/lib/data"
import type { LlmsSite, LlmsSource } from "@/lib/llms-text"
import type { Topic } from "@/lib/topics"

const ORIGIN = "https://writing.stratman.dev"
const PREVIEW_ORIGIN = "https://stratman-dev-git-preview.vercel.app"
const LEARN_SITE: LlmsSite = { kind: "writing", origin: ORIGIN }
const PREVIEW_SITE: LlmsSite = { kind: "other", origin: PREVIEW_ORIGIN }

function buildPost(overrides: Partial<ArticleSource> = {}): ArticleSource {
  return {
    slug: "plain-post",
    title: "Plain Post",
    excerpt: "A post with no images.",
    date: "2026-07-01",
    readTime: "3 min read",
    tags: ["Testing", "Markdown"],
    content: "## Heading\n\nSome text with a | table | cell |.\n\n```ts\nconst x = 1\n```",
    ...overrides,
  }
}

const NEWER_POST = buildPost({ slug: "newer-post", title: "Newer Post", date: "2026-08-01" })
const OLDER_POST = buildPost()
const TOPIC: Topic = {
  slug: "physics",
  title: "Physics",
  subtitle: "The Fundamental Forces",
  description: "Gravity, waves, light, and the cosmic scale.",
  tags: ["Gravity"],
  path: "/writing/physics",
  tracks: [],
  hero: { tag: "", title: "", description: "", icon: Atom },
  metaDescription: "",
}

function sourceWith(...postsInOrder: ArticleSource[]): LlmsSource {
  return { posts: postsInOrder, topics: [TOPIC] }
}

function fullTextOfPostWithBody(content: string): string {
  return buildLlmsFullText(ORIGIN, sourceWith(buildPost({ slug: "img-post", content })))
}

describe("buildLlmsIndex", () => {
  it("opens with the title, the summary as a quote, and the attribution line", () => {
    const index = buildLlmsIndex(LEARN_SITE, sourceWith(OLDER_POST))

    expect(index.startsWith(`# ${LLMS_TITLE}\n\n> ${LLMS_SUMMARY}\n\n${LLMS_ATTRIBUTION}\n`)).toBe(true)
  })

  it("lists posts in the order given, each linking to its writing-host URL with its excerpt", () => {
    const index = buildLlmsIndex(LEARN_SITE, sourceWith(NEWER_POST, OLDER_POST))

    expect(index).toContain(
      "## Posts\n\n" +
        `- [Newer Post](${ORIGIN}/articles/newer-post): A post with no images.\n` +
        `- [Plain Post](${ORIGIN}/articles/plain-post): A post with no images.`,
    )
  })

  it("lists topics with their description and the writing host's topic URL", () => {
    const index = buildLlmsIndex(LEARN_SITE, sourceWith(OLDER_POST))

    expect(index).toContain(`- [Physics](${ORIGIN}/physics): Gravity, waves, light, and the cosmic scale.`)
  })

  it("links topics at their route path on previews and localhost", () => {
    const index = buildLlmsIndex(PREVIEW_SITE, sourceWith(OLDER_POST))

    expect(index).toContain(`- [Physics](${PREVIEW_ORIGIN}/writing/physics):`)
  })

  it("links to the full-text file", () => {
    const index = buildLlmsIndex(LEARN_SITE, sourceWith(OLDER_POST))

    expect(index).toContain(`(${ORIGIN}/llms-full.txt)`)
  })

  it("points every link at the origin it was given", () => {
    const index = buildLlmsIndex(PREVIEW_SITE, sourceWith(OLDER_POST))

    expect(index).not.toContain(ORIGIN)
    expect(index).toContain(`${PREVIEW_ORIGIN}/articles/plain-post`)
  })

  it("lists every post of the real collection by default", () => {
    const index = buildLlmsIndex(LEARN_SITE)

    const postLinks = index.match(new RegExp(`\\]\\(${ORIGIN}/articles/`, "g")) ?? []
    expect(postLinks).toHaveLength(posts.length)
  })
})

describe("buildLlmsFullText", () => {
  it("opens with the title and the attribution line", () => {
    const fullText = buildLlmsFullText(ORIGIN, sourceWith(OLDER_POST))

    expect(fullText.startsWith(`# ${LLMS_TITLE}\n\n${LLMS_ATTRIBUTION}\n`)).toBe(true)
  })

  it("starts each post with its title, date, tags, and writing-host URL", () => {
    const fullText = buildLlmsFullText(ORIGIN, sourceWith(OLDER_POST))

    expect(fullText).toContain(
      "# Plain Post\n\n- Date: 2026-07-01\n- Tags: Testing, Markdown\n" + `- URL: ${ORIGIN}/articles/plain-post`,
    )
  })

  it("includes posts in the order given", () => {
    const fullText = buildLlmsFullText(ORIGIN, sourceWith(NEWER_POST, OLDER_POST))

    expect(fullText.indexOf("# Newer Post")).toBeLessThan(fullText.indexOf("# Plain Post"))
  })

  it("keeps a body without images exactly as written", () => {
    const fullText = buildLlmsFullText(ORIGIN, sourceWith(OLDER_POST))

    expect(fullText).toContain(`\n\n${OLDER_POST.content}\n`)
  })

  it("makes a site-relative image link a full URL on the serving origin", () => {
    const fullText = fullTextOfPostWithBody("![A diagram](/images/diagram.png)")

    expect(fullText).toContain(`![A diagram](${ORIGIN}/images/diagram.png)`)
  })

  it("resolves a path-relative image link against the post's URL", () => {
    const fullText = fullTextOfPostWithBody("![Chart](chart.png)")

    expect(fullText).toContain(`![Chart](${ORIGIN}/articles/chart.png)`)
  })

  it("leaves an already-absolute image link unchanged", () => {
    const fullText = fullTextOfPostWithBody("![Logo](https://cdn.example.com/logo.png)")

    expect(fullText).toContain("![Logo](https://cdn.example.com/logo.png)")
  })

  it("leaves image syntax inside a fenced code block unchanged", () => {
    const fencedImage = "```md\n![Example](/example.png)\n```"

    const fullText = fullTextOfPostWithBody(fencedImage)

    expect(fullText).toContain(fencedImage)
  })

  it("leaves image syntax inside inline code unchanged", () => {
    const inlineImage = "Write `![alt](/a.png)` to add an image."

    const fullText = fullTextOfPostWithBody(inlineImage)

    expect(fullText).toContain(inlineImage)
  })

  it("keeps a code block open across a fence line that carries a language tag", () => {
    const fencedImage = "```\n```ts\n![Example](/example.png)\n```"

    const fullText = fullTextOfPostWithBody(fencedImage)

    expect(fullText).toContain(fencedImage)
  })

  it("rewrites images after a code block whose fence lines carry a language tag", () => {
    const fullText = fullTextOfPostWithBody("```md\n```ts\n```\n\n![After](/after.png)")

    expect(fullText).toContain(`![After](${ORIGIN}/after.png)`)
  })

  it("closes a code block on a fence line ending in a Windows line break", () => {
    const fullText = fullTextOfPostWithBody("```\r\ncode\r\n```\r\n\r\n![After](/after.png)")

    expect(fullText).toContain(`![After](${ORIGIN}/after.png)`)
  })

  it("rewrites images after a closed code fence", () => {
    const fullText = fullTextOfPostWithBody("```\ncode\n```\n\n![After](/after.png)")

    expect(fullText).toContain(`![After](${ORIGIN}/after.png)`)
  })

  it("contains every post of the real collection by default", () => {
    const fullText = buildLlmsFullText(ORIGIN)

    const postHeaders = fullText.match(new RegExp(`^- URL: ${ORIGIN}/articles/`, "gm")) ?? []
    expect(postHeaders).toHaveLength(posts.length)
  })
})

describe("buildLlmsFullText references", () => {
  const BROOKS = {
    key: "brooks1987",
    kind: "article" as const,
    authors: [{ family: "Brooks", given: "Frederick P." }],
    year: 1987,
    title: "No Silver Bullet",
    container: "Computer",
  }

  it("lists a post's cited sources by key and its further reading after the body", () => {
    const source: LlmsSource = {
      ...sourceWith(buildPost({ content: "Claim [@brooks1987]." })),
      sourcesFor: () => ({ cited: [BROOKS], furtherReading: [BROOKS] }),
    }

    expect(buildLlmsFullText(ORIGIN, source)).toContain(
      "Claim [@brooks1987].\n\n" +
        "## References (cited in the text as [@key])\n\n" +
        "- [@brooks1987] Brooks, F. P. (1987). No Silver Bullet. Computer.\n\n" +
        "## Further reading and influences\n\n" +
        "- Brooks, F. P. (1987). No Silver Bullet. Computer.",
    )
  })

  it("adds no reference sections to a post that cites nothing", () => {
    expect(buildLlmsFullText(ORIGIN, sourceWith(buildPost()))).not.toContain("## References")
  })
})
