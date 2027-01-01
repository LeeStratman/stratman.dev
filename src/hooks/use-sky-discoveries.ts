import { useCallback, useMemo, useRef, useState } from "react"
import { distanceToMeteor } from "@/components/cosmic-event-drawing"
import { useDiscoveries } from "@/components/discovery-context"
import { CONSTELLATION_STARS, NO_CONSTELLATION_PROGRESS, clickConstellation } from "@/lib/constellation"
import { MAX_MASSES } from "@/lib/gravity-field"
import type { ConstellationDrawing } from "@/components/night-sky-renderer"
import type { CosmicEvent, MeteorEvent } from "@/lib/cosmic-events"
import type { ConstellationProgress } from "@/lib/constellation"
import type { Point } from "@/lib/gravity-field"

/** How close (px) a click must land to a meteor's path to catch it. */
export const WISH_RADIUS_PX = 48
/** A meteor stays catchable this long after its streak ends — clicks lag what the eye saw. */
export const WISH_GRACE_MS = 400
/** While Stellar Death is unfound, a supernova is due after this much night-sky viewing. */
export const SUPERNOVA_OVERDUE_MS = 5 * 60_000
const HOME_PATH = "/"

export interface SkyDiscoveries {
  /** The hidden constellation to draw, or null when it isn't shown. */
  readonly constellation: ConstellationDrawing | null
  /** For Gravity Input: checks meteor wishes and constellation clicks; true claims the click. */
  readonly claimClick: (point: Point) => boolean
  /** For Gravity Input: a mass dropped; `visibleCount` masses are now on screen. */
  readonly onDrop: (visibleCount: number) => void
  /** For the night renderer: the visible cosmic event changed. */
  readonly onActiveEventChange: (event: CosmicEvent | null) => void
  /** For the night renderer: when a supernova is overdue, or null once Stellar Death is found. */
  readonly supernovaOverdueMs: number | null
}

interface ShownMeteor {
  readonly event: MeteorEvent
  readonly shownAtMs: number
}

function currentViewport() {
  return { width: window.innerWidth, height: window.innerHeight }
}

function isCatchingMeteor(shown: ShownMeteor | null, point: Point): boolean {
  if (!shown) return false
  const elapsedMs = performance.now() - shown.shownAtMs
  if (elapsedMs < 0 || elapsedMs > shown.event.durationMs + WISH_GRACE_MS) return false
  return distanceToMeteor(point, shown.event, elapsedMs / shown.event.durationMs, currentViewport()) <= WISH_RADIUS_PX
}

/**
 * Turns what happens in the sky into discoveries: masses dropped, events
 * seen, a meteor caught, the constellation traced.
 */
export function useSkyDiscoveries({ pathname }: { readonly pathname: string }): SkyDiscoveries {
  const { progress, discover } = useDiscoveries()
  const isConstellationShown = pathname === HOME_PATH
  const [constellationProgress, setConstellationProgress] = useState<ConstellationProgress>(NO_CONSTELLATION_PROGRESS)
  const [wasConstellationShown, setWasConstellationShown] = useState(isConstellationShown)
  const shownMeteorRef = useRef<ShownMeteor | null>(null)

  // Leaving the home page starts the constellation over next time.
  if (wasConstellationShown !== isConstellationShown) {
    setWasConstellationShown(isConstellationShown)
    if (!isConstellationShown) setConstellationProgress(NO_CONSTELLATION_PROGRESS)
  }

  const onActiveEventChange = useCallback(
    (event: CosmicEvent | null) => {
      if (event?.kind === "supernova") discover("stellar-death")
      // A meteor that just ended stays catchable through its grace window, so only a new event replaces it.
      if (event) shownMeteorRef.current = event.kind === "meteor" ? { event, shownAtMs: performance.now() } : null
    },
    [discover],
  )

  const onDrop = useCallback(
    (visibleCount: number) => {
      discover("first-contact")
      if (visibleCount >= MAX_MASSES) discover("triple-system")
    },
    [discover],
  )

  const claimClick = useCallback(
    (point: Point) => {
      if (isCatchingMeteor(shownMeteorRef.current, point)) discover("wish-granted")
      if (!isConstellationShown) return false
      const result = clickConstellation(constellationProgress, point, currentViewport())
      setConstellationProgress(result.progress)
      if (result.isComplete) discover("lost-constellation")
      return result.isClaimed
    },
    [discover, isConstellationShown, constellationProgress],
  )

  const constellation = useMemo(
    () => (isConstellationShown ? { stars: CONSTELLATION_STARS, connected: constellationProgress.connected } : null),
    [isConstellationShown, constellationProgress.connected],
  )

  const supernovaOverdueMs = progress.found.has("stellar-death") ? null : SUPERNOVA_OVERDUE_MS

  return { constellation, claimClick, onDrop, onActiveEventChange, supernovaOverdueMs }
}
