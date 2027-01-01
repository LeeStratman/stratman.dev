// Reads the writing content from disk for the Node scripts, which can't use import.meta.glob.
import { readFileSync, readdirSync } from "node:fs"
import { join } from "node:path"
import type { LibraryInput } from "@/lib/articles"
import { topics } from "@/lib/topics"

const CONTENT_DIR = join(import.meta.dirname, "..", "src", "content")

export function readLibraryInput(): LibraryInput {
  const articlesDir = join(CONTENT_DIR, "articles")
  const rawPosts = Object.fromEntries(
    readdirSync(articlesDir)
      .filter((file) => file.endsWith(".md"))
      .map((file) => [`../content/articles/${file}`, readFileSync(join(articlesDir, file), "utf8")]),
  )
  return { rawPosts, bibliographyYaml: readFileSync(join(CONTENT_DIR, "references.yaml"), "utf8"), topics }
}
