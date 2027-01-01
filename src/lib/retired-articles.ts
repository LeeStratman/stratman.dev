/**
 * Articles that were taken down, each pointing at the article that replaced it.
 * Their old addresses redirect permanently, so links and bookmarks keep working.
 */
const replacements: Readonly<Record<string, string>> = {}

/** The slug a retired article now redirects to, or undefined for any other slug. */
export function replacementFor(slug: string): string | undefined {
  return Object.hasOwn(replacements, slug) ? replacements[slug] : undefined
}

/** Every retired slug and its replacement, for the checks. */
export function retiredArticles(): readonly (readonly [string, string])[] {
  return Object.entries(replacements)
}
