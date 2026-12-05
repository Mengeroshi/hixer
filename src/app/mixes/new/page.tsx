import { MixCreate } from "~/app/_components/mix-edit"
import { requireSession } from "~/server/auth/guard"
import { ensureOwnedStore } from "~/server/owned-store"
import { api } from "~/trpc/server"

export default async function NewMixPage() {
  const session = await requireSession("/mixes/new")

  if (session.user.isStore) {
    const store = await ensureOwnedStore(session.user)
    return <MixCreate isStore storeName={store.name} />
  }

  const shops = await api.store.listShops()

  return (
    <MixCreate
      isStore={false}
      shops={shops.map((shop) => ({ slug: shop.slug, name: shop.name }))}
    />
  )
}
