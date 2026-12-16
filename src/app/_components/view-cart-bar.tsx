"use client"

import Link from "next/link"
import { usePathname } from "next/navigation"
import { useEffect, useState } from "react"
import { ShoppingCart, Timer } from "lucide-react"

import {
  formatMoney,
  listStoreCarts,
  parsePrice,
  subscribeCarts,
  type StoreCart,
} from "~/lib/cart"
import {
  formatReadyCountdown,
  kitchenPulseClass,
  kitchenStatusLabel,
} from "~/lib/kitchen"
import { api } from "~/trpc/react"

function cartsSummary(carts: StoreCart[]) {
  let count = 0
  let total = 0
  for (const cart of carts) {
    for (const item of cart.items) {
      count += item.quantity
      total += parsePrice(item.price) * item.quantity
    }
  }
  return { count, total }
}

function hasBottomNav(pathname: string) {
  return (
    pathname === "/" ||
    pathname === "/profile" ||
    pathname === "/search" ||
    pathname.startsWith("/u/") ||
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
  const onForm =
    pathname === "/mixes/new" ||
    pathname === "/edit-profile" ||
    pathname === "/start" ||
    /^\/mixes\/[^/]+\/edit$/.test(pathname)
  return (
    pathname === "/cart" ||
    pathname === "/home" ||
    pathname === "/login" ||
    pathname.startsWith("/payment/") ||
    pathname.startsWith("/operation-success/") ||
    pathname.startsWith("/split/") ||
    (pathname.startsWith("/stores/") && pathname.endsWith("/cart")) ||
    onForm
  )
}

export function ViewCartBar({ signedIn = false }: { signedIn?: boolean }) {
  const pathname = usePathname()
  const [carts, setCarts] = useState<StoreCart[]>([])
  const [now, setNow] = useState(() => Date.now())

  const activeOrders = api.checkout.activeOrders.useQuery(undefined, {
    enabled: signedIn,
    retry: false,
    refetchInterval: signedIn ? 30_000 : false,
    refetchIntervalInBackground: false,
  })

  useEffect(() => {
    const sync = () => setCarts(listStoreCarts())
    sync()
    return subscribeCarts(sync)
  }, [])

  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), 1000)
    return () => window.clearInterval(id)
  }, [])

  if (shouldHideBar(pathname)) {
    return null
  }

  const orders = activeOrders.data ?? []
  const activeOrder = orders[0]
  const { count, total } = cartsSummary(carts)
  const bottomClass = barBottomClass(pathname)

  if (activeOrder) {
    return (
      <div
        className={`pointer-events-none fixed inset-x-0 z-40 flex justify-center px-4 ${bottomClass}`}
      >
        <div className="pointer-events-none flex w-full max-w-[430px] justify-center px-4">
          <Link
            href="/cart?tab=orders"
            className={`pointer-events-auto inline-flex h-12 max-w-full items-center justify-center gap-2 rounded-full border-2 border-border px-5 text-sm font-heading text-foreground shadow-shadow ${kitchenPulseClass(activeOrder.kitchenStatus)}`}
          >
            <Timer className="size-4 shrink-0" />
            <span className="truncate">{activeOrder.storeName}</span>
            <span aria-hidden>·</span>
            <span className="shrink-0 truncate">
              {kitchenStatusLabel(activeOrder.kitchenStatus)}
            </span>
            {activeOrder.kitchenStatus === "READY" ? null : (
              <>
                <span aria-hidden>·</span>
                <span className="shrink-0">
                  {formatReadyCountdown(activeOrder.estimatedReadyAt, now)}
                </span>
              </>
            )}
          </Link>
        </div>
      </div>
    )
  }

  if (count === 0) {
    return null
  }

  return (
    <div
      className={`pointer-events-none fixed inset-x-0 z-40 flex justify-center px-4 ${bottomClass}`}
    >
      <div className="pointer-events-none flex w-full max-w-[430px] justify-center px-4">
        <Link
          href="/cart"
          className="pointer-events-auto inline-flex h-12 items-center justify-center gap-2 rounded-full border-2 border-border bg-foreground px-5 text-sm font-heading text-background shadow-shadow"
        >
          <ShoppingCart className="size-4 shrink-0" />
          <span className="truncate">
            {count} {count === 1 ? "item" : "items"}
          </span>
          <span aria-hidden>·</span>
          <span className="shrink-0">{formatMoney(total)}</span>
        </Link>
      </div>
    </div>
  )
}
