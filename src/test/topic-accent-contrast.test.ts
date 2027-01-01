import { describe, expect, it } from 'vitest'
import { cssBlock, oklchContrast, oklchToken } from '@/test/color-contrast'

const MIN_TEXT_CONTRAST = 4.5
const ROOT = cssBlock(':root')
const PRIMARY = oklchToken(ROOT, 'primary')

// One link color on every page: topic pages tint the nebula, not the accent.
describe('accent contrast', () => {
  it('keeps button text readable on the accent', () => {
    expect(oklchContrast(oklchToken(ROOT, 'primary-foreground'), PRIMARY)).toBeGreaterThanOrEqual(MIN_TEXT_CONTRAST)
  })

  it.each(['sky-night-base', 'card'])('keeps accent links readable on the %s', (surface) => {
    expect(oklchContrast(PRIMARY, oklchToken(ROOT, surface))).toBeGreaterThanOrEqual(MIN_TEXT_CONTRAST)
  })

  it('no longer recolors the accent per topic', () => {
    expect(() => cssBlock('html[data-topic-hue]')).toThrow()
  })
})
