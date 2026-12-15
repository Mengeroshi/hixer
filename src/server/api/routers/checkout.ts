import { TRPCError } from "@trpc/server"
import { z } from "zod"

import { parsePrice } from "~/lib/cart"
import {
  isKitchenStatus,
  KITCHEN_STATUSES,
  OPEN_KITCHEN_STATUSES,
} from "~/lib/kitchen"
import { DEFAULT_PAYOUT } from "~/lib/payout"
import {
  asExtras,
  asMedia,
  asVariants,
  firstImageUrl,
  lineTotalFromSelection,
  toCents,
} from "~/lib/mix-pricing"
import { createTRPCRouter, protectedProcedure } from "~/server/api/trpc"
import {
  awardOrderPoints,
  createPendingOrder,
  parsePeyTransaction,
  upsertOrderFromPeyTransaction,
} from "~/server/orders"
import {
  createCodiPush,
  createCodiQr,
  createPaymentLink,
  getCodiQrTransactions,
  getPaymentLink,
  getTransaction,
} from "~/server/pey"
import type { PrismaClient } from "../../../../generated/prisma"

function absoluteCartUrl(origin: string, storeSlug: string, query?: string) {
  let base: URL
  try {
    base = new URL(origin)
  } catch {
    throw new TRPCError({
      code: "BAD_REQUEST",
      message: "Invalid return origin",
    })
  }
  const path = `/stores/${storeSlug}/cart${query ? `?${query}` : ""}`
  return new URL(path, base).toString()
}

function buildNumRef() {
  const value = Date.now() % 10_000_000
  return String(value).padStart(7, "0").slice(-7)
}

function buildConcept(storeName: string, numRef: string) {
  const concept = `${storeName} ${numRef}`
    .replace(/[^a-zA-Z0-9 .#-]/g, "")
    .slice(0, 40)
  return concept || `Order ${numRef}`
}

async function requirePayoutStore(
  db: {
    store: {
      findUnique: (args: {
        where: { slug: string }
        select: {
          id: true
          slug: true
          name: true
          handle: true
          payoutName: true
          payoutClabe: true
        }
      }) => Promise<{
        id: string
        slug: string
        name: string
        handle: string
        payoutName: string
        payoutClabe: string
      } | null>
    }
  },
  storeSlug: string,
) {
  const store = await db.store.findUnique({
    where: { slug: storeSlug },
    select: {
      id: true,
      slug: true,
      name: true,
      handle: true,
      payoutName: true,
      payoutClabe: true,
    },
  })

  if (!store) {
    throw new TRPCError({ code: "NOT_FOUND", message: "Store not found" })
  }

  return {
    ...store,
    payoutName: store.payoutName.trim() || DEFAULT_PAYOUT.payoutName,
    payoutClabe: store.payoutClabe.trim() || DEFAULT_PAYOUT.payoutClabe,
  }
}

const amountSchema = z.number().positive().max(100_000)

const cartItemSchema = z.object({
  slug: z.string().trim().min(1),
  name: z.string().trim().min(1),
  price: z.string().trim().min(1),
  quantity: z.number().int().positive().max(99),
  image: z.string().optional(),
  variant: z.string().trim().min(1).optional(),
  extras: z.array(z.string().trim().min(1)).optional(),
})

async function assertCartLineTotals(
  db: PrismaClient,
  items: z.infer<typeof cartItemSchema>[],
) {
  for (const item of items) {
    const mix = await db.mix.findUnique({
      where: { slug: item.slug },
      select: {
        price: true,
        variants: true,
        extras: true,
      },
    })
    if (!mix) {
      throw new TRPCError({
        code: "BAD_REQUEST",
        message: "El total no coincide.",
      })
    }

    const expected = lineTotalFromSelection(
      asVariants(mix.variants),
      asExtras(mix.extras),
      item.variant,
      item.extras,
      mix.price,
    )
    if (!expected.ok) {
      throw new TRPCError({
        code: "BAD_REQUEST",
        message: expected.message,
      })
    }

    if (toCents(expected.amount) !== toCents(parsePrice(item.price))) {
      throw new TRPCError({
        code: "BAD_REQUEST",
        message: "El total no coincide.",
      })
    }
  }
}

/** Convert cart total to Pey MXN (÷100, 2 decimals) at charge time. */
function toPeyAmount(amount: number) {
  return Number((amount / 100).toFixed(2))
}

type SplitShareStatus = "PENDING" | "PAID" | "ERROR"

type SplitShare = {
  key: string
  label: string
  phone: string
  userId?: string
  amount: number
  peyTransactionId: string | null
  codiQrId?: string | null
  status: SplitShareStatus
  message?: string
}

type SplitMetadata = {
  split: {
    shares: SplitShare[]
  }
}

type RoulettePerson = {
  key: string
  label: string
  phone: string
  userId?: string
}

type RouletteMetadata = {
  roulette: {
    people: RoulettePerson[]
    winnerKey: string
    peyTransactionId: string | null
    spinStartedAt: string
    status: "PENDING" | "PAID" | "ERROR"
    message?: string
  }
}

const peopleInputSchema = z
  .array(
    z.discriminatedUnion("kind", [
      z.object({ kind: z.literal("self") }),
      z.object({
        kind: z.literal("user"),
        userId: z.string().trim().min(1),
      }),
      z.object({
        kind: z.literal("phone"),
        phone: z
          .string()
          .trim()
          .transform((value) => value.replace(/\D/g, ""))
          .pipe(z.string().regex(/^[0-9]{10}$/)),
      }),
    ]),
  )
  .min(2)
  .max(4)

function readRoulette(metadata: unknown): RouletteMetadata["roulette"] | null {
  const root = asRecord(metadata)
  const roulette = asRecord(root?.roulette)
  if (!roulette) {
    return null
  }
  const peopleRaw = roulette.people
  if (!Array.isArray(peopleRaw)) {
    return null
  }
  const people: RoulettePerson[] = []
  for (const entry of peopleRaw) {
    const row = asRecord(entry)
    if (!row || typeof row.key !== "string") continue
    people.push({
      key: row.key,
      label: typeof row.label === "string" ? row.label : row.key,
      phone: typeof row.phone === "string" ? row.phone : "",
      userId: typeof row.userId === "string" ? row.userId : undefined,
    })
  }
  if (people.length < 2) {
    return null
  }
  const status =
    roulette.status === "PAID" ||
    roulette.status === "ERROR" ||
    roulette.status === "PENDING"
      ? roulette.status
      : "PENDING"
  return {
    people,
    winnerKey: typeof roulette.winnerKey === "string" ? roulette.winnerKey : "",
    peyTransactionId:
      typeof roulette.peyTransactionId === "string"
        ? roulette.peyTransactionId
        : null,
    spinStartedAt:
      typeof roulette.spinStartedAt === "string"
        ? roulette.spinStartedAt
        : new Date().toISOString(),
    status,
    message: typeof roulette.message === "string" ? roulette.message : undefined,
  }
}

function asRecord(value: unknown): Record<string, unknown> | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    return null
  }
  return value as Record<string, unknown>
}

