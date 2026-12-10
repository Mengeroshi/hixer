"use client"

import Image from "next/image"
import Link from "next/link"
import { useEffect, useMemo, type ReactNode } from "react"
import { ArrowLeft } from "lucide-react"

import { AppBottomNav } from "~/app/_components/app-bottom-nav"
import { formSectionClass } from "~/app/_components/start-shared"
import {
  ReceiptPrinter,
  type ReceiptAmount,
} from "~/components/ui/receipt-printer"
import { Badge } from "~/components/ui/badge"
import { clearStoreCart, formatMoney, parsePrice } from "~/lib/cart"
import { kitchenPulseClass, kitchenStatusLabel } from "~/lib/kitchen"
import { api } from "~/trpc/react"

type OrderLine = {
  slug: string
  name: string
  price: string
  quantity: number
  variant?: string
  extras?: string[]
  image?: string
}

function asOrderItems(value: unknown): OrderLine[] {
  if (!Array.isArray(value)) {
    return []
  }
  return value.flatMap((entry) => {
    if (!entry || typeof entry !== "object") {
      return []
    }
    const item = entry as Partial<OrderLine>
    if (
      typeof item.slug !== "string" ||
      typeof item.name !== "string" ||
      typeof item.price !== "string" ||
      typeof item.quantity !== "number"
    ) {
      return []
    }
    const extras = Array.isArray(item.extras)
      ? item.extras.filter((extra): extra is string => typeof extra === "string")
      : undefined
    return [
      {
        slug: item.slug,
        name: item.name,
        price: item.price,
        quantity: item.quantity,
        variant: typeof item.variant === "string" ? item.variant : undefined,
        extras: extras && extras.length > 0 ? extras : undefined,
        image: typeof item.image === "string" ? item.image : "",
      },
    ]
  })
}

function formatPaidAtMx(value?: Date | string | null) {
  if (!value) {
    return null
  }
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) {
    return null
  }
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: "America/Mexico_City",
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: true,
  }).formatToParts(date)

  const get = (type: Intl.DateTimeFormatPartTypes) =>
    parts.find((part) => part.type === type)?.value ?? ""

  const day = get("day")
  const month = get("month")
  const year = get("year")
  const hour = get("hour")
  const minute = get("minute")
  const dayPeriod = get("dayPeriod")

  return `${day}/${month}/${year}, ${hour}:${minute} ${dayPeriod}`
}

function storeHandleDisplay(handle: string | null | undefined) {
  if (!handle) return null
  return handle.startsWith("@") ? handle : `@${handle}`
}

export function OperationSuccessBody({
  orderId,
  className,
}: {
  orderId: string
  className?: string
}) {
  const orderQuery = api.checkout.getOrderById.useQuery(
    { orderId },
    {
      refetchInterval: 30_000,
      refetchIntervalInBackground: false,
    },
  )

  const order = orderQuery.data
  const orderItems = asOrderItems(order?.items)

  useEffect(() => {
    if (order?.status !== "PAID" || !order.storeSlug) {
      return
    }
    clearStoreCart(order.storeSlug)
  }, [order?.status, order?.storeSlug])

  const receipt = useMemo(() => {
    if (!order) {
      return null
    }

    const items: ReceiptAmount[] = [
      {
        label:
          orderItems.length === 1
            ? "1 producto"
            : `${orderItems.length || 1} productos`,
        amount: order.amount,
      },
    ]

    const paidAt = formatPaidAtMx(order.paidAt)
    const handle = storeHandleDisplay(order.storeHandle)
    const details: ReactNode[] = [handle, paidAt].filter(Boolean) as ReactNode[]

    for (const tx of order.transactions) {
      const lines = [
        tx.peyTransactionId ? `Tx ${tx.peyTransactionId}` : null,
        tx.numRef ? `Ref ${tx.numRef}` : null,
        tx.payerLabel,
      ].filter(Boolean)
      if (lines.length > 0) {
        details.push(lines.join(" · "))
      }
    }

    return {
      orderId: `#${order.id.slice(-6).toUpperCase()}`,
      merchant: order.storeName || "Hixy",
      details,
      items,
      charges: [] as ReceiptAmount[],
      thankYou: "Paid ✦ Gracias",
      currency: order.currency || "MXN",
    }
  }, [order, orderItems])

  const loading = orderQuery.isLoading && !orderQuery.data
  const forbidden = orderQuery.error?.data?.code === "FORBIDDEN"
  const missing = orderQuery.isSuccess && orderQuery.data === null

  return (
    <div className={className}>
      {loading ? (
        <div className="mt-4 rounded-2xl border-2 border-border bg-surface-5 p-6 text-center shadow-shadow">
          <p className="font-heading">Cargando ticket…</p>
        </div>
      ) : null}

      {forbidden || missing || (orderQuery.isError && !forbidden) ? (
        <div className="mt-4 rounded-2xl border-2 border-border bg-surface-5 p-6 text-center shadow-shadow">
          <p className="font-heading">No se encontró la operación.</p>
        </div>
      ) : null}

      {receipt && order ? (
        <div className="mt-4 flex flex-col items-center gap-4 pb-4">
          {orderItems.length > 0 ? (
            <ul className="w-full max-w-sm space-y-3">
              {orderItems.map((item, index) => {
                const lineTotal = parsePrice(item.price) * item.quantity
                return (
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
                        <span className="grid size-full place-items-center text-xs font-heading">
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
                      <div className="mt-2 flex items-center justify-between gap-2">
                        <p className="text-sm font-heading">
                          {formatMoney(lineTotal)}
                        </p>
                        <p className="text-sm font-heading">×{item.quantity}</p>
                      </div>
                    </div>
                  </li>
                )
              })}
            </ul>
          ) : null}

          <ReceiptPrinter
            autoPrint
            title="Ticket"
            orderId={receipt.orderId}
            merchant={receipt.merchant}
            details={receipt.details}
            items={receipt.items}
            charges={receipt.charges}
            thankYou={receipt.thankYou}
            currency={receipt.currency}
            locale="es-MX"
          />

          <div className="mt-2 flex w-full max-w-sm flex-col items-center gap-2">
            <Badge
              className={`h-auto px-4 py-2 text-sm ${kitchenPulseClass(order.kitchenStatus)}`}
            >
              {kitchenStatusLabel(order.kitchenStatus)}
            </Badge>
          </div>
        </div>
      ) : null}
    </div>
  )
}

export function OperationSuccess({ orderId }: { orderId: string }) {
  return (
    <div className="bg-secondary-background min-h-dvh text-foreground">
      <div className="relative mx-auto flex h-dvh w-full max-w-[430px] flex-col bg-surface-5">
        <div className="flex-1 overflow-y-auto px-4 pb-28">
          <header className="border-border bg-surface-2 -mx-4 flex items-center gap-3 border-b-2 px-4 py-4">
            <Link
              href="/"
              aria-label="Volver"
              className="grid size-10 place-items-center rounded-full border-2 border-border bg-surface-3 shadow-shadow"
            >
              <ArrowLeft className="size-4" />
            </Link>
            <div>
              <p className="font-heading text-lg">Operación Exitosa</p>
            </div>
          </header>

          <OperationSuccessBody orderId={orderId} />
        </div>

        <div className="relative z-30 mx-4 mb-4">
          <AppBottomNav />
        </div>
      </div>
    </div>
  )
}
