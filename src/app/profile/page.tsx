import { notFound, redirect } from "next/navigation"

import { StoreProfile } from "~/app/_components/store-profile"
import { auth } from "~/server/auth"
import { db } from "~/server/db"
import { ensureOwnedStore } from "~/server/owned-store"
import { api } from "~/trpc/server"

export default async function ProfilePage() {
  const session = await auth()
  if (!session?.user) {
    redirect("/login?callbackUrl=/profile")
  }

  const [mine, account] = await Promise.all([
    ensureOwnedStore(session.user),
    db.user.findUnique({
      where: { id: session.user.id },
      select: { username: true, isStore: true, points: true },
    }),
  ])
  const isStore = account?.isStore ?? session.user.isStore
  const [store, mixes] = await Promise.all([
    api.store.bySlug({ slug: mine.slug }),
    // Store accounts: every mix on the owned store (incl. guest-authored).
    // Explorers: mixes they authored for any store (payout stays with that store).
    api.mix.mine(),
  ])
  if (!store) {
    notFound()
  }

  return (
    <StoreProfile
      store={store}
      mixes={isStore ? store.mixes : mixes}
      user={{
        ...session.user,
        username: account?.username ?? null,
        isStore,
      }}
      points={account?.points ?? 0}
      own
    />
  )
}
