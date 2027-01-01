import * as z from "zod/mini"
import { parse as parseYaml } from "yaml"

export type SourceKind = "article" | "book" | "chapter" | "paper" | "talk" | "web"

export interface Person {
  family: string
  given: string
}

/** One work in the shared bibliography (src/content/references.yaml). */
export interface Source {
  /** e.g. "brooks1987"; the YAML map key. */
  key: string
  kind: SourceKind
  authors: readonly Person[]
  year: number
  title: string
  /** Journal, book, conference, event, or site. */
  container?: string
  volume?: string
  issue?: string
  pages?: string
  publisher?: string
  doi?: string
  url?: string
  /** YYYY-MM-DD; required for "web". */
  accessed?: string
}

export type Bibliography = ReadonlyMap<string, Source>

const KEY_PATTERN = /^[A-Za-z0-9_:-]+$/

// Numbers are accepted for volume/issue/pages because YAML reads `volume: 20` as a number.
const text = z.optional(z.pipe(z.union([z.string(), z.number()]), z.transform(String)))

const sourceSchema = z.object({
  kind: z.enum(["article", "book", "chapter", "paper", "talk", "web"]),
  authors: z.array(z.object({ family: z.string(), given: z.string() })).check(z.minLength(1)),
  year: z.int(),
  title: z.string(),
  container: z.optional(z.string()),
  volume: text,
  issue: text,
  pages: text,
  publisher: z.optional(z.string()),
  doi: z.optional(z.string()),
  url: z.optional(z.string()),
  accessed: z.optional(z.string().check(z.regex(/^\d{4}-\d{2}-\d{2}$/))),
})

/**
 * Parses the bibliography YAML (a map of key → source). Malformed entries throw,
 * naming the key, as post frontmatter does. An empty file is an empty bibliography.
 */
export function parseBibliography(yaml: string): Bibliography {
  let data: unknown
  try {
    data = parseYaml(yaml)
  } catch (error) {
    const reason = error instanceof Error ? error.message : String(error)
    throw new Error(`references.yaml is not valid YAML: ${reason}`)
  }
  if (data == null) return new Map()
  if (typeof data !== "object" || Array.isArray(data)) {
    throw new Error("references.yaml must be a map of source keys to sources.")
  }
  const entries = Object.entries(data).map(([key, value]): [string, Source] => [key, parseSource(key, value)])
  return new Map(entries)
}

function parseSource(key: string, value: unknown): Source {
  if (!KEY_PATTERN.test(key)) {
    throw new Error(`references.yaml: source key "${key}" may only use letters, digits, "_", ":", and "-".`)
  }
  const result = sourceSchema.safeParse(value)
  if (!result.success) {
    throw new Error(
      `references.yaml: source "${key}" is invalid (needs kind, authors, year, title):\n${z.prettifyError(result.error)}`,
    )
  }
  return { key, ...result.data }
}

/** Fields each kind needs beyond kind, authors, year, and title. */
const REQUIRED_FIELDS: Record<SourceKind, readonly (keyof Source)[]> = {
  article: ["container"],
  book: ["publisher"],
  chapter: ["container", "publisher"],
  paper: ["container"],
  talk: ["container"],
  web: ["url", "accessed"],
}

/** The fields a source is missing for its kind, empty when complete. */
export function missingFields(source: Source): readonly (keyof Source)[] {
  return REQUIRED_FIELDS[source.kind].filter((field) => !source[field])
}
