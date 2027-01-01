import { useEffect, useMemo, useState } from "react"
import { articleOutline } from "@/components/article/remark-article"

/** Fewer top-level sections than this and an outline is clutter, so none is shown. */
const MIN_SECTIONS = 4

/** A heading counts as the current section once its top passes this share of the viewport. */
const CURRENT_LINE = 0.3

/**
 * The id of the section being read: the last heading whose top has passed the
 * current line. An IntersectionObserver watching a band at that line says when
 * to look again, so nothing runs on every scroll frame.
 */
function useCurrentSection(ids: readonly string[]): string | undefined {
  const [current, setCurrent] = useState<string>()

  useEffect(() => {
    const headings = ids.flatMap((id) => {
      const element = document.getElementById(id)
      return element ? [element] : []
    })
    if (headings.length === 0) return

    function update() {
      const line = window.innerHeight * CURRENT_LINE
      const passed = headings.filter((heading) => heading.getBoundingClientRect().top <= line)
      setCurrent(passed.at(-1)?.id)
    }

    const observer = new IntersectionObserver(update, {
      rootMargin: `0px 0px -${(1 - CURRENT_LINE) * 100}% 0px`,
    })
    for (const heading of headings) observer.observe(heading)
    // A long jump (an outline link, Home/End) can land before the observer reports;
    // these fire once per jump, not per frame.
    window.addEventListener("hashchange", update)
    window.addEventListener("scrollend", update)
    update()
    return () => {
      observer.disconnect()
      window.removeEventListener("hashchange", update)
      window.removeEventListener("scrollend", update)
    }
  }, [ids])

  return current
}

/**
 * "On this page": the article's numbered sections, sticky beside the text on wide
 * screens, with the section being read marked. Hidden below xl, where there's no margin for it.
 */
export function ArticleOutline({ markdown }: { markdown: string }) {
  const entries = useMemo(() => articleOutline(markdown), [markdown])
  const ids = useMemo(() => entries.map((entry) => entry.id), [entries])
  const current = useCurrentSection(ids)

  if (entries.filter((entry) => entry.depth === 2).length < MIN_SECTIONS) return null

  return (
    <aside className="absolute right-full top-0 mr-12 hidden h-full w-56 xl:block">
      <nav aria-label="On this page" className="sticky top-28 max-h-[calc(100vh-9rem)] overflow-y-auto pb-4">
        <p className="mb-3 text-xs font-medium uppercase tracking-wider text-muted-foreground">On this page</p>
        <ol className="border-l border-border">
          {entries.map((entry) => {
            const isCurrent = entry.id === current
            return (
              <li key={entry.id}>
                <a
                  href={`#${entry.id}`}
                  aria-current={isCurrent ? "location" : undefined}
                  className={`-ml-px flex gap-2 border-l-2 py-1.5 pr-2 text-sm leading-snug motion-safe:transition-colors ${
                    entry.depth === 3 ? "pl-7" : "pl-3"
                  } ${
                    isCurrent
                      ? "border-primary font-medium text-foreground"
                      : "border-transparent text-muted-foreground hover:border-border hover:text-foreground"
                  }`}
                >
                  {entry.section && (
                    <span className={`shrink-0 font-mono text-xs leading-5 ${isCurrent ? "text-primary" : ""}`}>
                      §{entry.section}
                    </span>
                  )}
                  <span>{entry.title}</span>
                </a>
              </li>
            )
          })}
        </ol>
      </nav>
    </aside>
  )
}
