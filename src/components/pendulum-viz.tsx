import { useEffect, useRef, useState } from "react"
import { Pause, Play, Shuffle } from "lucide-react"
import { CodeBlock } from "@/components/code-block"
import { usePrefersReducedMotion } from "@/hooks/use-prefers-reduced-motion"
import { TWIN_SOURCE, bobPositions, degreesApart, pendulum, stepPendulum, twinOf } from "@/lib/double-pendulum"
import type { PendulumState } from "@/lib/double-pendulum"

const SUBSTEP_S = 1 / 600
const MAX_FRAME_S = 1 / 30
const TRAIL_LENGTH = 220
const STATS_INTERVAL_MS = 100
/** Pointer samples older than this don't count toward the fling speed. */
const FLING_WINDOW_MS = 80
const MAX_FLING_RAD_S = 18

type Point = { x: number; y: number }
type Sample = { time: number; theta1: number; theta2: number }

interface Stats {
  apart: number
  seconds: number
}

function randomSwing(): PendulumState {
  const side = Math.random() < 0.5 ? -1 : 1
  return pendulum(side * (110 + Math.random() * 60), side * (90 + Math.random() * 90))
}

function apartDegrees(a: PendulumState, b: PendulumState) {
  return Math.max(degreesApart(a.theta1, b.theta1), degreesApart(a.theta2, b.theta2))
}

function formatDegrees(degrees: number) {
  if (degrees < 0.1) return degrees.toFixed(3)
  if (degrees < 10) return degrees.toFixed(1)
  return degrees.toFixed(0)
}

/** The shortest signed turn from `from` to `to`, in radians. */
function turn(from: number, to: number) {
  const d = to - from
  return Math.atan2(Math.sin(d), Math.cos(d))
}

