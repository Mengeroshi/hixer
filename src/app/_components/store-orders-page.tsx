"use client"

import Image from "next/image"
import Link from "next/link"
import { useEffect, useState } from "react"
import { ArrowLeft } from "lucide-react"

import { formSectionClass, notify } from "~/app/_components/start-shared"
import { Badge } from "~/components/ui/badge"
import { Button, buttonVariants } from "~/components/ui/button"
import { Empty, EmptyTitle } from "~/components/ui/empty"
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from "~/components/ui/sheet"
import { Slider } from "~/components/ui/slider"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "~/components/ui/tabs"
import { ToggleGroup, ToggleGroupItem } from "~/components/ui/toggle-group"
import { formatMoney, parsePrice } from "~/lib/cart"
import {
  formatReadyCountdown,
  storeKitchenLabel,
  type KitchenStatus,
} from "~/lib/kitchen"
import { api } from "~/trpc/react"

type QueueItem = {
  slug: string
  name: string
  price: string
  quantity: number
  image: string
  variant?: string
  extras?: string[]
}

type QueueOrder = {
  id: string
  buyerName: string
  amount: number
  kitchenStatus: string
  estimatedReadyAt: Date | string | null
  paidAt: Date | string | null
  items: QueueItem[]
}

const stepperClass =
  "bg-surface-5! text-foreground shadow-shadow data-pressed:translate-x-boxShadowX data-pressed:translate-y-boxShadowY data-pressed:bg-surface-2! data-pressed:shadow-none aria-pressed:translate-x-boxShadowX aria-pressed:translate-y-boxShadowY aria-pressed:bg-surface-2! aria-pressed:shadow-none"

const STEPPER: KitchenStatus[] = ["RECEIVED", "PREPARING", "READY"]

function lineTotal(price: string, quantity: number) {
  return parsePrice(price) * quantity
}

function productCount(items: QueueItem[]) {
  return items.reduce((total, item) => total + item.quantity, 0)
}

function useNow(intervalMs = 1000) {
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), intervalMs)
    return () => window.clearInterval(id)
  }, [intervalMs])
  return now
}

function OrderLineList({ items }: { items: QueueItem[] }) {
  return (
    <ul className="space-y-3">
      {items.map((item, index) => (
        <li
          key={`${item.slug}-${item.variant ?? ""}-${(item.extras ?? []).join(",")}-${index}`}
          className={`flex gap-3 rounded-2xl border-2 border-border p-3 ${formSectionClass(index)}`}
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
              <span className="grid size-full place-items-center bg-surface-5 text-xs font-heading">
                {item.name.slice(0, 1)}
              </span>
            )}
          </div>
          <div className="min-w-0 flex-1">
            <p className="truncate font-heading">{item.name}</p>
            {item.variant ? (
              <p className="mt-1 text-xs">
                <span className="text-foreground/60">Variante </span>
                <span className="font-heading">{item.variant}</span>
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
            <div className="mt-1 flex items-center justify-between gap-2">
              <p className="text-sm font-heading">
                {formatMoney(lineTotal(item.price, item.quantity))}
              </p>
              <p className="text-xs font-heading">×{item.quantity}</p>
            </div>
          </div>
        </li>
      ))}
    </ul>
  )
}

function KitchenStepper({
  value,
  disabled,
  onSelect,
}: {
  value: KitchenStatus
  disabled?: boolean
  onSelect: (next: KitchenStatus) => void
}) {
  return (
    <ToggleGroup
      value={[value]}
      disabled={disabled}
      onValueChange={(next) => {
        const picked = next[0]
        if (!picked || picked === value) {
          return
        }
        onSelect(picked as KitchenStatus)
      }}
      className="flex w-full flex-wrap gap-2"
    >
      {STEPPER.map((status) => (
        <ToggleGroupItem
          key={status}
          value={status}
          className={`h-auto flex-1 px-2 py-2 text-xs ${stepperClass}`}
        >
          {storeKitchenLabel(status)}
        </ToggleGroupItem>
      ))}
    </ToggleGroup>
  )
}

