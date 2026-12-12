import { TRPCError } from "@trpc/server"
import { z } from "zod"

import { Prisma, type PrismaClient } from "../../../../generated/prisma"
import {
  asExclusive,
  asExtras,
  asMedia,
  asVariants,
  exclusiveSchema,
  extraSchema,
  firstImageUrl,
  mediaItemSchema,
  normalizeExtraPriceInput,
  normalizePriceInput,
  priceDisplayFromVariants,
  variantSchema,
} from "~/lib/mix-pricing"
import {
  createTRPCRouter,
  protectedProcedure,
  publicProcedure,
} from "~/server/api/trpc"
import { ensureOwnedStore } from "~/server/owned-store"

const stringList = z.array(z.string())

const mixFields = z.object({
  name: z.string().trim().min(1),
  description: z.string().trim().min(1),
  media: z.array(mediaItemSchema),
  variants: z.array(variantSchema),
  extras: z.array(extraSchema),
  exclusive: exclusiveSchema,
  ingredients: z.array(z.string().trim().min(1)).min(1),
  preparation: z.array(z.string().trim().min(1)),
  tags: z.array(z.string().trim().min(1)),
  available: z.boolean(),
})

function asStringList(value: Prisma.JsonValue): string[] {
  const parsed = stringList.safeParse(value)
  return parsed.success ? parsed.data : []
}

function slugify(name: string) {
  const base = name
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
  return base || "mix"
}

function normalizeMixPayload(input: z.infer<typeof mixFields>) {
  const images = input.media.filter((item) => item.type === "image")
  const videos = input.media.filter((item) => item.type === "video")
  if (images.length > 4) {
    throw new TRPCError({
      code: "BAD_REQUEST",
      message: "Puedes agregar 4 fotos.",
    })
  }
  if (videos.length > 1) {
    throw new TRPCError({
      code: "BAD_REQUEST",
      message: "Puedes agregar 1 video.",
    })
  }

  const variants = input.variants.map((variant) => {
    const price = normalizePriceInput(variant.price)
    if (!price) {
      throw new TRPCError({
        code: "BAD_REQUEST",
        message: "Escribe un precio mayor a cero.",
      })
    }
    return { name: variant.name.trim(), price }
  })

  if (variants.length === 0 || variants.some((variant) => !variant.name)) {
    throw new TRPCError({
      code: "BAD_REQUEST",
      message: "Agrega una variante con nombre y precio.",
    })
  }

  const extras = input.extras.map((extra) => ({
    name: extra.name.trim(),
    price: normalizeExtraPriceInput(extra.price),
  }))

  if (extras.some((extra) => !extra.name)) {
    throw new TRPCError({
      code: "BAD_REQUEST",
      message: "Agrega una variante con nombre y precio.",
    })
  }

  const media = input.media.map((item) => ({
    type: item.type,
    url: item.url.trim(),
  }))

  return {
    name: input.name,
    description: input.description,
    media,
    variants,
    extras,
    exclusive: input.exclusive,
    ingredients: input.ingredients,
    preparation: input.preparation,
    tags: input.tags,
    available: input.available,
    price: priceDisplayFromVariants(variants),
    image: firstImageUrl(media),
  }
}

function present(
  row: {
    slug: string
    name: string
    kind: string
    price: string
    image: string
    media: Prisma.JsonValue
    variants: Prisma.JsonValue
    extras: Prisma.JsonValue
    exclusive: string | null
    description: string
    ingredients: Prisma.JsonValue
    preparation: Prisma.JsonValue
    tags: Prisma.JsonValue
    available: boolean
    house: boolean
    storeId: string | null
    authorId: string | null
  },
  store?: {
    slug: string
    name: string
    handle: string
    ownerId?: string | null
    owner?: { image: string | null } | null
    image?: string | null
  } | null,
  likeCount = 0,
) {
  const variants = asVariants(row.variants)
  const media = asMedia(row.media)
  const ownerId = store?.ownerId ?? null
  return {
    slug: row.slug,
    name: row.name,
    kind: row.kind,
    price: priceDisplayFromVariants(variants, row.price),
    image: row.image || firstImageUrl(media),
    media,
    variants,
    extras: asExtras(row.extras),
    exclusive: asExclusive(row.exclusive),
    description: row.description,
    ingredients: asStringList(row.ingredients),
    preparation: asStringList(row.preparation),
    tags: asStringList(row.tags),
    available: row.available,
    house: row.house,
    storeId: row.storeId,
    authorId: row.authorId,
    accepted: Boolean(row.authorId && row.authorId !== ownerId),
    likeCount,
    store: store
      ? {
          slug: store.slug,
          name: store.name,
          handle: store.handle,
          image: store.image ?? store.owner?.image ?? null,
          ownerId,
        }
      : null,
  }
}

