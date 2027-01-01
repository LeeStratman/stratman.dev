import { useCallback, useEffect, useRef, useState } from "react"
import { useRouterState } from "@tanstack/react-router"
import { useBlackHole } from "@/components/black-hole-context"
import { useDiscoveries } from "@/components/discovery-context"
import { useFocusMode } from "@/components/focus-mode-context"
import { createNightSkyRenderer } from "@/components/night-sky-renderer"
import { useTopicColors } from "@/components/topic-color-context"
import { useBigBang } from "@/hooks/use-big-bang"
import { usePrefersReducedMotion } from "@/hooks/use-prefers-reduced-motion"
import { useGravityInput } from "@/hooks/use-gravity-input"
import { useSkyCanvas } from "@/hooks/use-sky-canvas"
import { useSkyDiscoveries } from "@/hooks/use-sky-discoveries"
import { createGravityField } from "@/lib/gravity-field"
import type { ConstellationDrawing } from "@/components/night-sky-renderer"
import type { CosmicEvent } from "@/lib/cosmic-events"
import type { GravityProbe } from "@/lib/gravity-field"

const CANVAS_CLASS = "absolute inset-0 h-full w-full"
/** Wait before replacing a canvas the browser can't draw on; doubles each time, up to the maximum. */
export const CANVAS_RETRY_MS = 1_000
const CANVAS_RETRY_MAX_MS = 30_000

function randomSeed(): number {
  return Math.floor(Math.random() * 2 ** 32)
}

/**
 * Counts canvas replacements. `replace` schedules the next one, waiting longer
 * each time so a browser that is short of graphics memory isn't hammered.
 */
function useCanvasReplacement() {
  const [replacements, setReplacements] = useState(0)
  const timeoutRef = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
  useEffect(() => () => clearTimeout(timeoutRef.current), [])
  const replace = useCallback(() => {
    clearTimeout(timeoutRef.current)
    const delayMs = Math.min(CANVAS_RETRY_MAX_MS, CANVAS_RETRY_MS * 2 ** replacements)
    timeoutRef.current = setTimeout(() => setReplacements((count) => count + 1), delayMs)
  }, [replacements])
  return { replacements, replace }
}

interface NightSkyCanvasProps {
  readonly seed: number
  readonly gravity: GravityProbe
  readonly isReducedMotion: boolean
  readonly constellation: ConstellationDrawing | null
  readonly onActiveEventChange: (event: CosmicEvent | null) => void
  readonly supernovaOverdueMs: number | null
  readonly isReplacement: boolean
  readonly onContextUnavailable: () => void
}

function NightSkyCanvas({
  seed,
  gravity,
  isReducedMotion,
  constellation,
  onActiveEventChange,
  supernovaOverdueMs,
  isReplacement,
  onContextUnavailable,
}: NightSkyCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const { nebulaTint } = useTopicColors()
  const sky = useSkyCanvas(
    canvasRef,
    (canvas, ctx) => createNightSkyRenderer(canvas, ctx, { seed, tint: nebulaTint, gravity, onActiveEventChange }),
    { feature: "night-sky", isReducedMotion, isReplacement, onContextUnavailable },
  )

  useEffect(() => {
    sky.update((renderer) => renderer.setTint(nebulaTint))
  }, [sky, nebulaTint])

  useEffect(() => {
    sky.update((renderer) => renderer.setConstellation(constellation))
  }, [sky, constellation])

  useEffect(() => {
    sky.update((renderer) => renderer.setSupernovaOverdueMs(supernovaOverdueMs))
  }, [sky, supernovaOverdueMs])

  return <canvas ref={canvasRef} className={CANVAS_CLASS} />
}

/**
 * Site-wide night sky behind every page. Never intercepts pointer input;
 * colors come from the CSS sky tokens. It holds still (a still frame, no
 * gravity, no Big Bang) under reduced motion or while focus mode is in effect.
 */
export function SkyBackdrop() {
  const isReducedMotion = usePrefersReducedMotion()
  const { isInEffect: isFocused } = useFocusMode()
  const isStill = isReducedMotion || isFocused
  const pathname = useRouterState({ select: (state) => state.location.pathname })
  const { discover } = useDiscoveries()
  // A Big Bang replaces the seed, remounting the canvas as a new universe.
  const [seed, setSeed] = useState(randomSeed)
  const { replacements, replace } = useCanvasReplacement()
  // One field per page load, so masses survive navigation.
  const [gravity] = useState(() => createGravityField({ width: window.innerWidth, height: window.innerHeight }))
  const { subscribe: subscribeToBlackHole } = useBlackHole()
  useEffect(
    () => subscribeToBlackHole((blackHole) => gravity.setBlackHole(blackHole, performance.now())),
    [subscribeToBlackHole, gravity],
  )
  const discoveries = useSkyDiscoveries({ pathname })
  useGravityInput(gravity, {
    isGravityEnabled: !isStill,
    claimClick: discoveries.claimClick,
    onDrop: discoveries.onDrop,
  })
  const universeRef = useRef<HTMLDivElement>(null)
  useBigBang(universeRef, {
    isReducedMotion: isStill,
    onBigBang: () => discover("big-bang"),
    onNewUniverse: () => setSeed(randomSeed()),
  })

  return (
    <div ref={universeRef} className="pointer-events-none fixed inset-0 z-0" aria-hidden="true">
      <div className="absolute inset-0" style={{ background: "var(--sky-night-base)" }} data-sky-layer="night">
        <NightSkyCanvas
          key={`${seed}:${replacements}`}
          seed={seed}
          gravity={gravity}
          isReducedMotion={isStill}
          constellation={discoveries.constellation}
          onActiveEventChange={discoveries.onActiveEventChange}
          supernovaOverdueMs={discoveries.supernovaOverdueMs}
          isReplacement={replacements > 0}
          onContextUnavailable={replace}
        />
      </div>
    </div>
  )
}
