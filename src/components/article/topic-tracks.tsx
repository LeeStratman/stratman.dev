import { Link } from "@tanstack/react-router"
import { Route as RouteIcon } from "lucide-react"
import type { TrackPath } from "@/lib/articles"

/**
 * A topic's tracks, each its own section with its articles in reading order.
 * Each section's id is the track slug, so "#complexity" lands on it. Tracks
 * with no articles yet are skipped; with none at all this renders nothing.
 */
export function TopicTracks({ tracks }: { tracks: readonly TrackPath[] }) {
  const shown = tracks.filter((track) => track.entries.length > 0)
  if (shown.length === 0) return null
  return (
    <div className="relative z-10 mx-auto max-w-3xl space-y-16 px-6 py-20">
      {shown.map((track) => (
        <section key={track.track} id={track.track} aria-labelledby={`${track.track}-title`} className="scroll-mt-28">
          <h2 id={`${track.track}-title`} className="mb-2 flex items-center gap-2 text-2xl font-semibold">
            <RouteIcon aria-hidden className="h-5 w-5 text-primary" />
            {track.title}
          </h2>
          <p className="mb-2 leading-relaxed text-muted-foreground">{track.description}</p>
          <p className="mb-6 font-mono text-xs uppercase tracking-wider text-muted-foreground">
            {track.entries.length} {track.entries.length === 1 ? "article" : "articles"}
          </p>
          <ol className="space-y-4">
            {track.entries.map((entry) => (
              <li key={entry.slug}>
                <Link
                  to="/articles/$slug"
                  params={{ slug: entry.slug }}
                  className="group grid grid-cols-[2.5rem_1fr] gap-x-2 rounded-lg border border-border/60 p-4 transition-colors hover:border-primary/50"
                >
                  <span className="text-sm font-medium text-muted-foreground">
                    <span className="sr-only">Part </span>
                    {String(entry.part).padStart(2, "0")}
                  </span>
                  <span>
                    <span className="block font-medium group-hover:text-primary">{entry.title}</span>
                    <span className="mt-1 block text-sm leading-relaxed text-muted-foreground">{entry.abstract}</span>
                  </span>
                </Link>
              </li>
            ))}
          </ol>
        </section>
      ))}
    </div>
  )
}
