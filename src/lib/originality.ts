// Originality review: finds passages of an article whose wording follows a
// source too closely, even when the source is cited (close paraphrase is still
// plagiarism). Pure; scripts/originality-review.ts handles files and output.
//
// Method: both texts become lowercase word sequences; every run of SHINGLE
// consecutive words in a paragraph is looked up in the source. A paragraph is
// reported when it shares a long unbroken run of words with a source, or when a
// large share of its runs appear there (reworded sentence by sentence).

export interface OverlapMatch {
  line: number
  articleExcerpt: string
  sourceKey: string
  sourceExcerpt: string
  /** Longest run of consecutive words the paragraph shares with the source. */
  sharedWords: number
  /** 0–1: the share of the paragraph's word runs found in the source. */
  score: number
}

export interface OriginalityReport {
  slug: string
  checkedAt: string
  /** Closest first. */
  matches: readonly OverlapMatch[]
  /** Sources compared against. */
  checkedSources: readonly string[]
  /** Sources the article uses that have no saved text, so weren't compared. */
  uncheckedSources: readonly string[]
}

export interface OverlapThresholds {
  minSharedWords: number
  minScore: number
}

export const DEFAULT_THRESHOLDS: OverlapThresholds = { minSharedWords: 8, minScore: 0.3 }

/** Words per shingle; 5 is long enough that common phrases rarely match by chance. */
const SHINGLE = 5
/** Paragraphs with fewer shingles than this are too short to score fairly. */
const MIN_SHINGLES_FOR_SCORE = 6

export interface ReviewInput {
  slug: string
  /** Prose to check, from reviewableProse(). */
  prose: readonly { line: number; text: string }[]
  /** Every source key the article uses (citations, figures, further reading). */
  sourceKeys: readonly string[]
}

export function words(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[’']/g, "")
    .split(/[^\p{L}\p{N}]+/u)
    .filter(Boolean)
}

interface IndexedSource {
  key: string
  words: string[]
  /** shingle → first word index in the source. */
  shingles: Map<string, number>
}

function indexSource(key: string, text: string): IndexedSource {
  const sourceWords = words(text)
  const shingles = new Map<string, number>()
  for (let i = 0; i + SHINGLE <= sourceWords.length; i++) {
    const shingle = sourceWords.slice(i, i + SHINGLE).join(" ")
    if (!shingles.has(shingle)) shingles.set(shingle, i)
  }
  return { key, words: sourceWords, shingles }
}

function compare(line: number, paragraph: string[], source: IndexedSource, thresholds: OverlapThresholds): OverlapMatch | undefined {
  const total = paragraph.length - SHINGLE + 1
  if (total <= 0) return undefined

  let matched = 0
  let run = 0
  let best = { length: 0, end: -1, sourceStart: -1 }
  let runSourceStart = -1
  for (let i = 0; i < total; i++) {
    const at = source.shingles.get(paragraph.slice(i, i + SHINGLE).join(" "))
    if (at === undefined) {
      run = 0
      continue
    }
    matched += 1
    if (run === 0) runSourceStart = at
    run += 1
    if (run > best.length) best = { length: run, end: i, sourceStart: runSourceStart }
  }

  const sharedWords = best.length === 0 ? 0 : best.length + SHINGLE - 1
  const score = matched / total
  const scored = total >= MIN_SHINGLES_FOR_SCORE && score >= thresholds.minScore
  if (sharedWords < thresholds.minSharedWords && !scored) return undefined

  const runStart = best.end - best.length + 1
  return {
    line,
    articleExcerpt: paragraph.slice(Math.max(0, runStart), runStart + sharedWords).join(" "),
    sourceKey: source.key,
    sourceExcerpt: source.words.slice(best.sourceStart, best.sourceStart + sharedWords).join(" "),
    sharedWords,
    score: Math.round(score * 100) / 100,
  }
}

export function reviewOriginality(
  input: ReviewInput,
  sourceTexts: ReadonlyMap<string, string>,
  thresholds: OverlapThresholds = DEFAULT_THRESHOLDS,
  now: Date = new Date(),
): OriginalityReport {
  const sources = input.sourceKeys
    .filter((key) => sourceTexts.has(key))
    .map((key) => indexSource(key, sourceTexts.get(key)!))

  const matches = input.prose.flatMap((paragraph) => {
    const paragraphWords = words(paragraph.text)
    return sources.flatMap((source) => compare(paragraph.line, paragraphWords, source, thresholds) ?? [])
  })
  matches.sort((a, b) => b.sharedWords - a.sharedWords || b.score - a.score)

  return {
    slug: input.slug,
    checkedAt: now.toISOString(),
    matches,
    checkedSources: sources.map((source) => source.key),
    uncheckedSources: input.sourceKeys.filter((key) => !sourceTexts.has(key)),
  }
}

export function formatReport(report: OriginalityReport): string {
  const lines = [
    `# Originality review: ${report.slug}`,
    "",
    `Checked ${report.checkedAt}. Cited quotations are excluded; everything else is your wording.`,
    "",
  ]
  if (report.checkedSources.length === 0) {
    const reason = report.uncheckedSources.length === 0 ? "This post cites no sources" : "No saved source text was found"
    lines.push(`${reason}, so nothing was compared.`, "")
  } else if (report.matches.length === 0) {
    lines.push(`No passages follow ${report.checkedSources.join(", ")} closely.`, "")
  } else {
    lines.push(`## ${report.matches.length} passage(s) to rewrite in your own words or quote with a citation`, "")
    for (const match of report.matches) {
      lines.push(
        `### Line ${match.line} · ${match.sourceKey} · ${match.sharedWords} words in a row · ${Math.round(match.score * 100)}% of phrases shared`,
        "",
        `- Yours: "${match.articleExcerpt}"`,
        `- Source: "${match.sourceExcerpt}"`,
        "",
      )
    }
  }
  if (report.uncheckedSources.length > 0) {
    lines.push(
      "## Not checked",
      "",
      `No saved text for: ${report.uncheckedSources.join(", ")}. Save each as sources/<key>.txt to include it.`,
      "",
    )
  }
  return lines.join("\n")
}
