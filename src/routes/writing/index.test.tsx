// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { getArticleSummaries } from '@/lib/data'
import { topicArticles, topics } from '@/lib/topics'

vi.mock('@tanstack/react-router', async () => ({
  ...(await import('@/test/fake-router-link')).routerLinkMock,
  createFileRoute: () => (options: unknown) => ({ options }),
}))

const { Route } = await import('@/routes/writing/index')

interface RouteOptions {
  component: () => React.JSX.Element
  head: () => { meta: { title?: string; name?: string; content?: string }[] }
}
const options = (Route as unknown as { options: RouteOptions }).options
const WritingPage = options.component

const articles = getArticleSummaries()
// Every article, grouped by track: topics, then tracks, each in reading order.
const readingOrder = topics.flatMap((topic) => topicArticles(topic))
const inReadingOrder = (slugs: readonly string[]) =>
  readingOrder.filter((slug) => slugs.includes(slug)).map((slug) => `/articles/${slug}`)
const linkHrefs = () => screen.getAllByRole('link').map((link) => link.getAttribute('href'))
const articleHrefs = () => linkHrefs().filter((href) => href?.startsWith('/articles/'))

// These pick an article from the real collection, so they wait for the first one.
const itWithArticles = it.skipIf(articles.length === 0)

afterEach(cleanup)

describe('Writing page', () => {
  it('keeps its tab title and description', () => {
    const meta = options.head().meta

    expect(meta).toContainEqual({ title: 'Writing | Lee Stratman' })
    expect(meta).toContainEqual({
      name: 'description',
      content: 'Essays by Lee Stratman on how software works, with physics, algorithms, and AI to come.',
    })
  })

  it('has one page heading', () => {
    render(<WritingPage />)

    expect(screen.getAllByRole('heading', { level: 1 }).map((h) => h.textContent)).toEqual(['Writing'])
  })

  it('links to every topic page, in catalog order', () => {
    render(<WritingPage />)
    const hub = screen.getByRole('heading', { name: 'Topics' }).closest('section')!

    const topicHrefs = within(hub).getAllByRole('link').map((link) => link.getAttribute('href'))
    expect(topicHrefs).toEqual(topics.map((topic) => `/writing/${topic.slug}`))
  })

  it('links to every article, grouped by track in reading order', () => {
    render(<WritingPage />)

    expect(articleHrefs()).toEqual(inReadingOrder(articles.map((article) => article.slug)))
  })

  itWithArticles('heads each track with its title and its part numbers', () => {
    const [topic] = topics
    const [track] = topic.tracks
    render(<WritingPage />)

    const section = screen.getByRole('heading', { level: 3, name: track.title }).closest('section')!
    expect(within(section).getByText(`Part 1 of ${track.articles.length}`)).toBeTruthy()
  })

  itWithArticles('narrows the articles to those matching the search', () => {
    const [target] = articles
    render(<WritingPage />)

    fireEvent.change(screen.getByRole('textbox', { name: 'Search articles' }), {
      target: { value: target.title },
    })

    expect(articleHrefs()).toEqual([`/articles/${target.slug}`])
  })

  it('says so when nothing matches the search', () => {
    render(<WritingPage />)

    fireEvent.change(screen.getByRole('textbox', { name: 'Search articles' }), {
      target: { value: 'zzz-no-such-article' },
    })

    expect(articleHrefs()).toEqual([])
    expect(screen.getByText('No articles match your search.')).toBeTruthy()
  })

  itWithArticles('narrows the articles to a chosen tag', () => {
    const tag = articles[0].tags[0]
    const tagged = articles.filter((article) => article.tags.includes(tag))
    render(<WritingPage />)
    const search = screen.getByRole('textbox', { name: 'Search articles' }).closest('div')!.parentElement!

    fireEvent.click(within(search).getByText(tag))

    expect(articleHrefs()).toEqual(inReadingOrder(tagged.map((article) => article.slug)))
  })
})
