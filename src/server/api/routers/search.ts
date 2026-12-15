import { z } from "zod"

import { createTRPCRouter, publicProcedure } from "~/server/api/trpc"

function presentStoreRow(row: {
  slug: string
  name: string
  handle: string
  owner?: { image: string | null } | null
}) {
  return {
    slug: row.slug,
    name: row.name,
    handle: row.handle.replace(/^@/, ""),
    image: row.owner?.image ?? null,
  }
}

function presentUserRow(row: {
  username: string | null
  name: string | null
  image: string | null
}) {
  return {
    username: (row.username ?? "").replace(/^@/, ""),
    name: row.name?.trim() ? row.name.trim() : "",
    image: row.image ?? null,
  }
}

export const searchRouter = createTRPCRouter({
  suggest: publicProcedure.query(async ({ ctx }) => {
    const sessionUserId = ctx.session?.user?.id

    const [stores, users] = await Promise.all([
      ctx.db.store.findMany({
        where: { handle: { not: "" } },
        orderBy: { createdAt: "desc" },
        take: 6,
        select: {
          slug: true,
          name: true,
          handle: true,
          owner: { select: { image: true } },
        },
      }),
      ctx.db.user.findMany({
        where: {
          isStore: false,
          profileReady: true,
          username: { not: null },
          ...(sessionUserId ? { NOT: { id: sessionUserId } } : {}),
        },
        orderBy: { id: "desc" },
        take: 6,
        select: {
          username: true,
          name: true,
          image: true,
        },
      }),
    ])

    return {
      stores: stores.map(presentStoreRow),
      users: users
        .filter((row) => Boolean(row.username))
        .map(presentUserRow),
    }
  }),

  accounts: publicProcedure
    .input(z.object({ query: z.string() }))
    .query(async ({ ctx, input }) => {
      const normalized = input.query.trim().replace(/^@/, "").trim()
      if (!normalized) {
        return { stores: [], users: [] }
      }

      // Handles are often `@slug` and lowercase; prefix without insensitive uses the unique index.
      const prefix = normalized.toLowerCase()
      const handlePrefix = `@${prefix}`
      const sessionUserId = ctx.session?.user?.id

      const [stores, users] = await Promise.all([
        ctx.db.store.findMany({
          where: {
            handle: { not: "" },
            OR: [
              { handle: { startsWith: handlePrefix } },
              { handle: { startsWith: prefix } },
              { name: { startsWith: prefix, mode: "insensitive" } },
            ],
          },
          orderBy: { handle: "asc" },
          take: 8,
          select: {
            slug: true,
            name: true,
            handle: true,
            owner: { select: { image: true } },
          },
        }),
        ctx.db.user.findMany({
          where: {
            isStore: false,
            profileReady: true,
            OR: [
              { username: { contains: prefix } },
              { name: { contains: prefix, mode: "insensitive" } },
            ],
            ...(sessionUserId ? { NOT: { id: sessionUserId } } : {}),
          },
          orderBy: { username: "asc" },
          take: 8,
          select: {
            username: true,
            name: true,
            image: true,
          },
        }),
      ])

      return {
        stores: stores.map(presentStoreRow),
        users: users
          .filter((row) => Boolean(row.username))
          .map(presentUserRow),
      }
    }),
})
