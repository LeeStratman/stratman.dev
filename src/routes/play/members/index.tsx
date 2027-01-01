import { createFileRoute, Link, redirect } from '@tanstack/react-router'
import { ArrowLeft } from 'lucide-react'
import { MembersList } from '@/components/members-list'
import { signInPath } from '@/lib/hexclave-client'
import { listMembers } from '@/lib/members.functions'

export const Route = createFileRoute('/play/members/')({
  loader: async ({ location }) => {
    const listing = await listMembers()
    if (listing.status === 'unauthorized') {
      throw redirect({ href: signInPath(location.href) })
    }
    return listing.members
  },
  head: () => ({ meta: [{ title: 'Members | The Strattyverse' }] }),
  component: MembersPage,
})

function MembersPage() {
  const members = Route.useLoaderData()
  return (
    <main className="min-h-screen px-6 pb-24 pt-32">
      <div className="mx-auto max-w-3xl">
        <Link
          to="/play"
          className="mb-8 inline-flex items-center gap-2 text-sm text-muted-foreground transition-colors hover:text-foreground"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to Play
        </Link>
        <h1 className="mb-2 text-4xl font-bold tracking-tight">Members</h1>
        <p className="mb-8 text-muted-foreground">
          Everyone in the Strattyverse, newest first.
        </p>
        <MembersList members={members} />
      </div>
    </main>
  )
}
