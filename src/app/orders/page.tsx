import { redirect } from "next/navigation"

import { StoreOrdersPage } from "~/app/_components/store-orders-page"
import { auth } from "~/server/auth"

export default async function OrdersPage() {
  const session = await auth()
  if (!session?.user) {
    redirect("/login?callbackUrl=/orders")
  }
  if (!session.user.isStore) {
    redirect("/")
  }

  return <StoreOrdersPage />
}
