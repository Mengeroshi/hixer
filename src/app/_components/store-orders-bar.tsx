"use client"

import Link from "next/link"
import { usePathname } from "next/navigation"
import { ChefHat } from "lucide-react"

import { storeQueuePulseClass } from "~/lib/kitchen"
import { api } from "~/trpc/react"

function hasBottomNav(pathname: string) {
  return (
    pathname === "/" ||
    pathname === "/profile" ||
    pathname.startsWith("/payment/") ||
    pathname.startsWith("/operation-success/") ||
    /^\/stores\/[^/]+$/.test(pathname)
  )
}

function hasMixAddCta(pathname: string) {
  return /^\/mixes\/[^/]+$/.test(pathname)
}

function barBottomClass(pathname: string) {
  if (hasBottomNav(pathname)) {
    return "bottom-28"
  }
  if (hasMixAddCta(pathname)) {
    return "bottom-24"
  }
  return "bottom-4"
}

function shouldHideBar(pathname: string) {
  return (
    pathname === "/orders" ||
    pathname === "/home" ||
    pathname === "/login" ||
    pathname === "/start" ||
    pathname === "/edit-profile" ||
    pathname === "/mixes/new" ||
    /^\/mixes\/[^/]+\/edit$/.test(pathname)
  )
}

export function StoreOrdersBar() {
  const pathname = usePathname()
  const queue = api.checkout.kitchenQueue.useQuery(undefined, {
    retry: false,
    refetchInterval: 30_000,
    refetchIntervalInBackground: false,
  })

  if (shouldHideBar(pathname)) {
    return null
  }

  const active = (queue.data ?? []).filter(
    (order) =>
      order.kitchenStatus === "RECEIVED" ||
      order.kitchenStatus === "PREPARING",
  )

  const productCount = active.reduce(
    (total, order) =>
      total + order.items.reduce((sum, item) => sum + item.quantity, 0),
    0,
  )
  const pulse =
    active.length > 0
      ? storeQueuePulseClass(active.map((order) => order.kitchenStatus))
      : "bg-foreground text-background"
  const bottomClass = barBottomClass(pathname)

  return (
    <div
      className={`pointer-events-none fixed inset-x-0 z-40 flex justify-center px-4 ${bottomClass}`}
    >
      <div className="pointer-events-none flex w-full max-w-[430px] justify-center px-4">
        <Link
          href="/orders"
          className={`pointer-events-auto inline-flex h-12 max-w-full items-center justify-center gap-2 rounded-full border-2 border-border px-5 text-sm font-heading shadow-shadow ${pulse} ${active.length > 0 ? "text-foreground" : ""}`}
        >
          <ChefHat className="size-4 shrink-0" />
          {active.length === 0 ? (
            <span className="truncate">Pedidos en curso</span>
          ) : (
            <>
              <span className="truncate">
                {active.length} en preparación / pendientes
              </span>
              <span aria-hidden>·</span>
              <span className="shrink-0">
                {productCount} {productCount === 1 ? "producto" : "productos"}
              </span>
            </>
          )}
        </Link>
      </div>
    </div>
  )
}
