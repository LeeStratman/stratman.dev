import { createFileRoute } from '@tanstack/react-router'
import { HeroSection } from '@/components/hero-section'
import { LatestPosts } from '@/components/latest-posts'
import { FeaturedProjects } from '@/components/featured-projects'
import { hasArticles } from '@/lib/data'

export const Route = createFileRoute('/')({
  component: HomePage,
})

// Personal site order: intro → writing → projects. Contact lives in the
// site-wide footer.
function HomePage() {
  return (
    <main>
      <HeroSection />
      {hasArticles && <LatestPosts />}
      <FeaturedProjects />
    </main>
  )
}
