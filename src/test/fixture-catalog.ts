import { vi } from 'vitest'
import type * as Catalog from '@/lib/strattyverse'
import type { Service } from '@/lib/strattyverse'

// Stand-in Play catalog for tests, since the real one is empty until the first
// game ships. One game lives on another origin and one inside the hub.
// Usage:
// vi.mock('@/lib/strattyverse', async () => (await import('@/test/fixture-catalog')).mockCatalog())

export const EXTERNAL_GAME_URL = 'https://orbit.example.com'

export const fixtureServices: Service[] = [
  {
    slug: 'orbit-duel',
    title: 'Orbit Duel',
    description: 'A two-player gravity slingshot game.',
    tech: ['WebSockets'],
    status: 'Live',
    href: EXTERNAL_GAME_URL,
  },
  {
    slug: 'star-race',
    title: 'Star Race',
    description: 'A real-time race across the night sky.',
    tech: ['Canvas'],
    status: 'In progress',
  },
]

export async function mockCatalog() {
  const actual =
    await vi.importActual<typeof Catalog>('@/lib/strattyverse')
  return {
    ...actual,
    services: fixtureServices,
    hasGames: true,
    getService: (slug: string) =>
      fixtureServices.find((service) => service.slug === slug),
  }
}
