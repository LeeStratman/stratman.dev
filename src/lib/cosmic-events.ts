/**
 * Rare events in the night sky — meteors, pulsars, comets, supernovae — on a
 * viewing clock that only moves when the renderer advances it. The renderer
 * advances it only while the night sky is animating, so a hidden tab, light
 * mode, or reduced motion pauses events without any special handling.
 */
import type { Random } from '@/lib/random'

export type CosmicEventKind = 'meteor' | 'pulsar' | 'comet' | 'supernova'

/** A point as fractions of the viewport (0–1), so paths survive any size. */
export interface UnitPoint {
  readonly x: number
  readonly y: number
}

interface EventTiming {
  /** Viewing-clock ms. */
  readonly startsAtMs: number
  readonly durationMs: number
}

export interface MeteorEvent extends EventTiming {
  readonly kind: 'meteor'
  readonly from: UnitPoint
  readonly to: UnitPoint
}

export interface CometEvent extends EventTiming {
  readonly kind: 'comet'
  readonly from: UnitPoint
  readonly to: UnitPoint
}

export interface PulsarEvent extends EventTiming {
  readonly kind: 'pulsar'
  readonly starIndex: number
  readonly periodMs: number
}

export interface SupernovaEvent extends EventTiming {
  readonly kind: 'supernova'
  readonly starIndex: number
}

export type CosmicEvent = MeteorEvent | CometEvent | PulsarEvent | SupernovaEvent

export interface ActiveEvent {
  readonly event: CosmicEvent
  /** 0 at start → 1 at end. */
  readonly progress: number
}

export interface CosmicEventTimeline {
  /** Advances the viewing clock by elapsed ms, capped at MAX_FRAME_ADVANCE_MS (negatives ignored). */
  advance: (elapsedMs: number) => void
  /** The event in progress, if any. Never more than one. */
  current: () => ActiveEvent | null
  /** Cancels any event and schedules the next from the current viewing time. */
  reset: (starCount: number) => void
  /**
   * After `ms` of viewing without a supernova, one starts as soon as no other
   * event is showing. `null` (the default) leaves every event to chance.
   */
  setSupernovaOverdueMs: (ms: number | null) => void
}

export const EVENT_RATES_PER_MINUTE: Readonly<Record<CosmicEventKind, number>> = {
  meteor: 1,
  pulsar: 0.1,
  comet: 0.1,
  supernova: 0.05,
}

export const EVENT_DURATION_MS: Readonly<Record<CosmicEventKind, readonly [min: number, max: number]>> = {
  meteor: [400, 900],
  pulsar: [15_000, 25_000],
  comet: [10_000, 20_000],
  supernova: [5_000, 10_000],
}

/** Longest step the clock takes per frame, so returning to a tab can't fast-forward. */
export const MAX_FRAME_ADVANCE_MS = 100

/** Share of meteors that are earthgrazers: skimming the upper atmosphere, slow and long enough to catch. */
export const EARTHGRAZER_SHARE = 1 / 3
export const EARTHGRAZER_DURATION_MS: readonly [min: number, max: number] = [2_500, 4_000]

const MS_PER_MINUTE = 60_000
const PULSAR_PERIOD_MS: readonly [number, number] = [600, 1_400]
const KINDS = Object.keys(EVENT_RATES_PER_MINUTE) as CosmicEventKind[]
const TOTAL_RATE_PER_MS = KINDS.reduce((sum, kind) => sum + EVENT_RATES_PER_MINUTE[kind], 0) / MS_PER_MINUTE

function between(random: Random, [min, max]: readonly [number, number]): number {
  return min + random() * (max - min)
}

/** Waiting time between events in a Poisson process: exponential with the total rate. */
function exponentialGap(random: Random): number {
  return -Math.log(1 - random()) / TOTAL_RATE_PER_MS
}

function pickKind(random: Random): CosmicEventKind {
  let roll = random() * TOTAL_RATE_PER_MS * MS_PER_MINUTE
  for (const kind of KINDS) {
    roll -= EVENT_RATES_PER_MINUTE[kind]
    if (roll < 0) return kind
  }
  return 'meteor'
}

interface MeteorShape {
  /** Fractions of the viewport. */
  readonly length: readonly [number, number]
  /** Radians below horizontal. */
  readonly angle: readonly [number, number]
}

const QUICK_METEOR: MeteorShape = { length: [0.12, 0.25], angle: [Math.PI / 9, Math.PI / 3] }
// At most 0.4 long toward the middle, so it ends between 0.1 and 0.9 across.
const EARTHGRAZER: MeteorShape = { length: [0.3, 0.4], angle: [Math.PI / 18, Math.PI / 9] }

