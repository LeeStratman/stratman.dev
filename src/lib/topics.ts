import { Atom, Binary, Brain, CodeXml } from "lucide-react"
import type { LucideIcon } from "lucide-react"
import type { TopicSlug } from "@/lib/topic-colors"

/**
 * A named sequence of articles inside a topic: a numbered series, or a group of
 * related pieces in reading order. Each article's place is "Part n of m" here.
 */
export interface Track {
  /** Unique within its topic; also the track's anchor on the topic page (#complexity). */
  slug: string
  title: string
  /** One sentence for the topic page. */
  description: string
  /** Article slugs in reading order. */
  articles: readonly string[]
}

export interface Topic {
  slug: TopicSlug
  title: string
  subtitle: string
  description: string
  tags: readonly string[]
  path: `/writing/${TopicSlug}`
  /**
   * The topic's tracks, in display order. Being in one of a topic's tracks is what
   * makes it the article's home topic, so every article appears in exactly one
   * track; the credit checks report any that aren't.
   */
  tracks: readonly Track[]
  /** The top of the topic page. */
  hero: { tag: string; title: string; description: string; icon: LucideIcon }
  /** The topic page's <meta name="description">. */
  metaDescription: string
}

/** The writing topics in display order — the one source for their copy. */
export const topics: readonly Topic[] = [
  {
    slug: "software",
    title: "Software",
    subtitle: "Code & Systems",
    description:
      "Why software gets hard to change, where that difficulty comes from, and what design can do about it.",
    tags: ["Complexity", "Design", "Architecture"],
    path: "/writing/software",
    tracks: [],
    hero: {
      tag: "Code & Systems",
      title: "Software",
      description:
        "Why simple changes become hard, where that difficulty comes from, and what design can do about it.",
      icon: CodeXml,
    },
    metaDescription:
      "Articles on software design and complexity: why simple changes become hard, where that difficulty comes from, and what design can do about it.",
  },
  {
    slug: "physics",
    title: "Physics",
    subtitle: "The Fundamental Forces",
    description:
      "Gravity, waves, light, and the cosmic scale.",
    tags: ["Gravity", "Waves", "Light", "Scale"],
    path: "/writing/physics",
    tracks: [],
    hero: {
      tag: "Fundamental Forces",
      title: "Physics",
      description:
        "Gravity, waves, light, and the vast cosmic scale: building intuition for the fundamental forces and phenomena of our universe.",
      icon: Atom,
    },
    metaDescription:
      "Physics by Lee Stratman: gravity, waves, light, and the cosmic scale. Articles coming soon.",
  },
  {
    slug: "algorithms",
    title: "Algorithms",
    subtitle: "Computation & Logic",
    description:
      "Sorting, pathfinding, and the data structures that make them work.",
    tags: ["Sorting", "Pathfinding", "Trees"],
    path: "/writing/algorithms",
    tracks: [],
    hero: {
      tag: "Computation & Logic",
      title: "Algorithms",
      description:
        "Algorithms are recipes for solving problems: how sorting, pathfinding, and tree structures work, and why they behave the way they do.",
      icon: Binary,
    },
    metaDescription:
      "Algorithms by Lee Stratman: sorting, pathfinding, and binary search trees. Articles coming soon.",
  },
  {
    slug: "ai",
    title: "Artificial Intelligence",
    subtitle: "Machine Learning & Neural Networks",
    description:
      "Neural networks, gradient descent, and classification: how machines learn to recognize patterns.",
    tags: ["Neural Nets", "Gradient Descent", "Perceptron"],
    path: "/writing/ai",
    tracks: [],
    hero: {
      tag: "Machine Intelligence",
      title: "Understanding AI",
      description:
        "Artificial intelligence isn't magic -- it's mathematics. Explore the core algorithms that allow machines to learn, recognize patterns, and make decisions.",
      icon: Brain,
    },
    metaDescription:
      "AI and machine learning by Lee Stratman: neural networks, gradient descent, and classification. Articles coming soon.",
  },
]

const topicSlugs: ReadonlySet<string> = new Set(topics.map((topic) => topic.slug))

/** Every article slug in a topic's tracks, in display order. */
export function topicArticles(topic: Pick<Topic, "tracks">): readonly string[] {
  return topic.tracks.flatMap((track) => track.articles)
}

const homeTopics: ReadonlyMap<string, TopicSlug> = new Map(
  topics.flatMap((topic) => topicArticles(topic).map((slug) => [slug, topic.slug] as const)),
)

/**
 * The topic whose tracks list `slug`: the article's home topic.
 * Undefined if no track lists it, which the credit checks report.
 */
export function homeTopicOf(slug: string): TopicSlug | undefined {
  return homeTopics.get(slug)
}

/** Whether a URL segment names a topic. Exact match: slugs are lowercase. */
export function isTopicSlug(value: string): value is TopicSlug {
  return topicSlugs.has(value)
}
