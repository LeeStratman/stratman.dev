import { describe, expect, it } from "vitest"
import { bibtexFor, formatAuthors, formatReference } from "@/lib/reference-format"
import type { Source } from "@/lib/bibliography"

const person = (family: string, given: string) => ({ family, given })

describe("formatAuthors", () => {
  it("abbreviates given names to initials", () => {
    expect(formatAuthors([person("Brooks", "Frederick P.")])).toBe("Brooks, F. P.")
  })

  it("joins two and several authors with a serial comma", () => {
    expect(formatAuthors([person("Moseley", "Ben"), person("Marks", "Peter")])).toBe("Moseley, B., and Marks, P.")
    expect(formatAuthors([person("A", "X"), person("B", "Y"), person("C", "Z")])).toBe("A, X., B, Y., and C, Z.")
  })

  it("prints an organization as author by its name alone", () => {
    expect(formatAuthors([person("PostgreSQL Global Development Group", "")])).toBe("PostgreSQL Global Development Group")
  })
})

describe("formatReference", () => {
  const base = { authors: [person("Brooks", "Frederick P.")], year: 1987 }

  it("formats a journal article with volume, issue, pages, and DOI", () => {
    const source: Source = { ...base, key: "b", kind: "article", title: "No Silver Bullet", container: "Computer", volume: "20", issue: "4", pages: "10–19", doi: "10.1/x" }
    expect(formatReference(source)).toBe("Brooks, F. P. (1987). No Silver Bullet. Computer, 20(4), 10–19. https://doi.org/10.1/x")
  })

  it("formats a book with its publisher", () => {
    const source: Source = { ...base, key: "b", kind: "book", title: "The Mythical Man-Month", publisher: "Addison-Wesley" }
    expect(formatReference(source)).toBe("Brooks, F. P. (1987). The Mythical Man-Month. Addison-Wesley.")
  })

  it("formats a web page with its access date and keeps a title's own question mark", () => {
    const source: Source = { ...base, key: "w", kind: "web", title: "Why?", container: "Blog", url: "https://x.dev/a", accessed: "2026-11-15" }
    expect(formatReference(source)).toBe("Brooks, F. P. (1987). Why? Blog, accessed 2026-11-15. https://x.dev/a")
  })

  it("formats a chapter inside its book", () => {
    const source: Source = { ...base, key: "c", kind: "chapter", title: "Ch", container: "Book", pages: "1–9", publisher: "Pub" }
    expect(formatReference(source)).toBe("Brooks, F. P. (1987). Ch. In Book, pp. 1–9, Pub.")
  })
})

describe("bibtexFor", () => {
  it("keys the entry by year and the first significant title word", () => {
    const bibtex = bibtexFor({ title: "Example Article", date: "2026-03-02", slug: "example-article" }, "https://writing.stratman.dev/blog/example-article")
    expect(bibtex.split("\n")[0]).toBe("@online{stratman2026example,")
    expect(bibtex).toContain("  url     = {https://writing.stratman.dev/blog/example-article},")
  })
})
