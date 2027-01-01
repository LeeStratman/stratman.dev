import { describe, expect, it } from 'vitest'
import {
  DISCOVERIES,
  EMPTY_PROGRESS,
  mergeProgress,
  parseProgress,
  recordDiscovery,
  serializeProgress,
} from '@/lib/discoveries'

describe('DISCOVERIES', () => {
  it('lists six discoveries', () => {
    expect(DISCOVERIES).toHaveLength(6)
  })

  it('gives every discovery a unique id', () => {
    expect(new Set(DISCOVERIES.map((d) => d.id)).size).toBe(DISCOVERIES.length)
  })

  it.each(DISCOVERIES)('gives $name a name, a fact, and a hint', ({ name, fact, hint }) => {
    expect([name, fact, hint].every((text) => text.trim().length > 0)).toBe(true)
  })
})

describe('recordDiscovery', () => {
  it('records a first find as new, with a count of one', () => {
    const result = recordDiscovery(EMPTY_PROGRESS, 'big-bang')

    expect(result).toMatchObject({ isNew: true, count: 1 })
    expect(result.progress.found.has('big-bang')).toBe(true)
  })

  it('records a repeat as not new and leaves progress unchanged', () => {
    const { progress } = recordDiscovery(EMPTY_PROGRESS, 'big-bang')

    const repeat = recordDiscovery(progress, 'big-bang')

    expect(repeat).toMatchObject({ isNew: false, count: 1 })
    expect(repeat.progress).toBe(progress)
  })

  it('does not change the progress it was given', () => {
    recordDiscovery(EMPTY_PROGRESS, 'wish-granted')

    expect(EMPTY_PROGRESS.found.size).toBe(0)
  })
})

describe('saved progress', () => {
  it('survives a save and reload', () => {
    const { progress } = recordDiscovery(recordDiscovery(EMPTY_PROGRESS, 'wish-granted').progress, 'first-contact')

    const reloaded = parseProgress(serializeProgress(progress))

    expect([...reloaded.found].sort()).toEqual(['first-contact', 'wish-granted'])
  })

  it.each([
    ['nothing saved', null],
    ['corrupt JSON', '{"found": [not json'],
    ['the wrong shape', '[1, 2, 3]'],
    ['a non-list', '{"found": "big-bang"}'],
  ])('treats %s as no progress', (_label, saved) => {
    expect(parseProgress(saved).found.size).toBe(0)
  })

  it('drops unknown or non-string ids but keeps the valid ones', () => {
    const progress = parseProgress('{"found": ["big-bang", "warp-drive", 42]}')

    expect([...progress.found]).toEqual(['big-bang'])
  })

  it('drops the retired Full Moon from an older save', () => {
    const progress = parseProgress('{"found": ["full-moon", "first-contact"]}')

    expect([...progress.found]).toEqual(['first-contact'])
  })
})

describe('mergeProgress', () => {
  it('keeps everything found in either progress', () => {
    const a = recordDiscovery(EMPTY_PROGRESS, 'big-bang').progress
    const b = recordDiscovery(EMPTY_PROGRESS, 'wish-granted').progress

    expect([...mergeProgress(a, b).found].sort()).toEqual(['big-bang', 'wish-granted'])
  })

  it('returns the same progress when the other adds nothing new', () => {
    const a = recordDiscovery(EMPTY_PROGRESS, 'big-bang').progress

    expect(mergeProgress(a, EMPTY_PROGRESS)).toBe(a)
  })
})
