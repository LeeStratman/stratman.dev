import { useDiscoveries } from "@/components/discovery-context"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog"
import { DISCOVERIES } from "@/lib/discoveries"
import type { Discovery } from "@/lib/discoveries"

const triggerClass = "text-sm text-muted-foreground transition-colors hover:text-primary"

/** The ✦ is decoration; screen readers skip it. */
function Sparkle() {
  return <span aria-hidden="true">✦ </span>
}

function StarLogEntry({ discovery, isFound }: { discovery: Discovery; isFound: boolean }) {
  return (
    <li className="rounded-md border border-border p-3">
      <p className="font-medium">
        {isFound ? (
          <>
            <Sparkle />
            {discovery.name}
          </>
        ) : (
          <>
            <span aria-hidden="true">???</span>
            <span className="sr-only">Undiscovered</span>
          </>
        )}
      </p>
      <p className="mt-1 text-sm text-muted-foreground">{isFound ? discovery.fact : discovery.hint}</p>
    </li>
  )
}

/**
 * The footer's Star Log: hidden until the visitor's first discovery, then a
 * button opening a log of all six — found ones with their fact, the rest as
 * "???" with a hint.
 */
export function StarLog() {
  const { progress } = useDiscoveries()
  const foundCount = progress.found.size
  if (foundCount === 0) return null
  const isComplete = foundCount === DISCOVERIES.length

  return (
    <Dialog>
      <DialogTrigger className={triggerClass}>
        <Sparkle />
        Star Log
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>
            Star Log — {foundCount} of {DISCOVERIES.length} found
          </DialogTitle>
          <DialogDescription>Secrets hidden in the sky, and hints for the ones still waiting.</DialogDescription>
        </DialogHeader>
        <ul className="grid max-h-[60vh] gap-2 overflow-y-auto">
          {DISCOVERIES.map((discovery) => (
            <StarLogEntry key={discovery.id} discovery={discovery} isFound={progress.found.has(discovery.id)} />
          ))}
        </ul>
        {isComplete && (
          <p className="text-sm font-medium text-primary">
            All six found — you've seen everything this sky hides.
          </p>
        )}
      </DialogContent>
    </Dialog>
  )
}
