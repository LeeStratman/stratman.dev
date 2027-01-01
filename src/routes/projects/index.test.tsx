// @vitest-environment jsdom
import { cleanup, render, screen, within } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { Project } from '@/lib/data'

vi.mock('@tanstack/react-router', async () => ({
  ...(await import('@/test/fake-router-link')).routerLinkMock,
  createFileRoute: () => (options: unknown) => ({ options }),
}))

// The live catalog has no project with both links, so the cards get their own.
function toProject(overrides: Partial<Project> & Pick<Project, 'slug' | 'title'>): Project {
  return {
    description: `About ${overrides.title}`,
    longDescription: '',
    image: '',
    tags: [],
    features: [],
    challenges: '',
    status: 'Live',
    ...overrides,
  }
}

const GITHUB = 'https://github.com/example/orrery'
const DEMO = 'https://orrery.example.com'
const projects = [
  toProject({ slug: 'orrery', title: 'Orrery', github: GITHUB, demo: DEMO }),
  toProject({ slug: 'sextant', title: 'Sextant' }),
]
vi.mock('@/lib/data', () => ({ getProjects: () => projects }))

const { Route } = await import('@/routes/projects/index')
const ProjectsPage = (Route as unknown as { options: { component: () => React.JSX.Element } }).options
  .component

const iconLinks = [
  ['Orrery source code on GitHub', GITHUB],
  ['Orrery live demo', DEMO],
] as const

const getLink = (name: string) => screen.getByRole('link', { name })
const getCard = (title: string) => getLink(title).closest<HTMLElement>('[data-slot="card"]')!

afterEach(cleanup)

describe('Projects page card links', () => {
  it.each(projects)('links the $title card to its page, named by its title', ({ title, slug }) => {
    render(<ProjectsPage />)

    expect(getLink(title).getAttribute('href')).toBe(`/projects/${slug}`)
  })

  it('stretches the title link over its whole card', () => {
    render(<ProjectsPage />)

    expect([...getLink('Orrery').classList]).toEqual(
      expect.arrayContaining(['after:absolute', 'after:-inset-px']),
    )
    expect(getCard('Orrery').classList.contains('relative')).toBe(true)
  })

  it.each(iconLinks)('gives "%s" its address', (name, href) => {
    render(<ProjectsPage />)

    expect(getLink(name).getAttribute('href')).toBe(href)
  })

  it.each(iconLinks)('opens "%s" in a new tab with no handle on this one', (name) => {
    render(<ProjectsPage />)
    const link = getLink(name)

    expect(link.getAttribute('target')).toBe('_blank')
    expect(link.getAttribute('rel')?.split(' ')).toContain('noopener')
  })

  it.each(['Orrery', ...iconLinks.map(([name]) => name)])('lets the keyboard reach "%s"', (name) => {
    render(<ProjectsPage />)
    const link = getLink(name)

    link.focus()

    expect(document.activeElement).toBe(link)
    expect(link.tabIndex).toBe(0)
  })

  it('never puts a link inside another link', () => {
    const { container } = render(<ProjectsPage />)

    expect(screen.getAllByRole('link')).toHaveLength(4)
    expect(container.querySelectorAll('a a')).toHaveLength(0)
  })

  it('shows no icon links for a project without them', () => {
    render(<ProjectsPage />)

    const names = within(getCard('Sextant')).getAllByRole('link').map((link) => link.textContent)
    expect(names).toEqual(['Sextant'])
  })
})
