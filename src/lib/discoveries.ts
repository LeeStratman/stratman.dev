/**
 * The six hidden discoveries and a visitor's progress through them. Pure:
 * storage, toasts, and triggers live elsewhere.
 */

export type DiscoveryId =
  | 'first-contact'
  | 'triple-system'
  | 'wish-granted'
  | 'stellar-death'
  | 'lost-constellation'
  | 'big-bang'

export interface Discovery {
  readonly id: DiscoveryId
  readonly name: string
  /** Shown in the Star Log once found. */
  readonly fact: string
  /** Shown in the Star Log while still undiscovered. */
  readonly hint: string
}

/** Star Log order. */
export const DISCOVERIES: readonly Discovery[] = [
  {
    id: 'first-contact',
    name: 'First Contact',
    fact: 'Mass bends spacetime — starlight passing a heavy object follows the curve, which is how Einstein was proven right in 1919.',
    hint: 'The sky leans toward anything heavy enough. Try adding some weight.',
  },
  {
    id: 'triple-system',
    name: 'Triple System',
    fact: 'Three bodies pulling on each other have no general exact solution — the three-body problem is famously chaotic.',
    hint: 'One is company, two is a binary… what comes next?',
  },
  {
    id: 'wish-granted',
    name: 'Wish Granted',
    fact: 'Most meteors are grains smaller than sand, burning up about 100 km overhead at up to 70 km/s.',
    hint: "Some lights don't wait around. Catch one while it falls.",
  },
  {
    id: 'stellar-death',
    name: 'Stellar Death',
    fact: 'A supernova can briefly outshine its whole galaxy — the iron in your blood was forged in one.',
    hint: "Patience. Even stars don't last forever.",
  },
  {
    id: 'lost-constellation',
    name: 'Lost Constellation',
    fact: 'Constellations are perspective — their stars can be hundreds of light-years apart, lined up only from where we stand.',
    hint: 'Five stars on the front page remember a shape. Trace it.',
  },
  {
    id: 'big-bang',
    name: 'Big Bang',
    fact: '13.8 billion years ago the observable universe was smaller than an atom, and it has been expanding ever since.',
    hint: 'Every universe starts with a word — two, really, typed as one.',
  },
]

/** Versioned so a future format change can't misread old saves. */
export const STORAGE_KEY = 'stratman.discoveries.v1'

export interface Progress {
  readonly found: ReadonlySet<DiscoveryId>
}

export const EMPTY_PROGRESS: Progress = { found: new Set() }

const KNOWN_IDS: ReadonlySet<string> = new Set(DISCOVERIES.map((discovery) => discovery.id))

function isDiscoveryId(value: unknown): value is DiscoveryId {
  return typeof value === 'string' && KNOWN_IDS.has(value)
}

function savedIds(data: unknown): unknown[] {
  if (typeof data !== 'object' || data === null || !('found' in data)) return []
  return Array.isArray(data.found) ? data.found : []
}

/** Reads saved progress. Unreadable JSON, a wrong shape, or unknown ids are dropped — never throws. */
export function parseProgress(saved: string | null): Progress {
  if (saved === null) return EMPTY_PROGRESS
  let data: unknown
  try {
    data = JSON.parse(saved)
  } catch {
    // A corrupt save counts as no progress rather than an error the visitor would see.
    return EMPTY_PROGRESS
  }
  return { found: new Set(savedIds(data).filter(isDiscoveryId)) }
}

export function serializeProgress(progress: Progress): string {
  const found = DISCOVERIES.map((d) => d.id).filter((id) => progress.found.has(id))
  return JSON.stringify({ found })
}

export function recordDiscovery(
  progress: Progress,
  id: DiscoveryId,
): { readonly progress: Progress; readonly isNew: boolean; readonly count: number } {
  if (progress.found.has(id)) return { progress, isNew: false, count: progress.found.size }
  const found = new Set(progress.found).add(id)
  return { progress: { found }, isNew: true, count: found.size }
}

/** Everything found in either progress — so a save from another tab is never lost. */
export function mergeProgress(a: Progress, b: Progress): Progress {
  if ([...b.found].every((id) => a.found.has(id))) return a
  return { found: new Set([...a.found, ...b.found]) }
}