async function resolveCreateStore(
  user: {
    id: string
    name?: string | null
    email?: string | null
    isStore: boolean
  },
  input: { storeSlug?: string; storeName?: string },
  db: PrismaClient,
) {
  if (user.isStore) {
    return ensureOwnedStore(user)
  }

  if (input.storeSlug) {
    const row = await db.store.findUnique({
      where: { slug: input.storeSlug },
      select: { id: true, owner: { select: { isStore: true } } },
    })
    if (!row) {
      throw new TRPCError({
        code: "NOT_FOUND",
        message: "Store not found",
      })
    }
    const isShop = Boolean(row.owner?.isStore) || row.owner == null
    if (!isShop) {
      throw new TRPCError({
        code: "NOT_FOUND",
        message: "Store not found",
      })
    }
    return { id: row.id }
  }

  const storeName = input.storeName?.trim()
  if (!storeName) {
    throw new TRPCError({
      code: "BAD_REQUEST",
      message: "Pick a store for this mix",
    })
  }

  const existing = await db.store.findFirst({
    where: { name: { equals: storeName, mode: "insensitive" } },
    select: { id: true },
  })
  if (existing) {
    return existing
  }

  const base = slugify(storeName)
  let slug = base
  let suffix = 2
  while (
    await db.store.findUnique({
      where: { slug },
      select: { id: true },
    })
  ) {
    slug = `${base}-${suffix}`
    suffix += 1
  }

  let handle = `@${slug.replace(/-/g, ".")}`
  if (
    await db.store.findUnique({
      where: { handle },
      select: { id: true },
    })
  ) {
    handle = `@${slug}-${Date.now().toString(36)}`
  }

  return db.store.create({
    data: {
      slug,
      name: storeName,
      handle,
      bio: "",
    },
    select: { id: true },
  })
}