export function StoreOrdersPage() {
  const utils = api.useUtils()
  const now = useNow()
  const queue = api.checkout.kitchenQueue.useQuery(undefined, {
    refetchInterval: 30_000,
    refetchIntervalInBackground: false,
  })

  const [tab, setTab] = useState<"received" | "preparing" | "ready">(
    "received",
  )
  const [estimateOrder, setEstimateOrder] = useState<QueueOrder | null>(null)
  const [estimateMinutes, setEstimateMinutes] = useState<number | null>(null)
  const [addTimeOrder, setAddTimeOrder] = useState<QueueOrder | null>(null)
  const [detailsOrder, setDetailsOrder] = useState<QueueOrder | null>(null)
  const [readyOrder, setReadyOrder] = useState<QueueOrder | null>(null)

  const updateKitchen = api.checkout.updateKitchen.useMutation({
    onSuccess() {
      void utils.checkout.kitchenQueue.invalidate()
      void utils.checkout.mySales.invalidate()
      void utils.checkout.activeOrders.invalidate()
    },
    onError(error) {
      notify("error", error.message)
    },
  })

  const orders = (queue.data ?? []) as QueueOrder[]
  const received = orders.filter((order) => order.kitchenStatus === "RECEIVED")
  const preparing = orders.filter(
    (order) => order.kitchenStatus === "PREPARING",
  )
  const ready = orders.filter(
    (order) =>
      order.kitchenStatus === "READY" || order.kitchenStatus === "DELIVERED",
  )

  function handleStepper(order: QueueOrder, next: KitchenStatus) {
    if (next === "PREPARING") {
      setEstimateMinutes(null)
      setEstimateOrder(order)
      return
    }
    if (next === "READY") {
      if (order.kitchenStatus === "RECEIVED") {
        notify("error", "Pasa el pedido a preparación primero.")
        return
      }
      if (order.kitchenStatus === "DELIVERED") {
        notify("error", "El pedido ya fue entregado.")
        return
      }
      setReadyOrder(order)
      return
    }
    if (next === "DELIVERED") {
      if (order.kitchenStatus !== "READY") {
        notify("error", "Marca el pedido como listo primero.")
        return
      }
      updateKitchen.mutate({
        orderId: order.id,
        kitchenStatus: "DELIVERED",
      })
      return
    }
    if (next === "RECEIVED") {
      updateKitchen.mutate({
        orderId: order.id,
        kitchenStatus: "RECEIVED",
        estimatedReadyAt: null,
      })
    }
  }

  function confirmEstimate() {
    if (!estimateOrder || estimateMinutes == null || estimateMinutes <= 0) {
      return
    }
    updateKitchen.mutate(
      {
        orderId: estimateOrder.id,
        kitchenStatus: "PREPARING",
        estimatedReadyAt: new Date(Date.now() + estimateMinutes * 60_000),
      },
      {
        onSuccess() {
          setEstimateOrder(null)
          setEstimateMinutes(null)
          setTab("preparing")
        },
      },
    )
  }

  function addMinutes(minutes: number) {
    if (!addTimeOrder) {
      return
    }
    const base = addTimeOrder.estimatedReadyAt
      ? new Date(addTimeOrder.estimatedReadyAt).getTime()
      : Date.now()
    const from = Number.isNaN(base) || base < Date.now() ? Date.now() : base
    updateKitchen.mutate(
      {
        orderId: addTimeOrder.id,
        estimatedReadyAt: new Date(from + minutes * 60_000),
      },
      {
        onSuccess() {
          setAddTimeOrder(null)
        },
      },
    )
  }

  function confirmReady() {
    if (!readyOrder) {
      return
    }
    updateKitchen.mutate(
      {
        orderId: readyOrder.id,
        kitchenStatus: "READY",
      },
      {
        onSuccess() {
          setReadyOrder(null)
          setTab("ready")
        },
      },
    )
  }

  return (
    <div className="bg-secondary-background min-h-dvh text-foreground">
      <div className="relative mx-auto flex h-dvh w-full max-w-[430px] flex-col bg-surface-3">
        <header className="border-border bg-surface-4 flex items-center gap-3 border-b-2 px-4 py-4">
          <Link
            href="/profile"
            aria-label="Back"
            className={buttonVariants({
              size: "icon",
              variant: "neutral",
              className: "bg-surface-5!",
            })}
          >
            <ArrowLeft />
          </Link>
          <h1 className="font-heading text-lg">Cocina</h1>
        </header>

        <Tabs
          value={tab}
          onValueChange={(value: string) => {
            if (
              value === "received" ||
              value === "preparing" ||
              value === "ready"
            ) {
              setTab(value)
            }
          }}
          className="flex min-h-0 flex-1 flex-col"
        >
          <div className="px-4 pt-4">
            <TabsList className="bg-surface-5! grid h-auto w-full grid-cols-3 gap-1 p-1">
              <TabsTrigger
                value="received"
                className="h-auto flex-col gap-1 px-1 py-2 text-[0.65rem] leading-tight sm:text-xs"
              >
                Pendientes
                <Badge variant="neutral" className="bg-surface-1!">
                  {received.length}
                </Badge>
              </TabsTrigger>
              <TabsTrigger
                value="preparing"
                className="h-auto flex-col gap-1 px-1 py-2 text-[0.65rem] leading-tight sm:text-xs"
              >
                En preparación
                <Badge variant="neutral" className="bg-surface-2!">
                  {preparing.length}
                </Badge>
              </TabsTrigger>
              <TabsTrigger
                value="ready"
                className="h-auto flex-col gap-1 px-1 py-2 text-[0.65rem] leading-tight sm:text-xs"
              >
                Orden lista
                <Badge variant="neutral" className="bg-surface-3!">
                  {ready.length}
                </Badge>
              </TabsTrigger>
            </TabsList>
          </div>

          <TabsContent
            value="received"
            className="min-h-0 flex-1 overflow-y-auto px-4 py-4"
          >
            {received.length === 0 ? (
              <Empty className="bg-surface-5!">
                <EmptyTitle>No hay pedidos</EmptyTitle>
              </Empty>
            ) : (
              <ul className="space-y-4">
                {received.map((order, index) => (
                  <li
                    key={order.id}
                    className={`space-y-3 rounded-2xl border-2 border-border p-4 shadow-shadow ${formSectionClass(index)}`}
                  >
                    <p className="font-heading">{order.buyerName}</p>
                    <KitchenStepper
                      value="RECEIVED"
                      disabled={updateKitchen.isPending}
                      onSelect={(next) => handleStepper(order, next)}
                    />
                    <Button
                      type="button"
                      variant="neutral"
                      className="bg-surface-5! h-11 w-full"
                      onClick={() => setDetailsOrder(order)}
                    >
                      Ver detalles del pedido
                    </Button>
                  </li>
                ))}
              </ul>
            )}
          </TabsContent>

          <TabsContent
            value="preparing"
            className="min-h-0 flex-1 overflow-y-auto px-4 py-4"
          >
            {preparing.length === 0 ? (
              <Empty className="bg-surface-5!">
                <EmptyTitle>No hay pedidos</EmptyTitle>
              </Empty>
            ) : (
              <ul className="space-y-4">
                {preparing.map((order, index) => (
                  <li
                    key={order.id}
                    className={`space-y-3 rounded-2xl border-2 border-border p-4 shadow-shadow ${formSectionClass(index)}`}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <p className="font-heading">{order.buyerName}</p>
                      <p className="shrink-0 font-heading">
                        {formatMoney(order.amount)}
                      </p>
                    </div>
                    <p className="text-sm font-heading">
                      {formatReadyCountdown(order.estimatedReadyAt, now)}
                    </p>
                    <KitchenStepper
                      value="PREPARING"
                      disabled={updateKitchen.isPending}
                      onSelect={(next) => handleStepper(order, next)}
                    />
                    <div className="flex flex-col gap-2">
                      <Button
                        type="button"
                        variant="neutral"
                        className="bg-surface-5! h-11 w-full"
                        onClick={() => setAddTimeOrder(order)}
                      >
                        Agregar más tiempo
                      </Button>
                      <Button
                        type="button"
                        variant="neutral"
                        className="bg-surface-4! h-11 w-full"
                        onClick={() => setDetailsOrder(order)}
                      >
                        Ver detalles del pedido
                      </Button>
                      <Button
                        type="button"
                        className="bg-surface-2! h-11 w-full"
                        onClick={() => setReadyOrder(order)}
                      >
                        Orden lista
                      </Button>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </TabsContent>

          <TabsContent
            value="ready"
            className="min-h-0 flex-1 overflow-y-auto px-4 py-4"
          >
            {ready.length === 0 ? (
              <Empty className="bg-surface-5!">
                <EmptyTitle>No hay pedidos</EmptyTitle>
              </Empty>
            ) : (
              <ul className="space-y-4">
                {ready.map((order, index) => {
                  const delivered = order.kitchenStatus === "DELIVERED"
                  const products = productCount(order.items)
                  return (
                    <li
                      key={order.id}
                      className={`space-y-3 rounded-2xl border-2 border-border p-4 shadow-shadow ${formSectionClass(index)}`}
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <p className="font-heading">{order.buyerName}</p>
                          <div className="mt-1 flex flex-wrap items-center gap-2">
                            {delivered ? (
                              <Badge
                                variant="neutral"
                                className="bg-surface-2!"
                              >
                                {storeKitchenLabel("DELIVERED")}
                              </Badge>
                            ) : null}
                            <Badge
                              variant="neutral"
                              className="bg-surface-5!"
                            >
                              {products}{" "}
                              {products === 1 ? "producto" : "productos"}
                            </Badge>
                          </div>
                        </div>
                        <p className="shrink-0 font-heading">
                          {formatMoney(order.amount)}
                        </p>
                      </div>
                      {delivered ? null : (
                        <KitchenStepper
                          value="READY"
                          disabled={updateKitchen.isPending}
                          onSelect={(next) => handleStepper(order, next)}
                        />
                      )}
                      <div className="flex flex-col gap-2">
                        <Button
                          type="button"
                          variant="neutral"
                          className="bg-surface-5! h-11 w-full"
                          onClick={() => setDetailsOrder(order)}
                        >
                          Ver detalles del pedido
                        </Button>
                        {delivered ? null : (
                          <Button
                            type="button"
                            className="bg-surface-2! h-11 w-full"
                            disabled={updateKitchen.isPending}
                            onClick={() => handleStepper(order, "DELIVERED")}
                          >
                            Orden entregada
                          </Button>
                        )}
                      </div>
                    </li>
                  )
                })}
              </ul>
            )}
          </TabsContent>
        </Tabs>
      </div>

      <Sheet
        open={Boolean(estimateOrder)}
        disablePointerDismissal
        onOpenChange={(open) => {
          if (!open) {
            return
          }
        }}
      >
        <SheetContent
          side="bottom"
          showCloseButton={false}
          className="mx-auto max-h-[85dvh] w-full max-w-[430px] gap-0 overflow-y-auto rounded-t-2xl border-x-2 border-t-2 p-0"
        >
          <SheetHeader className="border-b-2 border-border">
            <SheetTitle>Tiempo aproximado</SheetTitle>
            <SheetDescription>
              Elige cuánto falta para {estimateOrder?.buyerName ?? "el pedido"}.
            </SheetDescription>
          </SheetHeader>
          <div className="space-y-5 px-4 py-5">
            <p className="text-center font-heading text-2xl">
              {estimateMinutes == null ? "—" : `${estimateMinutes} min`}
            </p>
            <Slider
              min={1}
              max={90}
              step={1}
              value={estimateMinutes ?? 15}
              onValueChange={(value: number | readonly number[]) => {
                const next = typeof value === "number" ? value : value[0]
                if (typeof next === "number") {
                  setEstimateMinutes(next)
                }
              }}
              className="[&_[data-slot=slider-range]]:bg-surface-1!"
              aria-label="Minutos"
            />
            <div className="grid grid-cols-3 gap-2">
              {[10, 20, 30].map((minutes) => (
                <Button
                  key={minutes}
                  type="button"
                  variant="neutral"
                  className="bg-surface-5!"
                  onClick={() => setEstimateMinutes(minutes)}
                >
                  {minutes} min
                </Button>
              ))}
            </div>
          </div>
          <SheetFooter className="border-t-2 border-border">
            <Button
              type="button"
              className="bg-surface-2! h-12 w-full"
              disabled={
                estimateMinutes == null ||
                estimateMinutes <= 0 ||
                updateKitchen.isPending
              }
              onClick={confirmEstimate}
            >
              Confirmar preparación
            </Button>
          </SheetFooter>
        </SheetContent>
      </Sheet>

      <Sheet
        open={Boolean(addTimeOrder)}
        onOpenChange={(open) => {
          if (!open) {
            setAddTimeOrder(null)
          }
        }}
      >
        <SheetContent
          side="bottom"
          className="mx-auto max-h-[85dvh] w-full max-w-[430px] gap-0 overflow-y-auto rounded-t-2xl border-x-2 border-t-2 p-0"
        >
          <SheetHeader className="border-b-2 border-border">
            <SheetTitle>Agregar más tiempo</SheetTitle>
            <SheetDescription>
              Suma minutos al estimado de {addTimeOrder?.buyerName ?? "el pedido"}.
            </SheetDescription>
          </SheetHeader>
          <div className="grid grid-cols-3 gap-2 px-4 py-5">
            {[5, 10, 15].map((minutes) => (
              <Button
                key={minutes}
                type="button"
                variant="neutral"
                className="bg-surface-5! h-12"
                disabled={updateKitchen.isPending}
                onClick={() => addMinutes(minutes)}
              >
                +{minutes} min
              </Button>
            ))}
          </div>
        </SheetContent>
      </Sheet>

      <Sheet
        open={Boolean(detailsOrder)}
        onOpenChange={(open) => {
          if (!open) {
            setDetailsOrder(null)
          }
        }}
      >
        <SheetContent
          side="bottom"
          className="mx-auto max-h-[85dvh] w-full max-w-[430px] gap-0 overflow-y-auto rounded-t-2xl border-x-2 border-t-2 p-0"
        >
          <SheetHeader className="border-b-2 border-border">
            <SheetTitle>Detalles del pedido</SheetTitle>
            <SheetDescription>
              {detailsOrder?.buyerName ?? "Pedido"}
            </SheetDescription>
          </SheetHeader>
          <div className="px-4 py-4">
            {detailsOrder ? (
              <OrderLineList items={detailsOrder.items} />
            ) : null}
          </div>
        </SheetContent>
      </Sheet>

      <Sheet
        open={Boolean(readyOrder)}
        onOpenChange={(open) => {
          if (!open) {
            setReadyOrder(null)
          }
        }}
      >
        <SheetContent
          side="bottom"
          className="mx-auto max-h-[85dvh] w-full max-w-[430px] gap-0 overflow-y-auto rounded-t-2xl border-x-2 border-t-2 p-0"
        >
          <SheetHeader className="border-b-2 border-border">
            <SheetTitle>Confirmar orden lista</SheetTitle>
            <SheetDescription>
              {readyOrder?.buyerName ?? "Pedido"} ·{" "}
              {readyOrder ? formatMoney(readyOrder.amount) : null}
            </SheetDescription>
          </SheetHeader>
          <div className="px-4 py-4">
            {readyOrder ? <OrderLineList items={readyOrder.items} /> : null}
          </div>
          <SheetFooter className="border-t-2 border-border">
            <Button
              type="button"
              className="bg-surface-2! h-12 w-full"
              disabled={updateKitchen.isPending}
              onClick={confirmReady}
            >
              Confirmar orden lista
            </Button>
          </SheetFooter>
        </SheetContent>
      </Sheet>
    </div>
  )
}
