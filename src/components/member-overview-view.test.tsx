// @vitest-environment jsdom
import { cleanup, render, screen, within } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { MemberOverviewView } from '@/components/member-overview-view'
import { toMemberOverview } from '@/lib/member-overview'
import { toPlayerIdentity } from '@/lib/player-identity'
import type { Service } from '@/lib/strattyverse'

vi.mock(
  '@tanstack/react-router',
  async () => (await import('@/test/fake-router-link')).routerLinkMock,
)

const SAM_ID = '7d4c2b1a-9e8f-4a3b-8c2d-6e5f4a3b2c10'
const CHESS: Service = {
  slug: 'chess',
  title: 'Chess',
  description: '',
  tech: [],
  status: 'Live',
}

function renderOverview() {
  const overview = toMemberOverview({
    members: [
      {
        identity: toPlayerIdentity({
          id: SAM_ID,
          displayName: 'Sam',
          profileImageUrl: null,
        }),
        email: 'sam@example.com',
        memberSince: '2026-01-15T00:00:00.000Z',
        lastVisit: '2026-11-14T00:00:00.000Z',
      },
    ],
    unlocks: [{ userId: SAM_ID, slug: 'chess' }],
    catalog: [CHESS],
  })
  render(<MemberOverviewView overview={overview} />)
}

afterEach(cleanup)

describe('MemberOverviewView', () => {
  it("shows each member's email, join date, last visit and apps", () => {
    renderOverview()

    const row = screen.getByRole('row', { name: /Sam/ })

    expect(within(row).getByText('sam@example.com')).toBeTruthy()
    expect(within(row).getByText('15 Jan 2026')).toBeTruthy()
    expect(within(row).getByText('14 Nov 2026')).toBeTruthy()
    expect(within(row).getByText('Chess')).toBeTruthy()
  })

  it('links each member to their profile', () => {
    renderOverview()

    const link = screen.getByRole('link', { name: /Sam/ })

    expect(link.getAttribute('href')).toBe(`/play/members/${SAM_ID}`)
  })

  it('shows the member total', () => {
    renderOverview()

    expect(screen.getByText('1 member')).toBeTruthy()
  })

  it('shows uptake as N of M members', () => {
    renderOverview()

    expect(screen.getByText('1 of 1 members unlocked')).toBeTruthy()
  })
})
