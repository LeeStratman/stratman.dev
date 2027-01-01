import { createFileRoute, Link, notFound } from '@tanstack/react-router'
import { ArrowLeft } from 'lucide-react'
import { MemberOverviewView } from '@/components/member-overview-view'
import { getMemberOverview } from '@/lib/overview.functions'

// Owner-only. Everyone else gets the same 404 as a page that doesn't exist.
export const Route = createFileRoute('/play/overview')({
  loader: async () => {
    const result = await getMemberOverview()
    if (result.status === 'not-found') throw notFound()
    return result.overview
  },
  head: () => ({ meta: [{ title: 'Member overview | The Strattyverse' }] }),
  component: MemberOverviewPage,
})

function MemberOverviewPage() {
  const overview = Route.useLoaderData()
  return (
    <main className="min-h-screen px-6 pb-24 pt-32">
      <div className="mx-auto max-w-5xl">
        <Link
          to="/play"
          className="mb-8 inline-flex items-center gap-2 text-sm text-muted-foreground transition-colors hover:text-foreground"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to Play
        </Link>
        <h1 className="mb-2 text-4xl font-bold tracking-tight">
          Member overview
        </h1>
        <p className="mb-10 text-muted-foreground">
          Who&rsquo;s in the Strattyverse, when they last came back, and what
          they&rsquo;ve unlocked. Only you can see this page.
        </p>
        <MemberOverviewView overview={overview} />
      </div>
    </main>
  )
}