function readSplitShares(metadata: unknown): SplitShare[] {
  const root = asRecord(metadata)
  const split = asRecord(root?.split)
  const shares = split?.shares
  if (!Array.isArray(shares)) {
    return []
  }
  const parsed: SplitShare[] = []
  for (const entry of shares) {
    const row = asRecord(entry)
    if (!row || typeof row.key !== "string") {
      continue
    }
    const status: SplitShareStatus =
      row.status === "PAID" || row.status === "ERROR" || row.status === "PENDING"
        ? row.status
        : "PENDING"
    parsed.push({
      key: row.key,
      label: typeof row.label === "string" ? row.label : row.key,
      phone: typeof row.phone === "string" ? row.phone : "",
      userId: typeof row.userId === "string" ? row.userId : undefined,
      amount: typeof row.amount === "number" ? row.amount : 0,
      peyTransactionId:
        typeof row.peyTransactionId === "string" ? row.peyTransactionId : null,
      codiQrId: typeof row.codiQrId === "string" ? row.codiQrId : null,
      status,
      message: typeof row.message === "string" ? row.message : undefined,
    })
  }
  return parsed
}

function equalShareAmounts(total: number, count: number, initiatorIndex: number) {
  const each = Math.round((total / count) * 100) / 100
  const amounts = Array.from({ length: count }, () => each)
  const others = Number((each * (count - 1)).toFixed(2))
  amounts[initiatorIndex] = Number((total - others).toFixed(2))
  return amounts
}

function isBanxicoError(message: string) {
  return /banxico|no\s+est[aá]\s+registr|unregistered|not\s+registered/i.test(
    message,
  )
}

function numRefFromDescription(description?: string | null) {
  if (!description) {
    return null
  }
  const match = /(\d{1,7})\s*$/.exec(description)
  return match?.[1] ?? null
}