/** Two double pendulums, one started a hair further out; grab one and fling it. */
export function PendulumViz() {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const [initial] = useState(randomSwing)
  const aRef = useRef<PendulumState>(initial)
  const bRef = useRef<PendulumState>(twinOf(initial))
  const trailsRef = useRef<{ a: Point[]; b: Point[] }>({ a: [], b: [] })
  const dragRef = useRef<{ arm: 1 | 2; samples: Sample[] } | null>(null)
  const elapsedRef = useRef(0)
  const prefersReducedMotion = usePrefersReducedMotion()
  const [isRunning, setIsRunning] = useState(!prefersReducedMotion)
  const isRunningRef = useRef(isRunning)
  const [isVisible, setIsVisible] = useState(true)
  const [stats, setStats] = useState<Stats>({ apart: apartDegrees(initial, twinOf(initial)), seconds: 0 })

  useEffect(() => {
    isRunningRef.current = isRunning
  }, [isRunning])

  const restart = (state: PendulumState) => {
    aRef.current = state
    bRef.current = twinOf(state)
    trailsRef.current = { a: [], b: [] }
    elapsedRef.current = 0
  }

  // Only spend frames while the toy is on screen.
  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const observer = new IntersectionObserver(([entry]) => setIsVisible(entry.isIntersecting))
    observer.observe(canvas)
    return () => observer.disconnect()
  }, [])

  useEffect(() => {
    if (!isVisible) return
    let frame = 0
    let last = performance.now()
    let lastStats = 0

    const tick = (now: number) => {
      const canvas = canvasRef.current
      const ctx = canvas?.getContext("2d")
      if (!canvas || !ctx) return

      const frameSeconds = Math.min((now - last) / 1000, MAX_FRAME_S)
      last = now
      if (isRunningRef.current && !dragRef.current) {
        for (let t = 0; t < frameSeconds; t += SUBSTEP_S) {
          aRef.current = stepPendulum(aRef.current, SUBSTEP_S)
          bRef.current = stepPendulum(bRef.current, SUBSTEP_S)
        }
        elapsedRef.current += frameSeconds
      }

      draw(canvas, ctx, aRef.current, bRef.current, trailsRef.current)

      if (now - lastStats > STATS_INTERVAL_MS) {
        lastStats = now
        setStats({ apart: apartDegrees(aRef.current, bRef.current), seconds: elapsedRef.current })
      }
      frame = requestAnimationFrame(tick)
    }

    frame = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(frame)
  }, [isVisible])

  const pointerFromPivot = (event: React.PointerEvent<HTMLCanvasElement>) => {
    const rect = event.currentTarget.getBoundingClientRect()
    return { x: event.clientX - rect.left - rect.width / 2, y: event.clientY - rect.top - rect.height / 2, size: rect.width }
  }

  const onPointerDown = (event: React.PointerEvent<HTMLCanvasElement>) => {
    const { x, y, size } = pointerFromPivot(event)
    const bobs = bobPositions(aRef.current, armPixels(size))
    const toFirst = Math.hypot(x - bobs.x1, y - bobs.y1)
    const toSecond = Math.hypot(x - bobs.x2, y - bobs.y2)
    event.currentTarget.setPointerCapture(event.pointerId)
    dragRef.current = { arm: toFirst < toSecond ? 1 : 2, samples: [] }
    onPointerMove(event)
  }

  const onPointerMove = (event: React.PointerEvent<HTMLCanvasElement>) => {
    const drag = dragRef.current
    if (!drag) return
    const { x, y, size } = pointerFromPivot(event)
    const held = { ...aRef.current, omega1: 0, omega2: 0 }
    if (drag.arm === 1) {
      held.theta1 = Math.atan2(x, y)
    } else {
      const { x1, y1 } = bobPositions(held, armPixels(size))
      held.theta2 = Math.atan2(x - x1, y - y1)
    }
    restart(held)
    const now = performance.now()
    drag.samples = [...drag.samples, { time: now, theta1: held.theta1, theta2: held.theta2 }].filter(
      (sample) => now - sample.time <= FLING_WINDOW_MS,
    )
  }

  const onPointerUp = () => {
    const drag = dragRef.current
    if (!drag) return
    dragRef.current = null
    const first = drag.samples.at(0)
    const latest = drag.samples.at(-1)
    const seconds = first && latest ? (latest.time - first.time) / 1000 : 0
    // Release speed: how fast each arm was turning over the last few samples.
    const fling = (pick: (sample: Sample) => number) =>
      first && latest && seconds > 0
        ? Math.max(-MAX_FLING_RAD_S, Math.min(MAX_FLING_RAD_S, turn(pick(first), pick(latest)) / seconds))
        : 0
    restart({
      ...aRef.current,
      omega1: fling((sample) => sample.theta1),
      omega2: fling((sample) => sample.theta2),
    })
    setIsRunning(true)
  }

  return (
    <div className="space-y-3">
      <div className="[&>div]:my-0">
        <CodeBlock code={TWIN_SOURCE} language="javascript" filename="chaos.js" showLineNumbers={false} />
      </div>

      <div className="overflow-hidden rounded-lg border border-border/40 bg-card/40 backdrop-blur-sm">
        <canvas
          ref={canvasRef}
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerUp}
          onPointerCancel={onPointerUp}
          aria-label="Two double pendulums started 0.001 degrees apart. Drag a bob to swing them, then let go."
          className="block aspect-square w-full cursor-grab touch-none active:cursor-grabbing"
        />
        <div className="flex items-center justify-between gap-3 border-t border-border/40 px-3 py-2 font-mono text-xs text-muted-foreground">
          <span>
            <span className="text-primary">●</span> <span className="text-nebula">●</span>{" "}
            {formatDegrees(stats.apart)}° apart · {stats.seconds.toFixed(1)}s
          </span>
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => setIsRunning((running) => !running)}
              aria-label={isRunning ? "Pause" : "Play"}
              className="rounded p-1.5 transition-colors hover:bg-secondary hover:text-foreground">
              {isRunning ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
            </button>
            <button
              type="button"
              onClick={() => {
                restart(randomSwing())
                setIsRunning(true)
              }}
              aria-label="New swing"
              className="rounded p-1.5 transition-colors hover:bg-secondary hover:text-foreground">
              <Shuffle className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </div>
      <p className="text-center font-mono text-[11px] text-muted-foreground">
        grab a bob, swing it, let go — then try a gentle drop
      </p>
    </div>
  )
}

