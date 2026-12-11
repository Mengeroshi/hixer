import type { Prisma, PrismaClient } from "../../generated/prisma"

import { asExclusive } from "~/lib/mix-pricing"
import { pointsPerUnit } from "~/lib/points"

export type OrderCartItem = {
  slug: string
  name: string
  price: string
  quantity: number
  image?: string
  variant?: string
  extras?: string[]
}

export type PeyTransactionSnapshot = {
  id: string
  status?: string
  amount?: number
  amountBreakdown?: {
    base?: number
    tip?: number
    fee?: number
  }
  currency?: string
  paymentMethod?: string
  payableType?: string
  payableId?: string
  description?: string
  datePaid?: number
  dateCreated?: number
  metadata?: Record<string, unknown> | null
}

function asRecord(value: unknown): Record<string, unknown> | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    return null
  }
  return value as Record<string, unknown>
}

export function parsePeyTransaction(raw: unknown): PeyTransactionSnapshot | null {
  const top = asRecord(raw)
  const nested = asRecord(top?.data)
  const record =
    top && typeof top.id === "string" && top.id
      ? top
      : nested && typeof nested.id === "string" && nested.id
        ? nested
        : null
  if (!record || typeof record.id !== "string") {
    return null
  }
  const id = record.id

  const breakdown = asRecord(record.amountBreakdown)
  const metadata = asRecord(record.metadata)

  return {
    id,
    status: typeof record.status === "string" ? record.status : undefined,
    amount: typeof record.amount === "number" ? record.amount : undefined,
    amountBreakdown: breakdown
      ? {
          base: typeof breakdown.base === "number" ? breakdown.base : undefined,
          tip: typeof breakdown.tip === "number" ? breakdown.tip : undefined,
          fee: typeof breakdown.fee === "number" ? breakdown.fee : undefined,
        }
      : undefined,
    currency: typeof record.currency === "string" ? record.currency : undefined,
    paymentMethod:
      typeof record.paymentMethod === "string"
        ? record.paymentMethod
        : undefined,
    payableType:
      typeof record.payableType === "string" ? record.payableType : undefined,
    payableId:
      typeof record.payableId === "string" ? record.payableId : undefined,
    description:
      typeof record.description === "string" ? record.description : undefined,
    datePaid: typeof record.datePaid === "number" ? record.datePaid : undefined,
    dateCreated:
      typeof record.dateCreated === "number" ? record.dateCreated : undefined,
    metadata,
  }
}

function fromUnix(seconds?: number) {
  if (!seconds) {
    return null
  }
  return new Date(seconds * 1000)
}

function trackingKeyFromMetadata(metadata: Record<string, unknown> | null | undefined) {
  if (!metadata) {
    return null
  }
  return typeof metadata.trackingKey === "string" ? metadata.trackingKey : null
}

type Db = PrismaClient

export type OrderStoreSnapshot = {
  id: string
  slug: string
  name: string
  handle: string
}

export async function createPendingOrder(
  db: Db,
  input: {
    userId: string
    store: OrderStoreSnapshot
    amount: number
    currency?: string
    numRef: string
    description: string
    items: OrderCartItem[]
    payableType?: string
    payableId?: string
    peyTransactionId?: string
    status?: string
    metadata?: Prisma.InputJsonValue
  },
) {
  const status = input.status ?? "PENDING"
  const data = {
    storeSlug: input.store.slug,
    storeName: input.store.name,
    storeHandle: input.store.handle,
    amount: input.amount,
    amountBase: input.amount,
    currency: input.currency ?? "MXN",
    numRef: input.numRef,
    description: input.description,
    items: input.items as Prisma.InputJsonValue,
    payableType: input.payableType,
    payableId: input.payableId,
    peyTransactionId: input.peyTransactionId,
    status,
    metadata: input.metadata,
  }

  // One open checkout per shopper+store+amount. Retries (new QR / push / link)
  // update the same PENDING row instead of stacking unpaid rows.
  if (status === "PENDING" && input.metadata == null) {
    const candidates = await db.order.findMany({
      where: {
        userId: input.userId,
        storeId: input.store.id,
        status: "PENDING",
        amount: input.amount,
      },
      orderBy: { createdAt: "desc" },
      take: 8,
      select: { id: true, metadata: true },
    })
    const existing = candidates.find((row) => {
      if (row.metadata == null) {
        return true
      }
      if (typeof row.metadata !== "object" || Array.isArray(row.metadata)) {
        return false
      }
      const meta = row.metadata as Record<string, unknown>
      return !("split" in meta) && !("roulette" in meta)
    })
    if (existing) {
      return db.order.update({
        where: { id: existing.id },
        data,
      })
    }
  }

  return db.order.create({
    data: {
      userId: input.userId,
      storeId: input.store.id,
      ...data,
    },
  })
}

