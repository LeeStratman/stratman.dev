// Runs the credit checks against the content on disk and fails on any problem.
// Part of `pnpm build`, so a post with missing credit can't deploy.
import { buildLibrary } from "@/lib/articles"
import { CreditCheckError, checkCredit, reportCreditProblems } from "@/lib/credit-checks"
import { readLibraryInput } from "./content-files"

try {
  const library = buildLibrary(readLibraryInput())
  reportCreditProblems(checkCredit(library), "fail")
  console.log(`Credit checks passed for ${library.articles.length} posts and ${library.bibliography.size} sources.`)
} catch (error) {
  console.error(error instanceof CreditCheckError ? error.message : error)
  process.exit(1)
}
