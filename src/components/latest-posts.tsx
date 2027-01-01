import { ArrowRight, Calendar } from "lucide-react"
import { Link } from "@tanstack/react-router"
import { Card, CardContent, CardHeader } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { formatArticleDate } from "@/lib/article-date"
import { latestArticles } from "@/lib/data"
import { HUB_PATH } from "@/lib/site-hosts"
import { topics } from "@/lib/topics"

const posts = latestArticles()

export function LatestPosts() {
  return (
    <section id="writing" className="scroll-mt-20 px-6 py-16 md:py-24">
      <div className="mx-auto max-w-5xl">
        <h2 className="mb-3 flex items-center gap-4 text-2xl font-semibold">
          Writing
          <span className="h-px flex-1 bg-border" />
        </h2>
        <p className="mb-12 max-w-2xl text-sm leading-relaxed text-muted-foreground">
          How systems work, and how to build them so they keep working.
        </p>

        <div className="grid gap-6 md:grid-cols-3">
          {posts.map((post) => (
            <Link key={post.slug} to="/articles/$slug" params={{ slug: post.slug }}>
              <Card className="group h-full bg-card transition-all duration-300 hover:border-primary/50 hover:shadow-lg hover:shadow-primary/5">
                <CardHeader className="pb-2">
                  <div className="mb-2 flex items-center gap-2 text-xs text-muted-foreground">
                    <Calendar className="h-3 w-3" />
                    {formatArticleDate(post.date)}
                    <span>•</span>
                    <span>{post.readTime}</span>
                  </div>
                  <h3 className="text-lg font-semibold leading-snug transition-colors group-hover:text-primary">
                    {post.title}
                  </h3>
                </CardHeader>
                <CardContent>
                  <p className="mb-4 text-sm text-muted-foreground line-clamp-3">{post.excerpt}</p>
                  <div className="flex flex-wrap gap-2">
                    {post.tags.map((tag) => (
                      <Badge key={tag} variant="secondary" className="text-xs">
                        {tag}
                      </Badge>
                    ))}
                  </div>
                </CardContent>
              </Card>
            </Link>
          ))}
        </div>

        <div className="mt-12 flex flex-col items-center gap-4 text-center">
          <Link to={HUB_PATH} className="inline-flex items-center gap-2 font-mono text-sm text-primary hover:underline">
            All writing and topics
            <ArrowRight className="h-4 w-4" />
          </Link>
          <p className="text-sm text-muted-foreground">
            Or explore the interactive topics:{" "}
            {topics.map((topic, index) => (
              <span key={topic.slug}>
                {index > 0 && " · "}
                <Link to="/writing/$topic" params={{ topic: topic.slug }} className="text-foreground hover:text-primary hover:underline">
                  {topic.title}
                </Link>
              </span>
            ))}
          </p>
        </div>
      </div>
    </section>
  )
}
