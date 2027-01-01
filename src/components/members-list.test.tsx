// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { MembersList } from '@/components/members-list'
import { toMemberList } from '@/lib/member-profile'
import { toPlayerIdentity } from '@/lib/player-identity'

vi.mock(
  '@tanstack/react-router',
  async () => (await import('@/test/fake-router-link')).routerLinkMock,
)

const SAM_ID = '7d4c2b1a-9e8f-4a3b-8c2d-6e5f4a3b2c10'
const LEE_ID = '0b9a6f3e-2c1d-4e5f-8a7b-1c2d3e4f5a60'

function member(id: string, displayName: string | null, memberSince: string) {
  return {
    identity: toPlayerIdentity({ id, displayName, profileImageUrl: null }),
    memberSince,
  }
}

const members = toMemberList({
  members: [
    member(LEE_ID, 'Lee', '2026-01-15T00:00:00.000Z'),
    member(SAM_ID, 'Sam', '2026-03-02T00:00:00.000Z'),
  ],
  viewerId: LEE_ID,
})

afterEach(cleanup)

describe('MembersList', () => {
  it('links each member to their profile', () => {
    render(<MembersList members={members} />)

    const sam = screen.getByRole('link', { name: /Sam/ })

    expect(sam.getAttribute('href')).toBe(`/play/members/${SAM_ID}`)
  })

  it('marks only your own entry with You', () => {
    render(<MembersList members={members} />)

    const marked = screen
      .getAllByText('You')
      .map((badge) => badge.closest('a')?.textContent)

    expect(marked).toEqual([expect.stringContaining('Lee')])
  })

  it('shows members in the order given (newest first)', () => {
    render(<MembersList members={members} />)

    const names = screen.getAllByRole('link').map((link) => link.textContent)

    expect(names[0]).toContain('Sam')
  })

  it('shows a nameless member as New player', () => {
    const list = toMemberList({
      members: [member(SAM_ID, null, '2026-03-02T00:00:00.000Z')],
      viewerId: LEE_ID,
    })

    render(<MembersList members={list} />)

    expect(screen.getByRole('link', { name: /New player/ })).toBeTruthy()
  })
})
