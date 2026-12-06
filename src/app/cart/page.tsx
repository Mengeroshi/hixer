import { Suspense } from "react"

import { CartOrdersPage } from "~/app/_components/cart-orders-page"
import { auth } from "~/server/auth"

export default async function CartPage() {
  const session = await auth()
  return (
    <Suspense
      fallback={
        <div className="bg-secondary-background min-h-dvh text-foreground">
          <div className="mx-auto h-dvh w-full max-w-[430px] bg-surface-3" />
        </div>
      }
    >
      <CartOrdersPage signedIn={Boolean(session?.user)} />
    </Suspense>
  )
}
