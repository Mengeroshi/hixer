"use client"

import Image from "next/image"
import Link from "next/link"
import { useRouter, useSearchParams } from "next/navigation"
import { useEffect, useState } from "react"
import { ArrowLeft, Minus, Plus, Trash2 } from "lucide-react"

import { OperationSuccessBody } from "~/app/_components/operation-success"
import { ProceedToPaySheet } from "~/app/_components/proceed-to-pay-sheet"
import { formSectionClass } from "~/app/_components/start-shared"
import { Button } from "~/components/ui/button"
import { Empty, EmptyTitle } from "~/components/ui/empty"
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
} from "~/components/ui/sheet"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "~/components/ui/tabs"
import {
  formatMoney,
  listStoreCarts,
  parsePrice,
  setStoreCartItemQuantity,
  subscribeCarts,
  type StoreCart,
} from "~/lib/cart"
import {
  formatReadyCountdown,
  kitchenPulseClass,
  kitchenStatusLabel,
} from "~/lib/kitchen"
import { api } from "~/trpc/react"

function cartLineTotal(price: string, quantity: number) {
  return parsePrice(price) * quantity
}

function storeCartTotal(cart: StoreCart) {
  return cart.items.reduce(
    (total, item) => total + cartLineTotal(item.price, item.quantity),
    0,
  )
}

function useNow(intervalMs = 1000) {
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), intervalMs)
    return () => window.clearInterval(id)
  }, [intervalMs])
  return now
}

export function CartOrdersPage({ signedIn }: { signedIn: boolean }) {
  const router = useRouter()
  const searchParams = useSearchParams()
  const initialTab =
    searchParams.get("tab") === "orders" ? "orders" : "cart"
  const [tab, setTab] = useState<"cart" | "orders">(initialTab)
  const [carts, setCarts] = useState<StoreCart[]>([])
  const [receiptId, setReceiptId] = useState<string | null>(null)
  const [payStoreSlug, setPayStoreSlug] = useState<string | null>(null)
  const now = useNow()

  function openPay(storeSlug: string) {
    if (!signedIn) {
      router.push(`/login?callbackUrl=${encodeURIComponent("/cart")}`)
      return
    }
    setPayStoreSlug(storeSlug)
  }

  const activeOrders = api.checkout.activeOrders.useQuery(undefined, {
    enabled: signedIn,
    refetchInterval: signedIn ? 30_000 : false,
    refetchIntervalInBackground: false,
  })

  useEffect(() => {
    const sync = () => setCarts(listStoreCarts())
    sync()
    return subscribeCarts(sync)
  }, [])

  useEffect(() => {
    if (searchParams.get("tab") === "orders" && signedIn) {
      setTab("orders")
    }
  }, [searchParams, signedIn])

  const orders = activeOrders.data ?? []
  const showOrdersTab = signedIn && orders.length > 0
  const activeTab = showOrdersTab ? tab : "cart"
  const singleStore = carts.length === 1 ? (carts[0] ?? null) : null

  return (
    <div className="bg-secondary-background min-h-dvh text-foreground">
      <div className="relative mx-auto flex h-dvh w-full max-w-[430px] flex-col bg-surface-3">
        <header className="border-border bg-surface-4 flex items-center gap-3 border-b-2 px-4 py-4">
          <Link
            href="/"
            aria-label="Back"
            className="grid size-10 place-items-center rounded-full border-2 border-border bg-surface-5 shadow-shadow"
          >
            <ArrowLeft className="size-4" />
          </Link>
          <p className="text-sm font-heading">Carrito</p>
        </header>

        <div className="flex min-h-0 flex-1 flex-col overflow-hidden">
          {showOrdersTab ? (
            <Tabs
              value={activeTab}
              onValueChange={(value) => {
                const next = String(value)
                if (next === "cart" || next === "orders") {
                  setTab(next)
                }
              }}
              className="flex min-h-0 flex-1 flex-col"
            >
              <div className="px-4 pt-4">
                <TabsList className="w-full bg-surface-5!">
                  <TabsTrigger
                    value="cart"
                    className="flex-1 data-active:bg-surface-2!"
                  >
                    Carrito
                  </TabsTrigger>
                  <TabsTrigger
                    value="orders"
                    className="flex-1 data-active:bg-surface-2!"
                  >
                    Pedidos en curso
                  </TabsTrigger>
                </TabsList>
              </div>
              <TabsContent
                value="cart"
                className="mt-0 flex min-h-0 flex-1 flex-col overflow-hidden"
              >
                <CartPanels
                  carts={carts}
                  singleStore={singleStore}
                  onChange={() => setCarts(listStoreCarts())}
                  onPay={openPay}
                />
              </TabsContent>
              <TabsContent
                value="orders"
                className="mt-0 min-h-0 flex-1 overflow-y-auto px-4 py-4"
              >
                <OrdersList
                  orders={orders}
                  now={now}
                  onOpen={(id) => setReceiptId(id)}
                />
              </TabsContent>
            </Tabs>
          ) : (
            <CartPanels
              carts={carts}
              singleStore={singleStore}
              onChange={() => setCarts(listStoreCarts())}
              onPay={openPay}
            />
          )}
        </div>
      </div>

      <ProceedToPaySheet
        open={Boolean(payStoreSlug)}
        onOpenChange={(open) => {
          if (!open) setPayStoreSlug(null)
        }}
        storeSlug={payStoreSlug ?? ""}
      />

      <Sheet
        open={Boolean(receiptId)}
        onOpenChange={(open) => {
          if (!open) setReceiptId(null)
        }}
      >
        <SheetContent
          side="bottom"
          className="mx-auto max-h-[90dvh] max-w-[430px] overflow-y-auto rounded-t-2xl border-x-2 p-0 shadow-shadow"
        >
          <SheetHeader className="border-border border-b-2 px-4 pt-4 pb-3">
            <SheetTitle>Operación Exitosa</SheetTitle>
          </SheetHeader>
          {receiptId ? (
            <OperationSuccessBody orderId={receiptId} className="px-4 pb-6" />
          ) : null}
        </SheetContent>
      </Sheet>
    </div>
  )
}

