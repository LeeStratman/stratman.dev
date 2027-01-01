// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { MemberProfileView } from '@/components/member-profile-view'
import { toMemberProfile } from '@/lib/member-profile'
import { toPlayerIdentity } from '@/lib/player-identity'
import { EXTERNAL_GAME_URL } from '@/test/fixture-catalog'

vi.mock(
  '@tanstack/react-router',
  async () => (await import('@/test/fake-router-link')).routerLinkMock,
)
vi.mock(
  '@/lib/strattyverse',
  async () => (await import('@/test/fixture-catalog')).mockCatalog(),
)

const SAM_ID = '7d4c2b1a-9e8f-4a3b-8c2d-6e5f4a3b2c10'
const JOINED = '2026-03-02T10:00:00.000Z'

function renderProfile({
  unlockedSlugs = ['orbit-duel', 'star-race'],
  isYou = false,
}: { unlockedSlugs?: string[]; isYou?: boolean } = {}) {
  const onEdit = vi.fn()
  const profile = toMemberProfile({
    identity: toPlayerIdentity({
      id: SAM_ID,
      displayName: 'Sam',
      profileImageUrl: null,
    }),
    memberSince: JOINED,
    unlockedSlugs,
  })
  render(<MemberProfileView profile={profile} isYou={isYou} onEdit={onEdit} />)
  return { onEdit }
}

afterEach(cleanup)

describe('MemberProfileView', () => {
  it("shows the member's name and when they joined", () => {
    renderProfile()

    expect(screen.getByRole('heading', { level: 1 }).textContent).toBe('Sam')
    expect(screen.getByText('Member since March 2026')).toBeTruthy()
  })

  it('opens an app on another domain in a new tab', () => {
    renderProfile()

    const external = screen.getByRole('link', { name: 'Orbit Duel' })

    expect(external.getAttribute('href')).toBe(EXTERNAL_GAME_URL)
    expect(external.getAttribute('target')).toBe('_blank')
  })

  it('opens an app without a home at its page on this site', () => {
    renderProfile()

    const inHub = screen.getByRole('link', { name: 'Star Race' })

    expect(inHub.getAttribute('href')).toBe('/play/star-race')
    expect(inHub.getAttribute('target')).toBeNull()
  })

  it('offers Edit on your own profile', () => {
    const { onEdit } = renderProfile({ isYou: true })

    fireEvent.click(screen.getByRole('button', { name: 'Edit' }))

    expect(onEdit).toHaveBeenCalledOnce()
  })

  it("has no Edit action on someone else's profile", () => {
    renderProfile({ isYou: false })

    expect(screen.queryByRole('button', { name: 'Edit' })).toBeNull()
  })

  it('points you to the hub when you have no unlocked apps', () => {
    renderProfile({ unlockedSlugs: [], isYou: true })

    const hub = screen.getByRole('link', { name: 'Browse the Play hub' })

    expect(hub.getAttribute('href')).toBe('/play')
  })
})
