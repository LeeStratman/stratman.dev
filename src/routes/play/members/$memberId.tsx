import {
  createFileRoute,
  Link,
  notFound,
  redirect,
} from '@tanstack/react-router'
import { ArrowLeft } from 'lucide-react'
import { MemberProfileView } from '@/components/member-profile-view'
import { hexclaveClientApp, signInPath } from '@/lib/hexclave-client'
import { getMemberProfile } from '@/lib/members.functions'

export const Route = createFileRoute('/play/members/$memberId')({
  loader: async ({ params, location }) => {
    const lookup = await getMemberProfile({
      data: { memberId: params.memberId },
    })
    if (lookup.status === 'unauthorized') {
      throw redirect({ href: signInPath(location.href) })
    }
    if (lookup.status === 'not-found') throw notFound()
    return lookup
  },
  head: ({ loaderData }) => ({
    meta: loaderData
      ? [{ title: `${loaderData.profile.identity.name} | The Strattyverse` }]
      : [],
  }),
  component: MemberPage,
})

function openAccountSettings() {
  void hexclaveClientApp.redirectToAccountSettings().catch((error: unknown) => {
    console.error("Couldn't open account settings", error)
  })
}

function MemberPage() {
  const { profile, isYou } = Route.useLoaderData()
  return (
    <main className="min-h-screen px-6 pb-24 pt-32">
      <div className="mx-auto max-w-3xl">
        <Link
          to="/play/members"
          className="mb-8 inline-flex items-center gap-2 text-sm text-muted-foreground transition-colors hover:text-foreground"
        >
          <ArrowLeft className="h-4 w-4" />
          All members
        </Link>
        <MemberProfileView
          profile={profile}
          isYou={isYou}
          onEdit={openAccountSettings}
        />
      </div>
    </main>
  )
}