function CartPanels({
  carts,
  singleStore,
  onChange,
  onPay,
}: {
  carts: StoreCart[]
  singleStore: StoreCart | null
  onChange: () => void
  onPay: (storeSlug: string) => void
}) {
  if (carts.length === 0) {
    return (
      <div className="flex flex-1 items-center justify-center px-4">
        <Empty className="bg-surface-5!">
          <EmptyTitle>Tu carrito está vacío</EmptyTitle>
        </Empty>
      </div>
    )
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="min-h-0 flex-1 overflow-y-auto px-4 py-4 pb-28">
        <ul className="space-y-6">
          {carts.map((cart, storeIndex) => {
            const total = storeCartTotal(cart)
            return (
              <li key={cart.storeSlug} className="space-y-3">
                <Link
                  href={`/stores/${cart.storeSlug}`}
                  className={`block rounded-xl border-2 border-border px-3 py-2 shadow-shadow ${formSectionClass(storeIndex)}`}
                >
                  <p className="font-heading">{cart.storeName}</p>
                  <p className="text-xs text-foreground/70">
                    @{cart.storeHandle.replace(/^@/, "")}
                  </p>
                </Link>
                <ul className="space-y-3">
                  {cart.items.map((item, index) => {
                    const lineTotal = cartLineTotal(item.price, item.quantity)
                    return (
                      <li
                        key={`${item.slug}-${item.variant ?? ""}-${(item.extras ?? []).join(",")}`}
                        className={`rounded-2xl border-2 border-border p-3 ${formSectionClass(index)}`}
                      >
                        <Link
                          href={`/mixes/${item.slug}`}
                          className="flex gap-3"
                        >
                          <div className="relative size-16 shrink-0 overflow-hidden rounded-xl border-2 border-border bg-surface-5">
                            {item.image ? (
                              <Image
                                src={item.image}
                                alt={item.name}
                                fill
                                sizes="64px"
                                className="object-cover"
                              />
                            ) : (
                              <span className="grid size-full place-items-center text-xs font-heading">
                                {item.name.slice(0, 1)}
                              </span>
                            )}
                          </div>
                          <div className="min-w-0 flex-1">
                            <p className="truncate font-heading">{item.name}</p>
                            {item.variant ? (
                              <p className="mt-1 text-xs">
                                <span className="text-foreground/60">
                                  Variante{" "}
                                </span>
                                <span className="font-heading">
                                  {item.variant}
                                </span>
                              </p>
                            ) : null}
                            {item.extras && item.extras.length > 0 ? (
                              <ul className="mt-1 flex flex-wrap gap-1.5">
                                {item.extras.map((extra, extraIndex) => (
                                  <li
                                    key={extra}
                                    className={`inline-flex w-fit rounded-lg border-2 border-border px-2 py-0.5 text-xs font-heading ${formSectionClass(extraIndex + 1)}`}
                                  >
                                    {extra}
                                  </li>
                                ))}
                              </ul>
                            ) : null}
                            <p className="mt-1 text-sm font-heading">
                              {formatMoney(lineTotal)}
                            </p>
                          </div>
                        </Link>
                        <div className="mt-2 flex items-center gap-2">
                          <Button
                            type="button"
                            size="icon-sm"
                            variant="neutral"
                            aria-label="Decrease quantity"
                            className="bg-surface-5!"
                            onClick={() => {
                              setStoreCartItemQuantity(
                                cart.storeSlug,
                                item,
                                item.quantity - 1,
                              )
                              onChange()
                            }}
                          >
                            {item.quantity <= 1 ? (
                              <Trash2 className="size-3.5" />
                            ) : (
                              <Minus className="size-3.5" />
                            )}
                          </Button>
                          <span className="min-w-6 text-center text-sm font-heading">
                            {item.quantity}
                          </span>
                          <Button
                            type="button"
                            size="icon-sm"
                            variant="neutral"
                            aria-label="Increase quantity"
                            className="bg-surface-5!"
                            onClick={() => {
                              setStoreCartItemQuantity(
                                cart.storeSlug,
                                item,
                                item.quantity + 1,
                              )
                              onChange()
                            }}
                          >
                            <Plus className="size-3.5" />
                          </Button>
                          <Button
                            type="button"
                            size="icon-sm"
                            variant="neutral"
                            aria-label="Remove line"
                            className="bg-surface-4! ml-auto"
                            onClick={() => {
                              setStoreCartItemQuantity(
                                cart.storeSlug,
                                item,
                                0,
                              )
                              onChange()
                            }}
                          >
                            <Trash2 className="size-3.5" />
                          </Button>
                        </div>
                      </li>
                    )
                  })}
                </ul>
                {!singleStore ? (
                  <Button
                    type="button"
                    className="bg-surface-2! h-11 w-full"
                    onClick={() => onPay(cart.storeSlug)}
                  >
                    Proceder al pago · {formatMoney(total)}
                  </Button>
                ) : null}
              </li>
            )
          })}
        </ul>
      </div>

      {singleStore ? (
        <div className="border-border absolute inset-x-0 bottom-0 border-t-2 bg-surface-2 px-4 py-3">
          <Button
            type="button"
            className="h-12 w-full"
            onClick={() => onPay(singleStore.storeSlug)}
          >
            Proceder al pago · {formatMoney(storeCartTotal(singleStore))}
          </Button>
        </div>
      ) : null}
    </div>
  )
}

