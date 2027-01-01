// @vitest-environment jsdom
import { cleanup, render } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import { PlayerAvatar } from '@/components/player-avatar'
import { toPlayerIdentity } from '@/lib/player-identity'

const MEMBER_ID = '7d4c2b1a-9e8f-4a3b-8c2d-6e5f4a3b2c10'
const OTHER_MEMBER_ID = 'f1e2d3c4-b5a6-4978-8a6b-5c4d3e2f1a09'

function identity(displayName: string | null, id = MEMBER_ID) {
  return toPlayerIdentity({ id, displayName, profileImageUrl: null })
}

function fallbackOf(container: HTMLElement) {
  return container.querySelector<HTMLElement>('[data-avatar-fallback]')
}

afterEach(cleanup)

describe('PlayerAvatar', () => {
  it("shows the first letter of a named member's name when there is no image", () => {
    const { container } = render(<PlayerAvatar identity={identity('sam')} />)

    expect(fallbackOf(container)?.dataset.avatarFallback).toBe('initial')
    expect(fallbackOf(container)?.textContent).toBe('S')
  })

  it('shows a generated placeholder with no letter for a nameless member', () => {
    const { container } = render(<PlayerAvatar identity={identity(null)} />)

    expect(fallbackOf(container)?.dataset.avatarFallback).toBe('generated')
    expect(fallbackOf(container)?.textContent).toBe('')
  })

  it('gives different nameless members different placeholder colours', () => {
    const first = render(<PlayerAvatar identity={identity(null, MEMBER_ID)} />)
    const firstColour = fallbackOf(first.container)?.style.backgroundColor
    cleanup()

    const second = render(<PlayerAvatar identity={identity(null, OTHER_MEMBER_ID)} />)

    expect(fallbackOf(second.container)?.style.backgroundColor).not.toBe(firstColour)
  })

  it('is hidden from assistive technology because the name sits beside it', () => {
    const { container } = render(<PlayerAvatar identity={identity('Sam')} />)

    expect(container.firstElementChild?.getAttribute('aria-hidden')).toBe('true')
  })
})
