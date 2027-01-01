import { newestFirst, toArticleSource } from "@/lib/posts"
import type { ArticleSource } from "@/lib/posts"
import type { ServiceStatus } from "@/lib/strattyverse"
import { homeTopicOf } from "@/lib/topics"
import type { TopicSlug } from "@/lib/topic-colors"

export type { ArticleSource } from "@/lib/posts"

export interface Project {
  slug: string
  title: string
  description: string
  longDescription: string
  image: string
  tags: string[]
  github?: string
  demo?: string
  features: string[]
  challenges: string
  codeHighlight?: {
    title: string
    description: string
    language: string
    code: string
    filename?: string
  }
  tech?: string[]
  status: ServiceStatus
}

/** Raw markdown sources for every article, eagerly inlined at build time. */
const rawArticles = import.meta.glob("../content/articles/*.md", {
  query: "?raw",
  import: "default",
  eager: true,
})

function loadArticles(): ArticleSource[] {
  return Object.entries(rawArticles)
    .map(([path, raw]) => toArticleSource(path, raw))
    .sort(newestFirst)
}

/** Every article with its markdown, newest first. For the AI text files; pages use summaries. */
export const articles: readonly ArticleSource[] = loadArticles()

/** Whether anything is published yet. Until then the Writing section stays hidden. */
export const hasArticles: boolean = articles.length > 0

/** What lists and search show for an article. */
export interface ArticleSummary
  extends Pick<ArticleSource, "slug" | "title" | "excerpt" | "date" | "readTime" | "tags"> {
  /** Home topic: the topic whose reading path lists the article. */
  topic: TopicSlug | undefined
}

function summarize({ slug, title, excerpt, date, readTime, tags }: ArticleSource): ArticleSummary {
  return { slug, title, excerpt, date, readTime, tags, topic: homeTopicOf(slug) }
}

const summaries: readonly ArticleSummary[] = articles.map(summarize)

export const projects: Project[] = [
  {
    slug: "flickstack",
    title: "FlickStack",
    description:
      "A movie and TV discovery and tracking app: log what you watch, build watchlists, and get AI-powered recommendations.",
    longDescription:
      "FlickStack is a movie and TV tracker built on the TMDB API. It keeps a record of what you've watched and what's next, learns your taste from your ratings and preferences, and uses AI to answer questions like \"would I like this?\" or to search in plain language. It runs on its own, with its own accounts.",
    features: [
      "Watchlists, watched history, and \"not interested\" filtering",
      "AI-powered search and personalized recommendations",
      "Taste profile built from ratings and stated preferences",
      "Friends, shared lists, and movie-night planning",
      "Trophies and badges for viewing milestones",
    ],
    challenges:
      "AI recommendations are slow and expensive to compute on every request, so results are cached per user and invalidated when their taste profile changes. TMDB data is enriched and cached server-side to keep pages fast without hammering the upstream API.",
    tech: ["Next.js", "TypeScript", "TMDB API", "Neon Postgres", "Stack Auth", "TanStack Query", "AI"],
    demo: "https://flickstack.app",
    status: "Live",
    image: "/placeholder.svg",
    tags: ["Next.js", "AI", "TMDB"],
  },
  {
    slug: "footystack",
    title: "FootyStack",
    description:
      "A football/soccer platform for live match data, standings, and prediction pools with friends.",
    longDescription:
      "FootyStack pulls live fixtures, standings, lineups, and statistics from the SportMonks API and layers social prediction pools on top: make picks, fill out brackets, and climb the leaderboard against friends. It's a Turborepo monorepo with a shared UI library, a typed API client, and a sync service that keeps Postgres current with upstream data.",
    features: [
      "Live fixtures, standings, lineups, and match timelines",
      "Prediction pools with picks, brackets, and leaderboards",
      "Team, player, and season statistics",
      "Invites and deadline-reminder emails",
      "Shared component library developed in Storybook",
    ],
    challenges:
      "Live sports data changes constantly while most of it barely changes at all. The sync layer separates fast-moving match data from slow-moving reference data so each can be refreshed and cached on its own schedule, and sync health is monitored so stale data is caught before users see it.",
    tech: ["Next.js", "TypeScript", "Turborepo", "Neon Postgres", "Drizzle", "SportMonks API", "TanStack Query", "Sentry"],
    demo: "https://footystack.com",
    status: "Live",
    image: "/placeholder.svg",
    tags: ["Next.js", "Monorepo", "Live Data"],
  },
]

/** Every article, newest first. */
export function getArticleSummaries(): readonly ArticleSummary[] {
  return summaries
}

const LATEST_ARTICLE_COUNT = 3

/** The newest articles, newest first — all of them when fewer than `count` exist. */
export function latestArticles(
  count = LATEST_ARTICLE_COUNT,
  all: readonly ArticleSummary[] = getArticleSummaries(),
): readonly ArticleSummary[] {
  return all.slice(0, count)
}

export function getProjects() {
  return projects
}

export type ProjectType = Project