function OrdersList({
  orders,
  now,
  onOpen,
}: {
  orders: Array<{
    id: string
    peyTransactionId: string | null
    storeName: string
    kitchenStatus: string | null
    estimatedReadyAt: Date | string | null
  }>
  now: number
  onOpen: (orderId: string) => void
}) {
  if (orders.length === 0) {
    return (
      <Empty className="bg-surface-5!">
        <EmptyTitle>Sin pedidos en curso</EmptyTitle>
      </Empty>
    )
  }

  return (
    <ul className="space-y-3">
      {orders.map((order, index) => {
        return (
          <li key={order.id}>
            <button
              type="button"
              onClick={() => onOpen(order.id)}
              className={`flex w-full items-center gap-3 rounded-2xl border-2 border-border p-4 text-left shadow-shadow ${formSectionClass(index)}`}
            >
              <span
                aria-hidden
                className={`size-3 shrink-0 rounded-full border-2 border-border ${kitchenPulseClass(order.kitchenStatus)}`}
              />
              <span className="min-w-0 flex-1">
                <span className="block truncate font-heading">
                  {order.storeName}
                </span>
                <span className="block text-xs text-foreground/70">
                  {kitchenStatusLabel(order.kitchenStatus)}
                </span>
              </span>
              {order.kitchenStatus === "READY" ? null : (
                <span className="shrink-0 text-sm font-heading">
                  {formatReadyCountdown(order.estimatedReadyAt, now)}
                </span>
              )}
            </button>
          </li>
        )
      })}
    </ul>
  )
}
