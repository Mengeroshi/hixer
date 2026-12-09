import { z } from "zod"

import { mergeCartStates, type CartsState } from "~/lib/cart"
import { createTRPCRouter, protectedProcedure } from "~/server/api/trpc"
import type { Prisma } from "../../../../generated/prisma"

const cartItemSchema = z.object({
  slug: z.string().trim().min(1),
  name: z.string().trim().min(1),
  price: z.string().trim().min(1),
  image: z.string(),
  quantity: z.number().int().positive().max(99),
  variant: z.string().trim().min(1).optional(),
  extras: z.array(z.string().trim().min(1)).optional(),
})

const storeCartSchema = z.object({
  storeSlug: z.string().trim().min(1),
  storeName: z.string().trim().min(1),
  storeHandle: z.string().trim().min(1),
  items: z.array(cartItemSchema),
})

const cartsStateSchema = z.record(z.string(), storeCartSchema)

function asCartsState(value: unknown): CartsState {
  const parsed = cartsStateSchema.safeParse(value)
  return parsed.success ? parsed.data : {}
}

export const cartRouter = createTRPCRouter({
  get: protectedProcedure.query(async ({ ctx }) => {
    const row = await ctx.db.userCart.findUnique({
      where: { userId: ctx.session.user.id },
      select: { carts: true },
    })
    return { carts: asCartsState(row?.carts) }
  }),

  replace: protectedProcedure
    .input(z.object({ carts: cartsStateSchema }))
    .mutation(async ({ ctx, input }) => {
      const json = input.carts as unknown as Prisma.InputJsonValue
      await ctx.db.userCart.upsert({
        where: { userId: ctx.session.user.id },
        create: { userId: ctx.session.user.id, carts: json },
        update: { carts: json },
      })
      return { carts: input.carts }
    }),

  mergeGuest: protectedProcedure
    .input(z.object({ carts: cartsStateSchema }))
    .mutation(async ({ ctx, input }) => {
      const row = await ctx.db.userCart.findUnique({
        where: { userId: ctx.session.user.id },
        select: { carts: true },
      })
      const merged = mergeCartStates(asCartsState(row?.carts), input.carts)
      const json = merged as unknown as Prisma.InputJsonValue
      await ctx.db.userCart.upsert({
        where: { userId: ctx.session.user.id },
        create: { userId: ctx.session.user.id, carts: json },
        update: { carts: json },
      })
      return { carts: merged }
    }),
})