export const mixRouter = createTRPCRouter({
  list: publicProcedure
    .input(z.object({ storeSlug: z.string().min(1) }).optional())
    .query(async ({ ctx, input }) => {
      return ctx.db.mix.findMany({
        where: input?.storeSlug
          ? { store: { slug: input.storeSlug } }
          : undefined,
        orderBy: { position: "asc" },
        select: {
          slug: true,
          name: true,
          image: true,
          house: true,
          description: true,
        },
      })
    }),

  feed: publicProcedure.query(async ({ ctx }) => {
    const userId = ctx.session?.user?.id
    const rows = await ctx.db.mix.findMany({
      orderBy: [{ createdAt: "desc" }, { position: "asc" }],
      include: {
        store: {
          select: {
            id: true,
            slug: true,
            name: true,
            handle: true,
            ownerId: true,
            owner: { select: { image: true } },
          },
        },
        author: {
          select: { username: true, image: true },
        },
        _count: { select: { likes: true } },
      },
    })

    const likedIds = new Set<string>()
    const followingIds = new Set<string>()
    if (userId && rows.length > 0) {
      const mixIds = rows.map((row) => row.id)
      const storeIds = [...new Set(rows.map((row) => row.storeId))]
      const [likes, follows] = await Promise.all([
        ctx.db.like.findMany({
          where: { userId, mixId: { in: mixIds } },
          select: { mixId: true },
        }),
        ctx.db.follow.findMany({
          where: { userId, storeId: { in: storeIds } },
          select: { storeId: true },
        }),
      ])
      for (const like of likes) {
        likedIds.add(like.mixId)
      }
      for (const follow of follows) {
        followingIds.add(follow.storeId)
      }
    }

    return rows.map((row) => {
      const presented = present(row, row.store, row._count.likes)
      const accepted = presented.accepted
      return {
        slug: presented.slug,
        name: presented.name,
        description: presented.description,
        available: presented.available,
        createdAt: row.createdAt,
        image: presented.image,
        media: presented.media,
        price: presented.price,
        variants: presented.variants,
        extras: presented.extras,
        likeCount: presented.likeCount,
        liked: likedIds.has(row.id),
        followingStore: followingIds.has(row.storeId),
        accepted,
        store: {
          slug: presented.store!.slug,
          name: presented.store!.name,
          handle: presented.store!.handle,
          image: presented.store!.image,
          ownerId: presented.store!.ownerId,
        },
        author:
          accepted && row.author
            ? {
                username: row.author.username,
                image: row.author.image,
              }
            : null,
      }
    })
  }),

  mine: protectedProcedure.query(async ({ ctx }) => {
    const select = {
      slug: true,
      name: true,
      image: true,
      house: true,
      description: true,
    } as const

    if (ctx.session.user.isStore) {
      const store = await ctx.db.store.findUnique({
        where: { ownerId: ctx.session.user.id },
        select: { id: true },
      })
      if (store) {
        return ctx.db.mix.findMany({
          where: { storeId: store.id },
          orderBy: { position: "asc" },
          select,
        })
      }
    }

    return ctx.db.mix.findMany({
      where: { authorId: ctx.session.user.id },
      orderBy: { position: "asc" },
      select,
    })
  }),

  bySlug: publicProcedure
    .input(z.object({ slug: z.string() }))
    .query(async ({ ctx, input }) => {
      const row = await ctx.db.mix.findUnique({
        where: { slug: input.slug },
        include: {
          store: {
            select: {
              slug: true,
              name: true,
              handle: true,
              ownerId: true,
              owner: { select: { image: true } },
            },
          },
          _count: { select: { likes: true } },
        },
      })
      if (!row) {
        return null
      }
      const userId = ctx.session?.user?.id
      const liked = userId
        ? Boolean(
            await ctx.db.like.findUnique({
              where: { userId_mixId: { userId, mixId: row.id } },
              select: { id: true },
            }),
          )
        : false
      return {
        ...present(row, row.store, row._count.likes),
        liked,
      }
    }),

  like: protectedProcedure
    .input(z.object({ slug: z.string() }))
    .mutation(async ({ ctx, input }) => {
      const mix = await ctx.db.mix.findUnique({
        where: { slug: input.slug },
        select: { id: true, _count: { select: { likes: true } } },
      })
      if (!mix) {
        throw new TRPCError({ code: "NOT_FOUND", message: "Mix not found" })
      }

      const where = {
        userId_mixId: { userId: ctx.session.user.id, mixId: mix.id },
      }
      const existing = await ctx.db.like.findUnique({
        where,
        select: { id: true },
      })
      if (existing) {
        await ctx.db.like.delete({ where: { id: existing.id } })
        return { liked: false, likeCount: Math.max(0, mix._count.likes - 1) }
      }

      try {
        await ctx.db.like.create({
          data: { userId: ctx.session.user.id, mixId: mix.id },
        })
      } catch (error) {
        if (
          error instanceof Prisma.PrismaClientKnownRequestError &&
          error.code === "P2002"
        ) {
          return { liked: true, likeCount: mix._count.likes }
        }
        throw error
      }
      return { liked: true, likeCount: mix._count.likes + 1 }
    }),

  liked: protectedProcedure.query(async ({ ctx }) => {
    const rows = await ctx.db.like.findMany({
      where: { userId: ctx.session.user.id },
      orderBy: { createdAt: "desc" },
      select: {
        mix: {
          select: {
            slug: true,
            name: true,
            image: true,
            house: true,
            description: true,
          },
        },
      },
    })
    return rows.map((row) => row.mix)
  }),

  create: protectedProcedure
    .input(
      mixFields.extend({
        storeSlug: z.string().trim().min(1).optional(),
        storeName: z.string().trim().min(1).optional(),
      }),
    )
    .mutation(async ({ ctx, input }) => {
      const payload = normalizeMixPayload(input)
      const store = await resolveCreateStore(
        ctx.session.user,
        { storeSlug: input.storeSlug, storeName: input.storeName },
        ctx.db,
      )

      const existing = await ctx.db.mix.findMany({ select: { slug: true } })
      const taken = new Set(existing.map((mix) => mix.slug))
      taken.add("new")
      const base = slugify(input.name)
      let slug = base
      let suffix = 2
      while (taken.has(slug)) {
        slug = `${base}-${suffix}`
        suffix += 1
      }

      const lowest = await ctx.db.mix.aggregate({
        where: { storeId: store.id },
        _min: { position: true },
      })
      const position =
        lowest._min.position == null ? 0 : lowest._min.position - 1

      const row = await ctx.db.mix.create({
        data: {
          slug,
          name: payload.name,
          kind: "Mix",
          price: payload.price,
          image: payload.image,
          media: payload.media,
          variants: payload.variants,
          extras: payload.extras,
          exclusive: payload.exclusive,
          description: payload.description,
          ingredients: payload.ingredients,
          preparation: payload.preparation,
          tags: payload.tags,
          available: payload.available,
          position,
          storeId: store.id,
          authorId: ctx.session.user.id,
        },
      })

      return present(row, null, 0)
    }),

  update: protectedProcedure
    .input(mixFields.extend({ slug: z.string().min(1) }))
    .mutation(async ({ ctx, input }) => {
      const payload = normalizeMixPayload(input)
      const existing = await ctx.db.mix.findUnique({
        where: { slug: input.slug },
        include: {
          store: { select: { ownerId: true } },
          _count: { select: { likes: true } },
        },
      })
      if (!existing) {
        throw new TRPCError({ code: "NOT_FOUND" })
      }

      const isAuthor = existing.authorId === ctx.session.user.id
      const isStoreOwner = existing.store.ownerId === ctx.session.user.id
      if (!isAuthor && !isStoreOwner) {
        throw new TRPCError({ code: "FORBIDDEN" })
      }

      const row = await ctx.db.mix.update({
        where: { slug: input.slug },
        data: {
          name: payload.name,
          price: payload.price,
          image: payload.image,
          media: payload.media,
          variants: payload.variants,
          extras: payload.extras,
          exclusive: payload.exclusive,
          description: payload.description,
          ingredients: payload.ingredients,
          preparation: payload.preparation,
          tags: payload.tags,
          available: payload.available,
        },
      })

      return present(row, null, existing._count.likes)
    }),

  delete: protectedProcedure
    .input(z.object({ slug: z.string().min(1) }))
    .mutation(async ({ ctx, input }) => {
      const existing = await ctx.db.mix.findUnique({
        where: { slug: input.slug },
        select: {
          id: true,
          authorId: true,
          store: { select: { ownerId: true } },
        },
      })
      if (!existing) {
        throw new TRPCError({
          code: "NOT_FOUND",
          message: "Mix not found",
        })
      }

      const isAuthor = existing.authorId === ctx.session.user.id
      const isStoreOwner = existing.store.ownerId === ctx.session.user.id
      if (!isAuthor && !isStoreOwner) {
        throw new TRPCError({
          code: "FORBIDDEN",
          message: "No se pudo eliminar el mix.",
        })
      }

      try {
        await ctx.db.mix.delete({ where: { slug: input.slug } })
      } catch {
        throw new TRPCError({
          code: "INTERNAL_SERVER_ERROR",
          message: "No se pudo eliminar el mix.",
        })
      }

      return { ok: true as const }
    }),
})