/** A streak in the upper sky, angled down and toward the middle so it stays on screen. */
function meteorPath(random: Random, shape: MeteorShape): { from: UnitPoint; to: UnitPoint } {
  const from = { x: between(random, [0.1, 0.9]), y: between(random, [0.05, 0.5]) }
  const length = between(random, shape.length)
  const angle = between(random, shape.angle)
  const towardCenter = from.x > 0.5 ? -1 : 1
  return { from, to: { x: from.x + towardCenter * Math.cos(angle) * length, y: from.y + Math.sin(angle) * length } }
}

/** Most meteors flash past in under a second; an earthgrazer crawls a long, shallow path. */
function createMeteor(random: Random, startsAtMs: number): MeteorEvent {
  const isEarthgrazer = random() < EARTHGRAZER_SHARE
  const durationMs = between(random, isEarthgrazer ? EARTHGRAZER_DURATION_MS : EVENT_DURATION_MS.meteor)
  return { kind: 'meteor', startsAtMs, durationMs, ...meteorPath(random, isEarthgrazer ? EARTHGRAZER : QUICK_METEOR) }
}

/** A long, shallow crossing from one side of the sky to the other. */
function cometPath(random: Random): { from: UnitPoint; to: UnitPoint } {
  const startsLeft = random() < 0.5
  const fromY = between(random, [0.1, 0.6])
  const drift = between(random, [-0.15, 0.15])
  return {
    from: { x: startsLeft ? between(random, [0.05, 0.25]) : between(random, [0.75, 0.95]), y: fromY },
    to: {
      x: startsLeft ? between(random, [0.75, 0.95]) : between(random, [0.05, 0.25]),
      y: Math.min(0.9, Math.max(0.05, fromY + drift)),
    },
  }
}

function createEvent(random: Random, startsAtMs: number, starCount: number, picked: CosmicEventKind): CosmicEvent {
  // A star-based event needs a star; an empty scene gets a meteor instead.
  const kind = starCount === 0 && (picked === 'pulsar' || picked === 'supernova') ? 'meteor' : picked
  if (kind === 'meteor') return createMeteor(random, startsAtMs)
  const timing = { startsAtMs, durationMs: between(random, EVENT_DURATION_MS[kind]) }
  const starIndex = Math.floor(random() * starCount)
  switch (kind) {
    case 'comet':
      return { kind, ...timing, ...cometPath(random) }
    case 'pulsar':
      return { kind, ...timing, starIndex, periodMs: between(random, PULSAR_PERIOD_MS) }
    case 'supernova':
      return { kind, ...timing, starIndex }
  }
}

function endsAt(event: CosmicEvent): number {
  return event.startsAtMs + event.durationMs
}

export function createCosmicEventTimeline(random: Random, starCount: number): CosmicEventTimeline {
  let clockMs = 0
  let stars = starCount
  let currentEvent: CosmicEvent | null = null
  let nextStartsAtMs = exponentialGap(random)
  let supernovaOverdueMs: number | null = null
  let lastSupernovaAtMs = 0

  function isSupernovaOverdue() {
    return supernovaOverdueMs !== null && stars > 0 && clockMs - lastSupernovaAtMs >= supernovaOverdueMs
  }

  function finishIfOver() {
    if (currentEvent && clockMs >= endsAt(currentEvent)) {
      nextStartsAtMs = endsAt(currentEvent) + exponentialGap(random)
      currentEvent = null
    }
  }

  function startIfDue() {
    if (currentEvent) return
    // An overdue supernova doesn't wait for the next scheduled slot.
    const isOverdue = isSupernovaOverdue()
    if (!isOverdue && clockMs < nextStartsAtMs) return
    currentEvent = createEvent(random, clockMs, stars, isOverdue ? 'supernova' : pickKind(random))
    if (currentEvent.kind === 'supernova') lastSupernovaAtMs = clockMs
  }

  return {
    advance(elapsedMs) {
      if (!(elapsedMs > 0)) return
      clockMs += Math.min(elapsedMs, MAX_FRAME_ADVANCE_MS)
      finishIfOver()
      startIfDue()
    },
    current() {
      if (!currentEvent) return null
      const progress = Math.min(1, (clockMs - currentEvent.startsAtMs) / currentEvent.durationMs)
      return { event: currentEvent, progress }
    },
    reset(nextStarCount) {
      stars = nextStarCount
      currentEvent = null
      nextStartsAtMs = clockMs + exponentialGap(random)
    },
    setSupernovaOverdueMs(ms) {
      supernovaOverdueMs = ms
    },
  }
}
