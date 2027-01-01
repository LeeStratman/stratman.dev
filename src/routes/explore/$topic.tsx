import { createFileRoute, notFound, redirect } from '@tanstack/react-router'
import { hasArticles } from '@/lib/data'
import { isTopicSlug } from '@/lib/topics'

// Topic pages used to live at /explore/<topic>. Old links get a permanent
// redirect to the topic's Writing page; the router's output rewrite turns the
// target into its public address (writing.stratman.dev/<topic> in production).
export const Route = createFileRoute('/explore/$topic')({
  beforeLoad: ({ params }) => {
    const topic = params.topic.toLowerCase()
    if (!hasArticles || !isTopicSlug(topic)) throw notFound()
    throw redirect({ to: '/writing/$topic', params: { topic }, statusCode: 301 })
  },
})