export async function upsertOrderFromPeyTransaction(
  db: Db,
  input: {
    userId: string
    store: OrderStoreSnapshot
    transaction: PeyTransactionSnapshot
    raw: unknown
    items?: OrderCartItem[]
    numRef?: string | null
  },
) {
  const trackingKey = trackingKeyFromMetadata(input.transaction.metadata)
  const amount =
    input.transaction.amount ??
    input.transaction.amountBreakdown?.base ??
    0
  const status = input.transaction.status ?? "PENDING"
  const paidAt = fromUnix(input.transaction.datePaid)
  const peyCreatedAt = fromUnix(input.transaction.dateCreated)

  const existing = await db.order.findUnique({
    where: { peyTransactionId: input.transaction.id },
  })

  const storeFields = {
    storeId: input.store.id,
    storeSlug: input.store.slug,
    storeName: input.store.name,
    storeHandle: input.store.handle,
  }

  const metadata =
    input.transaction.metadata == null
      ? undefined
      : (input.transaction.metadata as Prisma.InputJsonValue)
  const raw = input.raw as Prisma.InputJsonValue
  const items = (input.items ?? []) as Prisma.InputJsonValue

  const kitchenStatus =
    status === "PAID" && !existing?.kitchenStatus
      ? "RECEIVED"
      : undefined

  const data = {
    ...storeFields,
    status,
    amount,
    amountBase: input.transaction.amountBreakdown?.base ?? amount,
    amountTip: input.transaction.amountBreakdown?.tip ?? null,
    amountFee: input.transaction.amountBreakdown?.fee ?? null,
    currency: input.transaction.currency ?? "MXN",
    paymentMethod: input.transaction.paymentMethod ?? null,
    payableType: input.transaction.payableType ?? null,
    payableId: input.transaction.payableId ?? null,
    description: input.transaction.description ?? "",
    trackingKey,
    numRef: input.numRef ?? existing?.numRef ?? null,
    metadata,
    raw,
    paidAt,
    peyCreatedAt,
    ...(kitchenStatus ? { kitchenStatus } : {}),
    ...(input.items
      ? { items }
      : existing
        ? {}
        : { items }),
  }

  let order
  if (existing) {
    order = await db.order.update({
      where: { id: existing.id },
      data,
    })
  } else {
    const matchers: Prisma.OrderWhereInput[] = []
    if (input.numRef) {
      matchers.push({ numRef: input.numRef })
    }
    if (input.transaction.payableId) {
      matchers.push({ payableId: input.transaction.payableId })
    }

    const pending =
      matchers.length > 0
        ? await db.order.findFirst({
            where: {
              userId: input.userId,
              storeId: input.store.id,
              peyTransactionId: null,
              status: "PENDING",
              OR: matchers,
            },
            orderBy: { createdAt: "desc" },
          })
        : null

    if (pending) {
      const pendingKitchen =
        status === "PAID" && !pending.kitchenStatus
          ? { kitchenStatus: "RECEIVED" }
          : {}
      order = await db.order.update({
        where: { id: pending.id },
        data: {
          ...data,
          ...pendingKitchen,
          peyTransactionId: input.transaction.id,
          items: (input.items ??
            pending.items) as Prisma.InputJsonValue,
        },
      })
    } else {
      order = await db.order.create({
        data: {
          userId: input.userId,
          peyTransactionId: input.transaction.id,
          ...data,
          ...(status === "PAID" ? { kitchenStatus: "RECEIVED" } : {}),
          items,
        },
      })
    }
  }

  if (status === "PAID") {
    await awardOrderPoints(db, order.id)
  }

  return order
}

function parseOrderItems(value: unknown): OrderCartItem[] {
  if (!Array.isArray(value)) {
    return []
  }
  const items: OrderCartItem[] = []
  for (const entry of value) {
    if (!entry || typeof entry !== "object" || Array.isArray(entry)) {
      continue
    }
    const row = entry as Record<string, unknown>
    if (typeof row.slug !== "string" || !row.slug.trim()) {
      continue
    }
    const quantity =
      typeof row.quantity === "number" && Number.isFinite(row.quantity)
        ? Math.max(0, Math.floor(row.quantity))
        : 0
    items.push({
      slug: row.slug,
      name: typeof row.name === "string" ? row.name : row.slug,
      price: typeof row.price === "string" ? row.price : "0",
      quantity,
      image: typeof row.image === "string" ? row.image : undefined,
      variant: typeof row.variant === "string" ? row.variant : undefined,
      extras: Array.isArray(row.extras)
        ? row.extras.filter((extra): extra is string => typeof extra === "string")
        : undefined,
    })
  }
  return items
}

/** Credit buyer + authors once when an order is PAID. Safe to call on every poll. */
export async function awardOrderPoints(db: Db, orderId: string) {
  await db.$transaction(async (tx) => {
    const order = await tx.order.findUnique({
      where: { id: orderId },
      select: {
        id: true,
        userId: true,
        status: true,
        pointsAwarded: true,
        items: true,
      },
    })
    if (order?.status !== "PAID" || order.pointsAwarded) {
      return
    }

    const lines = parseOrderItems(order.items)
    const slugs = [...new Set(lines.map((line) => line.slug))]
    const mixes =
      slugs.length > 0
        ? await tx.mix.findMany({
            where: { slug: { in: slugs } },
            select: { slug: true, exclusive: true, authorId: true },
          })
        : []
    const mixBySlug = new Map(mixes.map((mix) => [mix.slug, mix]))

    let buyerPoints = 0
    const authorPoints = new Map<string, number>()

    for (const line of lines) {
      const mix = mixBySlug.get(line.slug)
      if (!mix || line.quantity <= 0) {
        continue
      }
      const unit = pointsPerUnit(asExclusive(mix.exclusive))
      buyerPoints += unit.buyer * line.quantity
      if (mix.authorId && mix.authorId !== order.userId) {
        authorPoints.set(
          mix.authorId,
          (authorPoints.get(mix.authorId) ?? 0) + unit.author * line.quantity,
        )
      }
    }

    if (buyerPoints > 0) {
      await tx.user.update({
        where: { id: order.userId },
        data: { points: { increment: buyerPoints } },
      })
    }
    for (const [authorId, points] of authorPoints) {
      if (points <= 0) {
        continue
      }
      await tx.user.update({
        where: { id: authorId },
        data: { points: { increment: points } },
      })
    }

    await tx.order.update({
      where: { id: order.id },
      data: { pointsAwarded: true },
    })
  })
}
