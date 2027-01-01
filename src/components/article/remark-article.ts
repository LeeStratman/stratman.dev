// Remark plugins that turn the article syntax into elements the renderer maps:
//   [@key]        → <sup data-cite="key|locator;…">          (citations)
//   [^a] + defs   → <span data-sidenote="a"> note </span>      (margin notes)
//   ```figure     → <figure data-figure="1">                   (numbered figures)
// The library (src/lib/articles.ts) parses the same syntax for the credit checks.
import { visit, SKIP } from "unist-util-visit"
import { unified } from "unified"
import remarkParse from "remark-parse"
import remarkGfm from "remark-gfm"
import type { FootnoteDefinition, PhrasingContent, Root, RootContent, Text } from "mdast"
import { CITATION_PATTERN, FIGURE_LANG, parseCitationGroup } from "@/lib/articles"
import type { CitedItem } from "@/lib/articles"

/** Encodes cited items for a data attribute: "key|locator;key". */
export function encodeCite(items: readonly CitedItem[]): string {
  return items.map((item) => (item.locator ? `${item.key}|${item.locator}` : item.key)).join(";")
}

export function decodeCite(value: string): CitedItem[] {
  return value.split(";").map((part) => {
    const [key, locator] = part.split("|")
    return locator ? { key, locator } : { key }
  })
}

type HastData = { hName: string; hProperties: Record<string, string> }

function element(hName: string, hProperties: Record<string, string>, children: PhrasingContent[] = []): PhrasingContent {
  // A custom node; mdast-util-to-hast renders it from data.hName / data.hProperties.
  return { type: "emphasis", data: { hName, hProperties }, children }
}

export function remarkCitations() {
  return (tree: Root) => {
    visit(tree, "text", (node: Text, index, parent) => {
      if (!parent || index === undefined) return
      const parts: PhrasingContent[] = []
      let last = 0
      for (const match of node.value.matchAll(CITATION_PATTERN)) {
        const items = parseCitationGroup(match[1])
        if (!items) continue
        if (match.index > last) parts.push({ type: "text", value: node.value.slice(last, match.index) })
        parts.push(element("sup", { dataCite: encodeCite(items) }))
        last = match.index + match[0].length
      }
      if (parts.length === 0) return
      if (last < node.value.length) parts.push({ type: "text", value: node.value.slice(last) })
      parent.children.splice(index, 1, ...(parts as typeof parent.children))
      return [SKIP, index + parts.length]
    })
  }
}

/** Replaces footnote references with inline notes, lettered a, b, c… in order of appearance. */
export function remarkSidenotes() {
  return (tree: Root) => {
    const definitions = new Map<string, FootnoteDefinition>()
    visit(tree, "footnoteDefinition", (node) => {
      definitions.set(node.identifier, node)
    })
    if (definitions.size === 0) return

    const labels = new Map<string, string>()
    visit(tree, "footnoteReference", (node, index, parent) => {
      if (!parent || index === undefined) return
      const definition = definitions.get(node.identifier)
      if (!definition) return
      if (!labels.has(node.identifier)) labels.set(node.identifier, String.fromCharCode(97 + labels.size))
      // A note is phrasing content inside a paragraph, so only its paragraphs' inline content is kept.
      const content = definition.children.flatMap((child): PhrasingContent[] =>
        child.type === "paragraph" ? [...child.children, { type: "text", value: " " }] : [],
      )
      parent.children.splice(index, 1, element("span", { dataSidenote: labels.get(node.identifier)! }, content) as never)
    })

    tree.children = tree.children.filter((child: RootContent) => child.type !== "footnoteDefinition")
  }
}

/** Ids the article page already uses, so a heading never takes one. */
const RESERVED_IDS = /^(?:references|main-content|figure-\d+|ref-\d+)$/

/** "Why the behavior is hard to see?" → "why-the-behavior-is-hard-to-see" */
export function headingSlug(text: string): string {
  return text
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
}

function plainText(node: { type: string; value?: unknown; children?: unknown[] }): string {
  if (typeof node.value === "string" && (node.type === "text" || node.type === "inlineCode")) return node.value
  return (node.children ?? []).map((child) => plainText(child as typeof node)).join("")
}

/**
 * Gives `##` and `###` headings a unique id and a section number: §1, §2, and
 * §2.1 for a `###` under the second `##`. A `###` before any `##` gets an id only.
 */
export function remarkSections() {
  return (tree: Root) => {
    const taken = new Set<string>()
    let major = 0
    let minor = 0
    visit(tree, "heading", (node) => {
      if (node.depth !== 2 && node.depth !== 3) return
      let section: string | undefined
      if (node.depth === 2) {
        major += 1
        minor = 0
        section = String(major)
      } else if (major > 0) {
        minor += 1
        section = `${major}.${minor}`
      }
      const base = headingSlug(plainText(node)) || "section"
      let id = base
      for (let n = 2; taken.has(id) || RESERVED_IDS.test(id); n += 1) id = `${base}-${n}`
      taken.add(id)
      node.data = {
        ...node.data,
        hProperties: { ...node.data?.hProperties, id, ...(section ? { dataSection: section } : {}) },
      }
    })
  }
}

export interface OutlineEntry {
  id: string
  /** "2" or "2.1"; absent for a ### before any ##. */
  section?: string
  title: string
  depth: 2 | 3
}

/**
 * The article's ## and ### headings, with the same ids and numbers the rendered
 * page gives them: it runs the renderer's own remark plugins over the markdown.
 */
export function articleOutline(markdown: string): OutlineEntry[] {
  const processor = unified()
    .use(remarkParse)
    .use(remarkGfm)
    .use(remarkSidenotes)
    .use(remarkCitations)
    .use(remarkFigures)
    .use(remarkSections)
  // The plugins only rewrite nodes in place, so the tree is still an mdast root.
  const tree = processor.runSync(processor.parse(markdown)) as Root
  const entries: OutlineEntry[] = []
  visit(tree, "heading", (node) => {
    if (node.depth !== 2 && node.depth !== 3) return
    const { id, dataSection } = (node.data?.hProperties ?? {}) as { id?: string; dataSection?: string }
    if (!id) return
    entries.push({ id, title: plainText(node).trim(), depth: node.depth, ...(dataSection ? { section: dataSection } : {}) })
  })
  return entries
}

export function remarkFigures() {
  return (tree: Root) => {
    let number = 0
    visit(tree, "code", (node, index, parent) => {
      if (node.lang !== FIGURE_LANG || !parent || index === undefined) return
      number += 1
      parent.children.splice(index, 1, {
        type: "paragraph",
        data: { hName: "figure", hProperties: { dataFigure: String(number) } } as HastData,
        children: [],
      } as never)
    })
  }
}
