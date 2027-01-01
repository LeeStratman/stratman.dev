import { referenceParts, withPeriod } from "@/lib/reference-format"
import type { Source } from "@/lib/bibliography"

/** One reference in the site's style, with the work's name in italics. */
export function ReferenceText({ source }: { source: Source }) {
  const parts = referenceParts(source)
  const title = withPeriod(parts.title)
  return (
    <>
      {parts.authors} ({parts.year}). {parts.titleItalic ? <em>{title}</em> : title}
      {parts.container && (
        <>
          {" "}
          {source.kind === "chapter" && "In "}
          <em>{parts.container}</em>
          {parts.details ? `, ${parts.details}` : ""}.
        </>
      )}
      {!parts.container && parts.details && ` ${parts.details}.`}
      {parts.link && (
        <>
          {" "}
          <a href={parts.link} target="_blank" rel="noreferrer" className="break-all text-primary hover:underline">
            {parts.link.replace(/^https?:\/\//, "")}
          </a>
        </>
      )}
    </>
  )
}
