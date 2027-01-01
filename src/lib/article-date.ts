/**
 * An article's date, e.g. "Nov 27, 2026". Front matter dates ("2026-11-27") parse
 * as UTC midnight, so format in UTC too; local time would show the day before
 * anywhere west of Greenwich.
 */
export function formatArticleDate(date: string): string {
  return new Date(date).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    timeZone: "UTC",
  })
}
