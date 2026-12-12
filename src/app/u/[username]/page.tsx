import { notFound } from "next/navigation"

import { ExplorerPublicProfile } from "~/app/_components/explorer-public-profile"
import { api } from "~/trpc/server"

export default async function ExplorerPublicPage({
  params,
}: {
  params: Promise<{ username: string }>
}) {
  const { username } = await params
  const profile = await api.user.byUsername({ username })

  if (!profile) {
    notFound()
  }

  return <ExplorerPublicProfile profile={profile} />
}