/** Each arm is drawn at 22% of the canvas, so the pendulum never leaves it. */
function armPixels(size: number) {
  return size * 0.22
}

function draw(
  canvas: HTMLCanvasElement,
  ctx: CanvasRenderingContext2D,
  a: PendulumState,
  b: PendulumState,
  trails: { a: Point[]; b: Point[] },
) {
  const dpr = window.devicePixelRatio || 1
  const size = canvas.clientWidth
  if (canvas.width !== Math.round(size * dpr)) {
    canvas.width = Math.round(size * dpr)
    canvas.height = Math.round(size * dpr)
  }
  ctx.setTransform(dpr, 0, 0, dpr, size / 2 * dpr, size / 2 * dpr)
  ctx.clearRect(-size / 2, -size / 2, size, size)

  const theme = getComputedStyle(document.documentElement)
  const primary = theme.getPropertyValue("--primary").trim()
  const twin = theme.getPropertyValue("--nebula").trim()
  const arm = theme.getPropertyValue("--muted-foreground").trim()
  const length = armPixels(size)

  const bobsA = bobPositions(a, length)
  const bobsB = bobPositions(b, length)
  for (const [trail, bobs] of [
    [trails.a, bobsA],
    [trails.b, bobsB],
  ] as const) {
    const previous = trail.at(-1)
    if (previous && Math.hypot(previous.x - bobs.x2, previous.y - bobs.y2) < 0.5) continue
    trail.push({ x: bobs.x2, y: bobs.y2 })
    if (trail.length > TRAIL_LENGTH) trail.shift()
  }

  drawTrail(ctx, trails.b, twin)
  drawTrail(ctx, trails.a, primary)
  drawPendulum(ctx, bobsB, twin, arm, 0.55)
  drawPendulum(ctx, bobsA, primary, arm, 1)

  ctx.globalAlpha = 1
  ctx.fillStyle = arm
  ctx.beginPath()
  ctx.arc(0, 0, 3, 0, Math.PI * 2)
  ctx.fill()
}

function drawTrail(ctx: CanvasRenderingContext2D, trail: Point[], color: string) {
  ctx.strokeStyle = color
  ctx.lineWidth = 1.5
  ctx.lineCap = "round"
  for (let i = 1; i < trail.length; i++) {
    ctx.globalAlpha = (i / trail.length) * 0.7
    ctx.beginPath()
    ctx.moveTo(trail[i - 1].x, trail[i - 1].y)
    ctx.lineTo(trail[i].x, trail[i].y)
    ctx.stroke()
  }
}

function drawPendulum(
  ctx: CanvasRenderingContext2D,
  { x1, y1, x2, y2 }: ReturnType<typeof bobPositions>,
  color: string,
  armColor: string,
  alpha: number,
) {
  ctx.globalAlpha = alpha * 0.6
  ctx.strokeStyle = armColor
  ctx.lineWidth = 2
  ctx.beginPath()
  ctx.moveTo(0, 0)
  ctx.lineTo(x1, y1)
  ctx.lineTo(x2, y2)
  ctx.stroke()

  ctx.globalAlpha = alpha
  ctx.fillStyle = color
  for (const [x, y, radius] of [
    [x1, y1, 6],
    [x2, y2, 8],
  ]) {
    ctx.beginPath()
    ctx.arc(x, y, radius, 0, Math.PI * 2)
    ctx.fill()
  }
}
