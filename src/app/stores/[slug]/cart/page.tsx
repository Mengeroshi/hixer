import { notFound } from "next/navigation"

import { StoreCart } from "~/app/_components/store-cart"
import { auth } from "~/server/auth"
import { api } from "~/trpc/server"

type StoreCartPageProps = {
  params: Promise<{ slug: string }>
}

export default async function StoreCartPage({ params }: StoreCartPageProps) {
  const { slug } = await params
  const [store, session] = await Promise.all([
    api.store.bySlug({ slug }),
    auth(),
  ])

  if (!store) {
    notFound()
  }

  return (
    <StoreCart
      storeSlug={store.slug}
      storeName={store.name}
      storeHandle={store.handle}
      signedIn={Boolean(session?.user)}
    />
  )
}
