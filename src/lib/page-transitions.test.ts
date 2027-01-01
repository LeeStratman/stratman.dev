import { describe, expect, it } from 'vitest'
import { createPageViewTransition, pageTransition } from '@/lib/page-transitions'
import type { RoutePattern } from '@/lib/page-transitions'

describe('pageTransition', () => {
  it('slides forward from Home to About and back again', () => {
    expect(pageTransition('/', '/about')).toBe('forward')
    expect(pageTransition('/about', '/')).toBe('back')
  })

  it('slides forward from Writing into an article and back again', () => {
    expect(pageTransition('/writing', '/articles/$slug')).toBe('forward')
    expect(pageTransition('/articles/$slug', '/writing')).toBe('back')
  })

  it('slides forward from a topic into an article and back again', () => {
    expect(pageTransition('/writing/$topic', '/articles/$slug')).toBe('forward')
    expect(pageTransition('/articles/$slug', '/writing/$topic')).toBe('back')
  })

  it.each<[RoutePattern, RoutePattern]>([
    ['/projects', '/projects/$slug'],
    ['/play', '/play/members'],
    ['/play/members', '/play/members/$memberId'],
  ])('slides forward going deeper, %s -> %s, and back going up', (parent, child) => {
    expect(pageTransition(parent, child)).toBe('forward')
    expect(pageTransition(child, parent)).toBe('back')
  })

  it.each<[RoutePattern, RoutePattern]>([
    ['/about', '/projects'],
    ['/projects', '/writing/$topic'],
    ['/articles/$slug', '/play'],
    ['/writing/$topic', '/writing/$topic'],
    ['/projects/$slug', '/projects/$slug'],
    ['/', '/writing'],
    ['/writing', '/writing/$topic'],
    ['/play', '/'],
  ])('fades for sideways moves and home pages, %s -> %s', (from, to) => {
    expect(pageTransition(from, to)).toBe('fade')
  })

  it.each<[RoutePattern, RoutePattern]>([
    ['/play', '/play/$slug'],
    ['/play/$slug', '/play'],
    ['/', '/play/$slug'],
    ['/play', '/handler/$'],
    ['/handler/$', '/'],
  ])('stays instant for games and sign-in, %s -> %s', (from, to) => {
    expect(pageTransition(from, to)).toBeUndefined()
  })

  it('fades to and from the 404 page', () => {
    expect(pageTransition('/about', undefined)).toBe('fade')
    expect(pageTransition(undefined, '/about')).toBe('fade')
  })
})

describe('createPageViewTransition', () => {
  const patterns: Record<string, RoutePattern> = {
    '/about': '/about',
    '/projects': '/projects',
    '/projects/flickstack': '/projects/$slug',
  }
  const { types } = createPageViewTransition((pathname) => patterns[pathname])
  const resolve = types as Exclude<typeof types, Array<string>>
  const location = (pathname: string) =>
    ({ pathname }) as Parameters<typeof resolve>[0]['toLocation']

  it('labels a navigation using the route patterns of both paths', () => {
    expect(
      resolve({
        fromLocation: location('/projects'),
        toLocation: location('/projects/flickstack'),
        pathChanged: true,
        hrefChanged: true,
        hashChanged: false,
      }),
    ).toEqual(['forward'])
  })

  it('stays instant on first load', () => {
    expect(
      resolve({
        toLocation: location('/about'),
        pathChanged: true,
        hrefChanged: true,
        hashChanged: false,
      }),
    ).toBe(false)
  })

  it('stays instant when only the hash or query changes', () => {
    expect(
      resolve({
        fromLocation: location('/about'),
        toLocation: location('/about'),
        pathChanged: false,
        hrefChanged: true,
        hashChanged: true,
      }),
    ).toBe(false)
  })
})