export const checkoutRouter = createTRPCRouter({
  createQr: protectedProcedure
    .input(
      z.object({
        storeSlug: z.string().trim().min(1),
        amount: amountSchema,
        items: z.array(cartItemSchema).min(1),
      }),
    )
    .mutation(async ({ ctx, input }) => {
      await assertCartLineTotals(ctx.db, input.items)
      const store = await requirePayoutStore(ctx.db, input.storeSlug)
      const amount = toPeyAmount(input.amount)
      const numRef = buildNumRef()
      const description = buildConcept(store.name, numRef)

      try {
        const qr = await createCodiQr({
          amount,
          concept: description,
          numRef,
        })

        const order = await createPendingOrder(ctx.db, {
          userId: ctx.session.user.id,
          store: {
            id: store.id,
            slug: store.slug,
            name: store.name,
            handle: store.handle,
          },
          amount,
          numRef,
          description,
          items: input.items,
          payableType: "API_CODI_QR",
          payableId: qr.id,
        })

        return {
          ...qr,
          orderId: order.id,
          storeName: store.name,
          payoutName: store.payoutName,
        }
      } catch (error) {
        throw new TRPCError({
          code: "BAD_GATEWAY",
          message:
            error instanceof Error
              ? error.message
              : "Could not create CoDi QR",
        })
      }
    }),

  createPush: protectedProcedure
    .input(
      z.object({
        storeSlug: z.string().trim().min(1),
        amount: amountSchema,
        items: z.array(cartItemSchema).min(1),
        phoneNumber: z
          .string()
          .trim()
          .transform((value) => value.replace(/\D/g, ""))
          .pipe(z.string().regex(/^[0-9]{10}$/, "Enter a 10-digit phone number")),
      }),
    )
    .mutation(async ({ ctx, input }) => {
      await assertCartLineTotals(ctx.db, input.items)
      const store = await requirePayoutStore(ctx.db, input.storeSlug)
      const amount = toPeyAmount(input.amount)
      const numRef = buildNumRef()
      const description = buildConcept(store.name, numRef)

      try {
        const push = await createCodiPush({
          amount,
          phoneNumber: input.phoneNumber,
          concept: description,
          numRef,
        })

        const order = await createPendingOrder(ctx.db, {
          userId: ctx.session.user.id,
          store: {
            id: store.id,
            slug: store.slug,
            name: store.name,
            handle: store.handle,
          },
          amount,
          numRef,
          description,
          items: input.items,
          payableType: "API_CODI_PN",
          peyTransactionId: push.transactionId,
          status: "PENDING",
        })

        return {
          ...push,
          orderId: order.id,
          storeName: store.name,
          payoutName: store.payoutName,
        }
      } catch (error) {
        throw new TRPCError({
          code: "BAD_GATEWAY",
          message:
            error instanceof Error
              ? error.message
              : "Could not send CoDi push",
        })
      }
    }),

  createPaymentLink: protectedProcedure
    .input(
      z.object({
        storeSlug: z.string().trim().min(1),
        amount: amountSchema,
        items: z.array(cartItemSchema).min(1),
        origin: z.string().url(),
      }),
    )
    .mutation(async ({ ctx, input }) => {
      await assertCartLineTotals(ctx.db, input.items)
      const store = await requirePayoutStore(ctx.db, input.storeSlug)
      const amount = toPeyAmount(input.amount)
      const numRef = buildNumRef()
      const clientReferenceId = `${store.slug}-${numRef}`
      const description = buildConcept(store.name, numRef)

      try {
        const link = await createPaymentLink({
          amount,
          successUrl: absoluteCartUrl(input.origin, store.slug, "paid=1"),
          backUrl: absoluteCartUrl(input.origin, store.slug),
          clientReferenceId,
        })

        const order = await createPendingOrder(ctx.db, {
          userId: ctx.session.user.id,
          store: {
            id: store.id,
            slug: store.slug,
            name: store.name,
            handle: store.handle,
          },
          amount,
          numRef,
          description,
          items: input.items,
          payableType: "PAYMENT_LINK",
          payableId: link.id,
        })

        return {
          ...link,
          orderId: order.id,
          numRef,
          storeName: store.name,
          payoutName: store.payoutName,
        }
      } catch (error) {
        if (error instanceof TRPCError) {
          throw error
        }
        throw new TRPCError({
          code: "BAD_GATEWAY",
          message:
            error instanceof Error
              ? error.message
              : "Could not create payment link",
        })
      }
    }),

  getTransaction: protectedProcedure
    .input(
      z.object({
        id: z.string().trim().min(1),
        storeSlug: z.string().trim().min(1).optional(),
        items: z.array(cartItemSchema).optional(),
      }),
    )
    .mutation(async ({ ctx, input }) => {
      try {
        const result = await getTransaction(input.id)
        const transaction = parsePeyTransaction(result.raw)
        let order = null

        if (transaction && input.storeSlug) {
          const store = await requirePayoutStore(ctx.db, input.storeSlug)
          order = await upsertOrderFromPeyTransaction(ctx.db, {
            userId: ctx.session.user.id,
            store: {
              id: store.id,
              slug: store.slug,
              name: store.name,
              handle: store.handle,
            },
            transaction,
            raw: result.raw,
            items: input.items,
            numRef: numRefFromDescription(transaction.description),
          })
        } else if (transaction) {
          const existing = await ctx.db.order.findUnique({
            where: { peyTransactionId: transaction.id },
          })
          if (existing) {
            order = await upsertOrderFromPeyTransaction(ctx.db, {
              userId: existing.userId,
              store: {
                id: existing.storeId,
                slug: existing.storeSlug,
                name: existing.storeName,
                handle: existing.storeHandle,
              },
              transaction,
              raw: result.raw,
              items: input.items,
              numRef: existing.numRef,
            })
          }
        }

        return {
          ...result,
          order,
        }
      } catch (error) {
        throw new TRPCError({
          code: "BAD_GATEWAY",
          message:
            error instanceof Error
              ? error.message
              : "Could not get transaction",
        })
      }
    }),

  myOrders: protectedProcedure.query(async ({ ctx }) => {
    return ctx.db.order.findMany({
      where: { userId: ctx.session.user.id, status: "PAID" },
      orderBy: [{ paidAt: "desc" }, { createdAt: "desc" }],
      select: {
        id: true,
        peyTransactionId: true,
        status: true,
        kitchenStatus: true,
        estimatedReadyAt: true,
        amount: true,
        currency: true,
        paymentMethod: true,
        description: true,
        numRef: true,
        items: true,
        storeSlug: true,
        storeName: true,
        storeHandle: true,
        paidAt: true,
        createdAt: true,
      },
    })
  }),

  mySales: protectedProcedure.query(async ({ ctx }) => {
    const rows = await ctx.db.order.findMany({
      where: {
        store: { ownerId: ctx.session.user.id },
        status: "PAID",
      },
      orderBy: [{ paidAt: "desc" }, { createdAt: "desc" }],
      select: {
        id: true,
        peyTransactionId: true,
        status: true,
        kitchenStatus: true,
        estimatedReadyAt: true,
        amount: true,
        currency: true,
        description: true,
        numRef: true,
        items: true,
        paidAt: true,
        createdAt: true,
        user: { select: { name: true } },
      },
    })
    return rows.map(({ user, ...order }) => ({
      ...order,
      buyerName: user.name?.trim() ? user.name.trim() : "Customer",
    }))
  }),

  rejectPending: protectedProcedure
    .input(z.object({ orderId: z.string().trim().min(1) }))
    .mutation(async ({ ctx, input }) => {
      const order = await ctx.db.order.findUnique({
        where: { id: input.orderId },
        select: { id: true, status: true, userId: true },
      })

      if (!order) {
        throw new TRPCError({
          code: "NOT_FOUND",
          message: "No se pudo cancelar el pago.",
        })
      }

      if (order.userId !== ctx.session.user.id) {
        throw new TRPCError({
          code: "FORBIDDEN",
          message: "No se pudo cancelar el pago.",
        })
      }

      if (order.status !== "PENDING") {
        throw new TRPCError({
          code: "BAD_REQUEST",
          message: "No se pudo cancelar el pago.",
        })
      }

      try {
        return await ctx.db.order.update({
          where: { id: order.id },
          data: { status: "REJECTED" },
          select: { id: true, status: true },
        })
      } catch {
        throw new TRPCError({
          code: "BAD_REQUEST",
          message: "No se pudo cancelar el pago.",
        })
      }
    }),

  activeOrders: protectedProcedure.query(async ({ ctx }) => {
    const rows = await ctx.db.order.findMany({
      where: {
        userId: ctx.session.user.id,
        status: "PAID",
        kitchenStatus: { in: [...OPEN_KITCHEN_STATUSES] },
      },
      orderBy: [{ paidAt: "desc" }, { createdAt: "desc" }],
      select: {
        id: true,
        peyTransactionId: true,
        storeName: true,
        storeSlug: true,
        kitchenStatus: true,
        estimatedReadyAt: true,
        amount: true,
        createdAt: true,
      },
    })
    return rows
  }),

  kitchenQueue: protectedProcedure.query(async ({ ctx }) => {
    if (!ctx.session.user.isStore) {
      throw new TRPCError({
        code: "FORBIDDEN",
        message: "Solo la tienda puede ver la cocina.",
      })
    }

    const store = await ctx.db.store.findUnique({
      where: { ownerId: ctx.session.user.id },
      select: { id: true },
    })
    if (!store) {
      throw new TRPCError({
        code: "FORBIDDEN",
        message: "Solo la tienda puede ver la cocina.",
      })
    }

    const rows = await ctx.db.order.findMany({
      where: {
        storeId: store.id,
        status: "PAID",
        kitchenStatus: { in: [...KITCHEN_STATUSES] },
      },
      orderBy: [{ paidAt: "asc" }, { createdAt: "asc" }],
      select: {
        id: true,
        amount: true,
        kitchenStatus: true,
        estimatedReadyAt: true,
        paidAt: true,
        items: true,
        user: { select: { name: true, username: true } },
      },
    })

    const itemSchema = z.object({
      slug: z.string(),
      name: z.string(),
      price: z.string(),
      quantity: z.number(),
      image: z.string().optional(),
      variant: z.string().optional(),
      extras: z.array(z.string()).optional(),
    })

    return rows.map((row) => {
      const parsed = z.array(itemSchema).safeParse(row.items)
      const items = parsed.success
        ? parsed.data.map((item) => ({
            ...item,
            image: item.image ?? "",
          }))
        : []
      const name = row.user.name?.trim()
      const handle = row.user.username?.trim()
      const buyerName =
        (name && name.length > 0 ? name : null) ??
        (handle && handle.length > 0 ? `@${handle}` : null) ??
        "Customer"
      return {
        id: row.id,
        buyerName,
        amount: row.amount,
        kitchenStatus: row.kitchenStatus ?? "RECEIVED",
        estimatedReadyAt: row.estimatedReadyAt,
        paidAt: row.paidAt,
        items,
      }
    })
  }),

  updateKitchen: protectedProcedure
    .input(
      z
        .object({
          orderId: z.string().trim().min(1),
          kitchenStatus: z.enum(KITCHEN_STATUSES).optional(),
          estimatedReadyAt: z.coerce.date().nullable().optional(),
        })
        .refine(
          (value) =>
            value.kitchenStatus !== undefined ||
            value.estimatedReadyAt !== undefined,
          { message: "No se pudo actualizar el pedido." },
        ),
    )
    .mutation(async ({ ctx, input }) => {
      const order = await ctx.db.order.findUnique({
        where: { id: input.orderId },
        select: {
          id: true,
          status: true,
          kitchenStatus: true,
          store: { select: { ownerId: true } },
        },
      })

      if (order?.store.ownerId !== ctx.session.user.id) {
        throw new TRPCError({
          code: "FORBIDDEN",
          message: "No se pudo actualizar el pedido.",
        })
      }

      if (order.status !== "PAID") {
        throw new TRPCError({
          code: "BAD_REQUEST",
          message: "No se pudo actualizar el pedido.",
        })
      }

      if (
        input.kitchenStatus !== undefined &&
        !isKitchenStatus(input.kitchenStatus)
      ) {
        throw new TRPCError({
          code: "BAD_REQUEST",
          message: "No se pudo actualizar el pedido.",
        })
      }

      const currentStatus = order.kitchenStatus ?? "RECEIVED"

      if (input.kitchenStatus === "READY" && currentStatus === "RECEIVED") {
        throw new TRPCError({
          code: "BAD_REQUEST",
          message: "Pasa el pedido a preparación primero.",
        })
      }

      if (
        input.kitchenStatus === "DELIVERED" &&
        currentStatus !== "READY" &&
        currentStatus !== "DELIVERED"
      ) {
        throw new TRPCError({
          code: "BAD_REQUEST",
          message: "Marca el pedido como listo primero.",
        })
      }

      if (
        input.kitchenStatus === "PREPARING" &&
        (input.estimatedReadyAt === undefined ||
          input.estimatedReadyAt === null)
      ) {
        throw new TRPCError({
          code: "BAD_REQUEST",
          message: "Elige el tiempo aproximado.",
        })
      }

      try {
        return await ctx.db.order.update({
          where: { id: order.id },
          data: {
            ...(input.kitchenStatus !== undefined
              ? { kitchenStatus: input.kitchenStatus }
              : {}),
            ...(input.estimatedReadyAt !== undefined
              ? { estimatedReadyAt: input.estimatedReadyAt }
              : {}),
          },
          select: {
            id: true,
            kitchenStatus: true,
            estimatedReadyAt: true,
          },
        })
      } catch {
        throw new TRPCError({
          code: "BAD_REQUEST",
          message: "No se pudo actualizar el pedido.",
        })
      }
    }),

  getOrderByTransaction: protectedProcedure
    .input(z.object({ peyTransactionId: z.string().trim().min(1) }))
    .query(async ({ ctx, input }) => {
      const order = await ctx.db.order.findUnique({
        where: { peyTransactionId: input.peyTransactionId },
        include: {
          store: {
            select: {
              id: true,
              slug: true,
              name: true,
              handle: true,
              ownerId: true,
            },
          },
        },
      })

      if (!order) {
        return null
      }

      const isBuyer = order.userId === ctx.session.user.id
      const isStoreOwner = order.store.ownerId === ctx.session.user.id
      if (!isBuyer && !isStoreOwner) {
        throw new TRPCError({ code: "FORBIDDEN" })
      }

      return order
    }),

  getOrderById: protectedProcedure
    .input(z.object({ orderId: z.string().trim().min(1) }))
    .query(async ({ ctx, input }) => {
      const order = await ctx.db.order.findUnique({
        where: { id: input.orderId },
        select: {
          id: true,
          status: true,
          amount: true,
          currency: true,
          items: true,
          numRef: true,
          peyTransactionId: true,
          paidAt: true,
          kitchenStatus: true,
          estimatedReadyAt: true,
          storeName: true,
          storeHandle: true,
          storeSlug: true,
          userId: true,
          metadata: true,
          store: { select: { ownerId: true, name: true, handle: true } },
          user: { select: { username: true, phone: true } },
        },
      })

      if (!order) {
        return null
      }

      const isBuyer = order.userId === ctx.session.user.id
      const isStoreOwner = order.store.ownerId === ctx.session.user.id
      if (!isBuyer && !isStoreOwner) {
        throw new TRPCError({ code: "FORBIDDEN" })
      }

      const phoneDigits = order.user.phone?.replace(/\D/g, "") ?? ""
      const buyerLabel = order.user.username
        ? `@${order.user.username}`
        : phoneDigits.length > 0
          ? phoneDigits
          : "Comprador"

      type TicketTx = {
        peyTransactionId: string | null
        numRef: string | null
        payerLabel: string
      }

      const transactions: TicketTx[] = []
      const shares = readSplitShares(order.metadata)
      const roulette = readRoulette(order.metadata)

      if (shares.length > 0) {
        for (const share of shares) {
          if (share.status !== "PAID") continue
          transactions.push({
            peyTransactionId: share.peyTransactionId,
            numRef: order.numRef,
            payerLabel: share.label,
          })
        }
      } else if (roulette) {
        const winner =
          roulette.people.find((person) => person.key === roulette.winnerKey) ??
          null
        transactions.push({
          peyTransactionId:
            roulette.peyTransactionId ?? order.peyTransactionId,
          numRef: order.numRef,
          payerLabel: winner?.label ?? buyerLabel,
        })
      } else {
        transactions.push({
          peyTransactionId: order.peyTransactionId,
          numRef: order.numRef,
          payerLabel: buyerLabel,
        })
      }

      const rawItems = z
        .array(
          z.object({
            slug: z.string(),
            name: z.string(),
            price: z.string(),
            quantity: z.number(),
            variant: z.string().optional(),
            extras: z.array(z.string()).optional(),
          }),
        )
        .safeParse(order.items)
      const baseItems = rawItems.success ? rawItems.data : []
      const mixes =
        baseItems.length > 0
          ? await ctx.db.mix.findMany({
              where: { slug: { in: baseItems.map((item) => item.slug) } },
              select: { slug: true, image: true, media: true },
            })
          : []
      const mixBySlug = new Map(mixes.map((mix) => [mix.slug, mix]))
      const items = baseItems.map((item) => {
        const mix = mixBySlug.get(item.slug)
        const media = mix ? asMedia(mix.media) : []
        const fromMix = mix?.image?.trim() ? mix.image : undefined
        const image = fromMix ?? firstImageUrl(media) ?? ""
        return {
          slug: item.slug,
          name: item.name,
          price: item.price,
          quantity: item.quantity,
          variant: item.variant,
          extras: item.extras,
          image,
        }
      })

      return {
        id: order.id,
        storeName: order.storeName || order.store.name,
        storeHandle: order.storeHandle || order.store.handle,
        storeSlug: order.storeSlug,
        paidAt: order.paidAt,
        amount: order.amount,
        currency: order.currency,
        kitchenStatus: order.kitchenStatus,
        estimatedReadyAt: order.estimatedReadyAt,
        numRef: order.numRef,
        peyTransactionId: order.peyTransactionId,
        status: order.status,
        items,
        transactions,
      }
    }),

  getCodiQrTransactions: protectedProcedure
    .input(z.object({ id: z.string().trim().min(1) }))
    .mutation(async ({ input }) => {
      try {
        return await getCodiQrTransactions(input.id)
      } catch (error) {
        throw new TRPCError({
          code: "BAD_GATEWAY",
          message:
            error instanceof Error
              ? error.message
              : "Could not get CoDi QR transactions",
        })
      }
    }),

  getPaymentLink: protectedProcedure
    .input(z.object({ id: z.string().trim().min(1) }))
    .mutation(async ({ input }) => {
      try {
        return await getPaymentLink(input.id)
      } catch (error) {
        throw new TRPCError({
          code: "BAD_GATEWAY",
          message:
            error instanceof Error
              ? error.message
              : "Could not get payment link",
        })
      }
    }),

  createSplit: protectedProcedure
    .input(
      z.object({
        storeSlug: z.string().trim().min(1),
        amount: amountSchema,
        items: z.array(cartItemSchema).min(1),
        people: z
          .array(
            z.discriminatedUnion("kind", [
              z.object({ kind: z.literal("self") }),
              z.object({
                kind: z.literal("user"),
                userId: z.string().trim().min(1),
              }),
              z.object({
                kind: z.literal("phone"),
                phone: z
                  .string()
                  .trim()
                  .transform((value) => value.replace(/\D/g, ""))
                  .pipe(z.string().regex(/^[0-9]{10}$/)),
              }),
            ]),
          )
          .min(2)
          .max(4),
      }),
    )
    .mutation(async ({ ctx, input }) => {
      if (input.people.length < 2 || input.people.length > 4) {
        throw new TRPCError({
          code: "BAD_REQUEST",
          message: "Elige de 2 a 4 personas.",
        })
      }

      const selfCount = input.people.filter((person) => person.kind === "self")
        .length
      if (selfCount !== 1) {
        throw new TRPCError({
          code: "BAD_REQUEST",
          message: "Elige de 2 a 4 personas.",
        })
      }

      await assertCartLineTotals(ctx.db, input.items)
      const store = await requirePayoutStore(ctx.db, input.storeSlug)
      const total = toPeyAmount(input.amount)
      const numRef = buildNumRef()
      const description = buildConcept(store.name, numRef)

      const me = await ctx.db.user.findUnique({
        where: { id: ctx.session.user.id },
        select: { id: true, phone: true, username: true, name: true },
      })
      const selfPhone = me?.phone?.replace(/\D/g, "") ?? ""
      if (!me || selfPhone.length !== 10) {
        throw new TRPCError({
          code: "BAD_REQUEST",
          message: "Agrega tu teléfono en el perfil.",
        })
      }

      const resolved: Array<{
        key: string
        label: string
        phone: string
        userId?: string
        isSelf: boolean
      }> = []

      for (const person of input.people) {
        if (person.kind === "self") {
          resolved.push({
            key: "self",
            label: me.username ? `@${me.username}` : me.name ?? "Yo",
            phone: selfPhone,
            userId: me.id,
            isSelf: true,
          })
          continue
        }

        if (person.kind === "user") {
          const user = await ctx.db.user.findUnique({
            where: { id: person.userId },
            select: { id: true, phone: true, username: true, name: true },
          })
          const phone = user?.phone?.replace(/\D/g, "") ?? ""
          if (!user || phone.length !== 10) {
            throw new TRPCError({
              code: "BAD_REQUEST",
              message: "Elige de 2 a 4 personas.",
            })
          }
          resolved.push({
            key: user.id,
            label: user.username ? `@${user.username}` : user.name ?? phone,
            phone,
            userId: user.id,
            isSelf: false,
          })
          continue
        }

        resolved.push({
          key: `phone:${person.phone}`,
          label: person.phone,
          phone: person.phone,
          isSelf: false,
        })
      }

      const keys = new Set(resolved.map((row) => row.key))
      if (keys.size !== resolved.length) {
        throw new TRPCError({
          code: "BAD_REQUEST",
          message: "Elige de 2 a 4 personas.",
        })
      }

      const initiatorIndex = resolved.findIndex((row) => row.isSelf)
      const amounts = equalShareAmounts(total, resolved.length, initiatorIndex)

      const shares: SplitShare[] = []
      for (let index = 0; index < resolved.length; index += 1) {
        const person = resolved[index]!
        const shareAmount = amounts[index]!
        const shareNumRef = buildNumRef()
        const shareConcept = buildConcept(store.name, shareNumRef)
        try {
          const push = await createCodiPush({
            amount: shareAmount,
            phoneNumber: person.phone,
            concept: shareConcept,
            numRef: shareNumRef,
          })
          shares.push({
            key: person.key,
            label: person.label,
            phone: person.phone,
            userId: person.userId,
            amount: shareAmount,
            peyTransactionId: push.transactionId,
            status: "PENDING",
          })
        } catch (error) {
          const message =
            error instanceof Error ? error.message : "Could not send CoDi push"
          shares.push({
            key: person.key,
            label: person.label,
            phone: person.phone,
            userId: person.userId,
            amount: shareAmount,
            peyTransactionId: null,
            status: "ERROR",
            message: isBanxicoError(message)
              ? "Este número no está en Banxico."
              : message,
          })
        }
      }

      const initiatorShare = shares.find((share) => share.key === "self")
      const metadata: SplitMetadata = { split: { shares } }

      const order = await createPendingOrder(ctx.db, {
        userId: ctx.session.user.id,
        store: {
          id: store.id,
          slug: store.slug,
          name: store.name,
          handle: store.handle,
        },
        amount: total,
        numRef,
        description,
        items: input.items,
        payableType: "API_CODI_PN",
        peyTransactionId: initiatorShare?.peyTransactionId ?? undefined,
        status: "PENDING",
        metadata,
      })

      return {
        orderId: order.id,
        shares: shares.map((share) => ({
          key: share.key,
          label: share.label,
          phone: share.phone,
          amount: share.amount,
          peyTransactionId: share.peyTransactionId,
          status: share.status,
          message: share.message,
        })),
      }
    }),

  getSplitStatus: protectedProcedure
    .input(z.object({ orderId: z.string().trim().min(1) }))
    .query(async ({ ctx, input }) => {
      const order = await ctx.db.order.findUnique({
        where: { id: input.orderId },
        select: {
          id: true,
          userId: true,
          status: true,
          metadata: true,
          peyTransactionId: true,
          kitchenStatus: true,
        },
      })

      if (!order) {
        throw new TRPCError({ code: "NOT_FOUND" })
      }
      if (order.userId !== ctx.session.user.id) {
        throw new TRPCError({ code: "FORBIDDEN" })
      }

      const shares = readSplitShares(order.metadata)
      if (shares.length === 0) {
        throw new TRPCError({
          code: "BAD_REQUEST",
          message: "No se pudo consultar el pago.",
        })
      }

      for (const share of shares) {
        if (share.status === "PAID") {
          continue
        }

        if (share.peyTransactionId) {
          try {
            const result = await getTransaction(share.peyTransactionId)
            const transaction = parsePeyTransaction(result.raw)
            if (transaction?.status === "PAID") {
              share.status = "PAID"
              share.message = undefined
            } else if (transaction?.status === "PENDING") {
              share.status = "PENDING"
            }
          } catch {
            // keep previous status on transient Pey errors
          }
          continue
        }

        if (share.codiQrId) {
          try {
            const result = await getCodiQrTransactions(share.codiQrId)
            const itemsList = Array.isArray(
              (result.raw as { items?: unknown } | null)?.items,
            )
              ? ((result.raw as { items: Array<{ id?: string; status?: string }> })
                  .items ?? [])
              : []
            const paid = itemsList.find(
              (item) =>
                typeof item.id === "string" &&
                (item.status === "PAID" || !item.status),
            )
            if (paid?.id) {
              share.peyTransactionId = paid.id
              share.status = "PAID"
              share.message = undefined
            }
          } catch {
            // keep previous status
          }
        }
      }

      const allPaid = shares.every((share) => share.status === "PAID")
      const initiator = shares.find((share) => share.key === "self")
      const metadata: SplitMetadata = { split: { shares } }

      await ctx.db.order.update({
        where: { id: order.id },
        data: {
          metadata,
          ...(initiator?.peyTransactionId && !order.peyTransactionId
            ? { peyTransactionId: initiator.peyTransactionId }
            : {}),
          ...(allPaid
            ? {
                status: "PAID",
                paidAt: new Date(),
                kitchenStatus: order.kitchenStatus ?? "RECEIVED",
              }
            : {}),
        },
      })

      if (allPaid) {
        await awardOrderPoints(ctx.db, order.id)
      }

      return {
        orderId: order.id,
        status: allPaid ? "PAID" : order.status,
        initiatorTransactionId:
          initiator?.peyTransactionId ?? order.peyTransactionId,
        shares: shares.map((share) => ({
          key: share.key,
          label: share.label,
          amount: share.amount,
          phone: share.phone,
          peyTransactionId: share.peyTransactionId,
          codiQrId: share.codiQrId ?? null,
          status: share.status,
          message: share.message,
        })),
      }
    }),

  retrySplitShare: protectedProcedure
    .input(
      z.object({
        orderId: z.string().trim().min(1),
        key: z.string().trim().min(1),
        method: z.enum(["qr", "push"]),
        phone: z
          .string()
          .trim()
          .transform((value) => value.replace(/\D/g, ""))
          .pipe(z.string().regex(/^[0-9]{10}$/))
          .optional(),
      }),
    )
    .mutation(async ({ ctx, input }) => {
      const order = await ctx.db.order.findUnique({
        where: { id: input.orderId },
        select: {
          id: true,
          userId: true,
          status: true,
          metadata: true,
          storeName: true,
          peyTransactionId: true,
        },
      })

      if (!order) {
        throw new TRPCError({ code: "NOT_FOUND" })
      }
      if (order.userId !== ctx.session.user.id) {
        throw new TRPCError({ code: "FORBIDDEN" })
      }
      if (order.status === "PAID") {
        throw new TRPCError({
          code: "BAD_REQUEST",
          message: "No se pudo reintentar el pago.",
        })
      }

      const shares = readSplitShares(order.metadata)
      const share = shares.find((row) => row.key === input.key)
      if (!share || share.status === "PAID") {
        throw new TRPCError({
          code: "BAD_REQUEST",
          message: "No se pudo reintentar el pago.",
        })
      }

      const numRef = buildNumRef()
      const concept = buildConcept(order.storeName, numRef)

      try {
        if (input.method === "qr") {
          const qr = await createCodiQr({
            amount: share.amount,
            concept,
            numRef,
          })
          share.codiQrId = qr.id
          share.peyTransactionId = null
          share.status = "PENDING"
          share.message = undefined
          const metadata: SplitMetadata = { split: { shares } }
          await ctx.db.order.update({
            where: { id: order.id },
            data: { metadata },
          })
          return {
            key: share.key,
            status: share.status,
            amount: share.amount,
            peyTransactionId: share.peyTransactionId,
            codiQrId: share.codiQrId,
            qr: {
              id: qr.id,
              imageSrc: qr.imageSrc,
              qrString: qr.qrString,
              amount: qr.amount,
              concept: qr.concept,
              numRef: qr.numRef,
            },
          }
        }

        const phone = input.phone ?? share.phone
        if (!/^[0-9]{10}$/.test(phone)) {
          throw new TRPCError({
            code: "BAD_REQUEST",
            message: "No se pudo reintentar el pago.",
          })
        }

        const push = await createCodiPush({
          amount: share.amount,
          phoneNumber: phone,
          concept,
          numRef,
        })
        share.phone = phone
        share.peyTransactionId = push.transactionId
        share.codiQrId = null
        share.status = "PENDING"
        share.message = undefined

        const metadata: SplitMetadata = { split: { shares } }
        await ctx.db.order.update({
          where: { id: order.id },
          data: {
            metadata,
            ...(share.key === "self" && !order.peyTransactionId
              ? { peyTransactionId: push.transactionId }
              : {}),
          },
        })

        return {
          key: share.key,
          status: share.status,
          amount: share.amount,
          peyTransactionId: share.peyTransactionId,
          codiQrId: share.codiQrId,
        }
      } catch (error) {
        if (error instanceof TRPCError) {
          throw error
        }
        const message =
          error instanceof Error ? error.message : "No se pudo reintentar el pago."
        if (isBanxicoError(message)) {
          share.status = "ERROR"
          share.message = "Este número no está en Banxico."
          const metadata: SplitMetadata = { split: { shares } }
          await ctx.db.order.update({
            where: { id: order.id },
            data: { metadata },
          })
          return {
            key: share.key,
            status: share.status,
            amount: share.amount,
            peyTransactionId: share.peyTransactionId,
            codiQrId: share.codiQrId ?? null,
            message: share.message,
          }
        }
        throw new TRPCError({
          code: "BAD_GATEWAY",
          message: "No se pudo reintentar el pago.",
        })
      }
    }),

  createRouletteSpin: protectedProcedure
    .input(
      z.object({
        storeSlug: z.string().trim().min(1),
        amount: amountSchema,
        items: z.array(cartItemSchema).min(1),
        people: peopleInputSchema,
        orderId: z.string().trim().min(1).nullable().optional(),
        winnerKey: z.string().trim().min(1).optional(),
      }),
    )
    .mutation(async ({ ctx, input }) => {
      if (input.people.length < 2 || input.people.length > 4) {
        throw new TRPCError({
          code: "BAD_REQUEST",
          message: "Elige de 2 a 4 personas.",
        })
      }

      const selfCount = input.people.filter((person) => person.kind === "self")
        .length
      if (selfCount !== 1) {
        throw new TRPCError({
          code: "BAD_REQUEST",
          message: "Elige de 2 a 4 personas.",
        })
      }

      await assertCartLineTotals(ctx.db, input.items)
      const store = await requirePayoutStore(ctx.db, input.storeSlug)
      // Roulette charges cart total ÷ 1000 (MXN for Pey).
      const total = Number((input.amount / 1000).toFixed(2))
      if (!(total > 0)) {
        throw new TRPCError({
          code: "BAD_REQUEST",
          message: "Elige de 2 a 4 personas.",
        })
      }
      const numRef = buildNumRef()
      const description = buildConcept(store.name, numRef)

      const me = await ctx.db.user.findUnique({
        where: { id: ctx.session.user.id },
        select: { id: true, phone: true, username: true, name: true },
      })
      const selfPhone = me?.phone?.replace(/\D/g, "") ?? ""
      if (!me || selfPhone.length !== 10) {
        throw new TRPCError({
          code: "BAD_REQUEST",
          message: "Agrega tu teléfono en el perfil.",
        })
      }

      const resolved: RoulettePerson[] = []
      for (const person of input.people) {
        if (person.kind === "self") {
          resolved.push({
            key: "self",
            label: me.username ? `@${me.username}` : (me.name ?? "Yo"),
            phone: selfPhone,
            userId: me.id,
          })
          continue
        }
        if (person.kind === "user") {
          const user = await ctx.db.user.findUnique({
            where: { id: person.userId },
            select: { id: true, phone: true, username: true, name: true },
          })
          const phone = user?.phone?.replace(/\D/g, "") ?? ""
          if (!user || phone.length !== 10) {
            throw new TRPCError({
              code: "BAD_REQUEST",
              message: "Elige de 2 a 4 personas.",
            })
          }
          resolved.push({
            key: user.id,
            label: user.username ? `@${user.username}` : (user.name ?? phone),
            phone,
            userId: user.id,
          })
          continue
        }
        resolved.push({
          key: `phone:${person.phone}`,
          label: person.phone,
          phone: person.phone,
        })
      }

      const keys = new Set(resolved.map((row) => row.key))
      if (keys.size !== resolved.length) {
        throw new TRPCError({
          code: "BAD_REQUEST",
          message: "Elige de 2 a 4 personas.",
        })
      }

      const picked = input.winnerKey
        ? resolved.find((person) => person.key === input.winnerKey)
        : null
      const winner =
        picked ?? resolved[Math.floor(Math.random() * resolved.length)]!
      if (input.winnerKey && !picked) {
        throw new TRPCError({
          code: "BAD_REQUEST",
          message: "Elige de 2 a 4 personas.",
        })
      }
      const spinStartedAt = new Date().toISOString()

      let peyTransactionId: string | null = null
      let status: "PENDING" | "ERROR" = "PENDING"
      let message: string | undefined

      try {
        const push = await createCodiPush({
          amount: total,
          phoneNumber: winner.phone,
          concept: description,
          numRef,
        })
        peyTransactionId = push.transactionId
      } catch (error) {
        const errMessage =
          error instanceof Error ? error.message : "Could not send CoDi push"
        status = "ERROR"
        message = isBanxicoError(errMessage)
          ? "Este número no está en Banxico."
          : errMessage
      }

      const roulette: RouletteMetadata["roulette"] = {
        people: resolved,
        winnerKey: winner.key,
        peyTransactionId,
        spinStartedAt,
        status,
        message,
      }
      const metadata: RouletteMetadata = { roulette }

      if (input.orderId) {
        const existing = await ctx.db.order.findUnique({
          where: { id: input.orderId },
          select: {
            id: true,
            userId: true,
            status: true,
            metadata: true,
          },
        })
        if (existing?.userId !== ctx.session.user.id) {
          throw new TRPCError({ code: "FORBIDDEN" })
        }
        if (existing.status !== "PENDING" || !readRoulette(existing.metadata)) {
          throw new TRPCError({
            code: "BAD_REQUEST",
            message: "No se pudo girar de nuevo.",
          })
        }

        await ctx.db.order.update({
          where: { id: existing.id },
          data: {
            metadata,
            peyTransactionId: peyTransactionId ?? undefined,
            payableType: "API_CODI_PN",
            numRef,
            description,
          },
        })

        return {
          orderId: existing.id,
          winnerKey: winner.key,
          label: winner.label,
          peyTransactionId,
          spinStartedAt,
          status,
          message,
        }
      }

      const order = await createPendingOrder(ctx.db, {
        userId: ctx.session.user.id,
        store: {
          id: store.id,
          slug: store.slug,
          name: store.name,
          handle: store.handle,
        },
        amount: total,
        numRef,
        description,
        items: input.items,
        payableType: "API_CODI_PN",
        peyTransactionId: peyTransactionId ?? undefined,
        status: "PENDING",
        metadata,
      })

      return {
        orderId: order.id,
        winnerKey: winner.key,
        label: winner.label,
        peyTransactionId,
        spinStartedAt,
        status,
        message,
      }
    }),

  getRouletteStatus: protectedProcedure
    .input(z.object({ orderId: z.string().trim().min(1) }))
    .query(async ({ ctx, input }) => {
      const order = await ctx.db.order.findUnique({
        where: { id: input.orderId },
        select: {
          id: true,
          userId: true,
          status: true,
          metadata: true,
          kitchenStatus: true,
          peyTransactionId: true,
        },
      })

      if (!order) {
        throw new TRPCError({ code: "NOT_FOUND" })
      }
      if (order.userId !== ctx.session.user.id) {
        throw new TRPCError({ code: "FORBIDDEN" })
      }

      const roulette = readRoulette(order.metadata)
      if (!roulette) {
        throw new TRPCError({
          code: "BAD_REQUEST",
          message: "No se pudo consultar el pago.",
        })
      }

      if (order.status === "PAID" || roulette.status === "PAID") {
        return {
          status: "PAID" as const,
          peyTransactionId:
            roulette.peyTransactionId ?? order.peyTransactionId,
          winnerKey: roulette.winnerKey,
          secondsLeft: 0,
        }
      }

      if (roulette.status === "ERROR") {
        const started = Date.parse(roulette.spinStartedAt)
        const elapsed = Number.isFinite(started)
          ? Math.floor((Date.now() - started) / 1000)
          : 60
        return {
          status: "ERROR" as const,
          peyTransactionId: roulette.peyTransactionId,
          winnerKey: roulette.winnerKey,
          message: roulette.message,
          secondsLeft: Math.max(0, 60 - elapsed),
        }
      }

      if (roulette.peyTransactionId) {
        try {
          const result = await getTransaction(roulette.peyTransactionId)
          const transaction = parsePeyTransaction(result.raw)
          if (transaction?.status === "PAID") {
            roulette.status = "PAID"
            await ctx.db.order.update({
              where: { id: order.id },
              data: {
                status: "PAID",
                paidAt: new Date(),
                kitchenStatus: order.kitchenStatus ?? "RECEIVED",
                peyTransactionId: roulette.peyTransactionId,
                metadata: { roulette },
              },
            })
            await awardOrderPoints(ctx.db, order.id)
            return {
              status: "PAID" as const,
              peyTransactionId: roulette.peyTransactionId,
              winnerKey: roulette.winnerKey,
              secondsLeft: 0,
            }
          }
        } catch {
          // keep PENDING on transient Pey errors
        }
      }

      const started = Date.parse(roulette.spinStartedAt)
      const elapsed = Number.isFinite(started)
        ? Math.floor((Date.now() - started) / 1000)
        : 60
      const secondsLeft = Math.max(0, 60 - elapsed)

      return {
        status: "PENDING" as const,
        peyTransactionId: roulette.peyTransactionId,
        winnerKey: roulette.winnerKey,
        secondsLeft,
      }
    }),
})
