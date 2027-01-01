import { describe, expect, it } from 'vitest'
import {
  EARTHGRAZER_DURATION_MS,
  EARTHGRAZER_SHARE,
  EVENT_DURATION_MS,
  MAX_FRAME_ADVANCE_MS,
  createCosmicEventTimeline,
} from '@/lib/cosmic-events'
import { createRandom } from '@/lib/random'
import type { CosmicEvent, CosmicEventKind, CosmicEventTimeline, UnitPoint } from '@/lib/cosmic-events'

const FRAME_MS = 16
const STARS = 400
const SEEDS = [1, 2, 3, 4, 5]
const HALF_HOUR_MS = 30 * 60_000
const TWO_HOURS_MS = 2 * 60 * 60_000

/** Watches a timeline frame by frame and returns every distinct event it showed. */
function watch(timeline: CosmicEventTimeline, durationMs: number): CosmicEvent[] {
  const seen: CosmicEvent[] = []
  for (let elapsed = 0; elapsed < durationMs; elapsed += FRAME_MS) {
    timeline.advance(FRAME_MS)
    const active = timeline.current()
    if (active && seen.at(-1) !== active.event) seen.push(active.event)
  }
  return seen
}

interface Path {
  readonly from: UnitPoint
  readonly to: UnitPoint
}

function timelineFor(seed: number) {
  return createCosmicEventTimeline(createRandom(seed), STARS)
}

function countOf(events: readonly CosmicEvent[], kind: CosmicEventKind): number {
  return events.filter((event) => event.kind === kind).length
}

describe('event rates', () => {
  it.each(SEEDS)('shows 15–45 meteors in 30 minutes of viewing (seed %i)', (seed) => {
    const meteors = countOf(watch(timelineFor(seed), HALF_HOUR_MS), 'meteor')

    expect(meteors).toBeGreaterThanOrEqual(15)
    expect(meteors).toBeLessThanOrEqual(45)
  })

  it.each(SEEDS)('shows every rare event at least once in 2 hours of viewing (seed %i)', (seed) => {
    const events = watch(timelineFor(seed), TWO_HOURS_MS)

    expect(countOf(events, 'pulsar')).toBeGreaterThanOrEqual(1)
    expect(countOf(events, 'comet')).toBeGreaterThanOrEqual(1)
    expect(countOf(events, 'supernova')).toBeGreaterThanOrEqual(1)
  })
})

describe('each event', () => {
  const events = SEEDS.flatMap((seed) => watch(timelineFor(seed), TWO_HOURS_MS))

  it('lasts within its kind’s duration range (a meteor: quick, or an earthgrazer)', () => {
    const isWithin = (durationMs: number, [min, max]: readonly [number, number]) => durationMs >= min && durationMs <= max
    const outOfRange = events.filter(
      ({ kind, durationMs }) =>
        !isWithin(durationMs, EVENT_DURATION_MS[kind]) && !(kind === 'meteor' && isWithin(durationMs, EARTHGRAZER_DURATION_MS)),
    )

    expect(outOfRange).toEqual([])
  })

  it('makes about a third of meteors slow earthgrazers', () => {
    const meteors = events.filter((event) => event.kind === 'meteor')
    const earthgrazers = meteors.filter((meteor) => meteor.durationMs >= EARTHGRAZER_DURATION_MS[0])

    expect(earthgrazers.length / meteors.length).toBeCloseTo(EARTHGRAZER_SHARE, 1)
  })

  it('sends earthgrazers on longer, shallower paths than quick meteors', () => {
    const meteors = events.filter((event) => event.kind === 'meteor')
    const [earthgrazers, quick] = [true, false].map((slow) =>
      meteors.filter((meteor) => meteor.durationMs >= EARTHGRAZER_DURATION_MS[0] === slow),
    )
    const length = ({ from, to }: Path) => Math.hypot(to.x - from.x, to.y - from.y)
    const slope = ({ from, to }: Path) => (to.y - from.y) / Math.abs(to.x - from.x)

    expect(Math.min(...earthgrazers.map(length))).toBeGreaterThan(Math.max(...quick.map(length)))
    expect(Math.max(...earthgrazers.map(slope))).toBeLessThanOrEqual(Math.min(...quick.map(slope)))
  })

  it.each(SEEDS)('starts each event only after the previous one has ended (seed %i)', (seed) => {
    const seen = watch(timelineFor(seed), TWO_HOURS_MS)

    const startsTooEarly = seen.filter((event, i) => i > 0 && event.startsAtMs < seen[i - 1].startsAtMs + seen[i - 1].durationMs)

    expect(startsTooEarly).toEqual([])
  })

  it('keeps meteor and comet paths on screen', () => {
    const offScreen = events
      .flatMap((event) => (event.kind === 'meteor' || event.kind === 'comet' ? [event.from, event.to] : []))
      .filter((p) => p.x < 0 || p.x > 1 || p.y < 0 || p.y > 1)

    expect(offScreen).toEqual([])
  })

  it('uses a real star for pulsars and supernovae', () => {
    const badStars = events
      .flatMap((event) => (event.kind === 'pulsar' || event.kind === 'supernova' ? [event.starIndex] : []))
      .filter((index) => !Number.isInteger(index) || index < 0 || index >= STARS)

    expect(badStars).toEqual([])
  })
})

