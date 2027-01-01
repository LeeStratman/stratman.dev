// pnpm review:originality <slug>
// Compares a post's own wording with the saved text of every source it uses and
// writes a report to tmp/originality/<slug>.md. Source texts live in sources/
// (gitignored: they're other people's copyrighted work), one file per bibliography
// key: sources/<key>.txt or sources/<key>.md.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs"
import { join } from "node:path"
import { citedKeys, parseArticle, reviewableProse } from "@/lib/articles"
import { formatReport, reviewOriginality } from "@/lib/originality"
import { parsePost } from "@/lib/posts"
import { readLibraryInput } from "./content-files"

const ROOT = join(import.meta.dirname, "..")
const SOURCES_DIR = join(ROOT, "sources")
const REPORT_DIR = join(ROOT, "tmp", "originality")

const slug = process.argv[2]
if (!slug) {
  console.error("Usage: pnpm review:originality <post-slug>")
  process.exit(1)
}

const { rawPosts } = readLibraryInput()
const path = `../content/articles/${slug}.md`
const raw = rawPosts[path]
if (!raw) {
  console.error(`No post named "${slug}" in src/content/articles/.`)
  process.exit(1)
}

const article = parseArticle(path, raw)
const sourceKeys = [...new Set([...citedKeys(article), ...article.furtherReading])]
const sourceTexts = new Map<string, string>()
for (const key of sourceKeys) {
  const file = [".txt", ".md"].map((ext) => join(SOURCES_DIR, key + ext)).find(existsSync)
  if (file) sourceTexts.set(key, readFileSync(file, "utf8"))
}

const report = reviewOriginality(
  { slug, prose: reviewableProse(article, parsePost(path, raw).bodyLineOffset), sourceKeys },
  sourceTexts,
)
mkdirSync(REPORT_DIR, { recursive: true })
const reportPath = join(REPORT_DIR, `${slug}.md`)
writeFileSync(reportPath, formatReport(report))

console.log(
  `${report.matches.length} passage(s) to look at; compared against ${sourceTexts.size} of ${sourceKeys.length} source(s).`,
)
if (report.uncheckedSources.length > 0) console.log(`Not checked (no saved text): ${report.uncheckedSources.join(", ")}`)
console.log(`Report: ${reportPath}`)
console.log("Also run /credit-review in Claude Code to catch borrowed ideas with no citation at all.")