describe('viewing clock', () => {
  const NEXT_MINUTE_MS = 60_000

  it('shows nothing until it has been advanced', () => {
    expect(timelineFor(1).current()).toBeNull()
  })

  it('moves only one capped step for a long hidden gap, so nothing bursts', () => {
    const afterLongGap = timelineFor(1)
    const afterOneStep = timelineFor(1)
    afterLongGap.advance(10 * 60_000)
    afterOneStep.advance(MAX_FRAME_ADVANCE_MS)

    expect(watch(afterLongGap, NEXT_MINUTE_MS)).toEqual(watch(afterOneStep, NEXT_MINUTE_MS))
  })

  it('starts at most one event in the first 10 seconds after a long hidden gap', () => {
    const timeline = timelineFor(3)
    watch(timeline, HALF_HOUR_MS)
    timeline.advance(10 * 60_000)

    expect(watch(timeline, 10_000).length).toBeLessThanOrEqual(1)
  })

  it('ignores negative or non-numeric elapsed times', () => {
    const nudged = timelineFor(1)
    const untouched = timelineFor(1)
    nudged.advance(-500)
    nudged.advance(Number.NaN)

    expect(watch(nudged, NEXT_MINUTE_MS)).toEqual(watch(untouched, NEXT_MINUTE_MS))
  })
})

describe('reset', () => {
  it('cancels the event in progress', () => {
    const timeline = timelineFor(2)
    while (!timeline.current()) timeline.advance(MAX_FRAME_ADVANCE_MS)

    timeline.reset(STARS)

    expect(timeline.current()).toBeNull()
  })
})

describe('an empty scene', () => {
  it('never schedules a star-based event when there are no stars', () => {
    const events = watch(createCosmicEventTimeline(createRandom(9), 0), TWO_HOURS_MS)

    expect(events.filter((event) => event.kind === 'pulsar' || event.kind === 'supernova')).toEqual([])
  })
})

describe('an overdue supernova', () => {
  const OVERDUE_MS = 5 * 60_000
  /** An overdue supernova may wait for the event in progress to end. */
  const LONGEST_EVENT_MS = Math.max(...Object.values(EVENT_DURATION_MS).map(([, max]) => max))
  const HOUR_MS = 60 * 60_000

  function overdueTimelineFor(seed: number, starCount = STARS) {
    const timeline = createCosmicEventTimeline(createRandom(seed), starCount)
    timeline.setSupernovaOverdueMs(OVERDUE_MS)
    return timeline
  }

  /** Gaps between viewing start, each supernova's start, and viewing end. */
  function supernovaGaps(events: readonly CosmicEvent[], durationMs: number): number[] {
    const starts = events.filter((event) => event.kind === 'supernova').map((event) => event.startsAtMs)
    const marks = [0, ...starts, durationMs]
    return marks.slice(1).map((mark, i) => mark - marks[i])
  }

  it.each(SEEDS)('starts a supernova by the overdue time, or as soon as the event in progress ends (seed %i)', (seed) => {
    const gaps = supernovaGaps(watch(overdueTimelineFor(seed), HOUR_MS), HOUR_MS)

    expect(Math.max(...gaps)).toBeLessThanOrEqual(OVERDUE_MS + LONGEST_EVENT_MS + FRAME_MS)
  })

  it.each(SEEDS)('changes nothing before the overdue time (seed %i)', (seed) => {
    const beforeOverdueMs = OVERDUE_MS - FRAME_MS

    expect(watch(overdueTimelineFor(seed), beforeOverdueMs)).toEqual(watch(timelineFor(seed), beforeOverdueMs))
  })

  it.each(SEEDS)('restarts after each supernova, so meteors keep their rate (seed %i)', (seed) => {
    const meteors = countOf(watch(overdueTimelineFor(seed), HALF_HOUR_MS), 'meteor')

    expect(meteors).toBeGreaterThanOrEqual(15)
  })

  it('leaves every event to chance again once set back to null', () => {
    const switchedOff = overdueTimelineFor(4)
    switchedOff.setSupernovaOverdueMs(null)

    expect(watch(switchedOff, TWO_HOURS_MS)).toEqual(watch(timelineFor(4), TWO_HOURS_MS))
  })

  it('never forces a supernova when there are no stars', () => {
    const events = watch(overdueTimelineFor(9, 0), TWO_HOURS_MS)

    expect(countOf(events, 'supernova')).toBe(0)
  })
})
