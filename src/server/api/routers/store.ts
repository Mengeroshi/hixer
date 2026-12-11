import { TRPCError } from "@trpc/server";
import { cookies } from "next/headers";
import { z } from "zod";

import { isStartPhone } from "~/lib/phone";
import { assertPhoneAvailable } from "~/server/account-phone";
import { storeProfilePicture } from "~/server/profile-image";
import {
  createTRPCRouter,
  protectedProcedure,
  publicProcedure,
} from "~/server/api/trpc";

const storeFields = z.object({
  name: z.string().trim().min(1),
  handle: z.string().trim().min(1),
  bio: z.string().trim(),
  followers: z.string().trim().min(1),
  following: z.number().int().nonnegative(),
});

function slugify(name: string) {
  const base = name
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
  return base || "store";
}

function presentStore(row: {
  id: string;
  slug: string;
  name: string;
  handle: string;
  bio: string;
  followers: string;
  following: number;
  ownerId: string | null;
  owner?: { image: string | null } | null;
}) {
  return {
    id: row.id,
    slug: row.slug,
    name: row.name,
    handle: row.handle,
    bio: row.bio,
    followers: row.followers,
    following: row.following,
    ownerId: row.ownerId,
    image: row.owner?.image ?? null,
  };
}

export const storeRouter = createTRPCRouter({
  list: publicProcedure.query(async ({ ctx }) => {
    const rows = await ctx.db.store.findMany({
      orderBy: { name: "asc" },
    });
    return rows.map(presentStore);
  }),

  listShops: publicProcedure.query(async ({ ctx }) => {
    const rows = await ctx.db.store.findMany({
      where: {
        OR: [{ owner: { isStore: true } }, { ownerId: null }],
      },
      orderBy: { name: "asc" },
    });
    return rows.map(presentStore);
  }),

  bySlug: publicProcedure
    .input(z.object({ slug: z.string().min(1) }))
    .query(async ({ ctx, input }) => {
      const row = await ctx.db.store.findUnique({
        where: { slug: input.slug },
        include: {
          owner: { select: { image: true } },
          mixes: {
            orderBy: { position: "asc" },
            select: {
              slug: true,
              name: true,
              image: true,
              house: true,
              description: true,
            },
          },
        },
      });

      if (!row) {
        return null;
      }

      return {
        ...presentStore(row),
        mixes: row.mixes,
      };
    }),

  mine: protectedProcedure.query(async ({ ctx }) => {
    const row = await ctx.db.store.findUnique({
      where: { ownerId: ctx.session.user.id },
      include: { owner: { select: { image: true } } },
    });
    return row ? presentStore(row) : null;
  }),

  follow: protectedProcedure
    .input(z.object({ storeSlug: z.string().trim().min(1) }))
    .mutation(async ({ ctx, input }) => {
      const store = await ctx.db.store.findUnique({
        where: { slug: input.storeSlug },
        select: { id: true, ownerId: true },
      });
      if (!store) {
        throw new TRPCError({
          code: "NOT_FOUND",
          message: "Store not found",
        });
      }
      if (store.ownerId === ctx.session.user.id) {
        throw new TRPCError({
          code: "BAD_REQUEST",
          message: "No puedes seguir tu tienda.",
        });
      }

      const existing = await ctx.db.follow.findUnique({
        where: {
          userId_storeId: {
            userId: ctx.session.user.id,
            storeId: store.id,
          },
        },
        select: { id: true },
      });
      if (!existing) {
        await ctx.db.follow.create({
          data: {
            userId: ctx.session.user.id,
            storeId: store.id,
          },
        });
      }

      return { following: true as const };
    }),

  unfollow: protectedProcedure
    .input(z.object({ storeSlug: z.string().trim().min(1) }))
    .mutation(async ({ ctx, input }) => {
      const store = await ctx.db.store.findUnique({
        where: { slug: input.storeSlug },
        select: { id: true },
      });
      if (!store) {
        throw new TRPCError({
          code: "NOT_FOUND",
          message: "Store not found",
        });
      }

      await ctx.db.follow.deleteMany({
        where: {
          userId: ctx.session.user.id,
          storeId: store.id,
        },
      });

      return { following: false as const };
    }),

  create: protectedProcedure
    .input(storeFields)
    .mutation(async ({ ctx, input }) => {
      const existing = await ctx.db.store.findUnique({
        where: { ownerId: ctx.session.user.id },
      });
      if (existing) {
        throw new TRPCError({
          code: "CONFLICT",
          message: "You already have a store",
        });
      }

      const taken = new Set(
        (await ctx.db.store.findMany({ select: { slug: true } })).map(
          (store) => store.slug,
        ),
      );
      const base = slugify(input.name);
      let slug = base;
      let suffix = 2;
      while (taken.has(slug)) {
        slug = `${base}-${suffix}`;
        suffix += 1;
      }

      const row = await ctx.db.store.create({
        data: {
          slug,
          name: input.name,
          handle: input.handle,
          bio: input.bio,
          followers: input.followers,
          following: input.following,
          ownerId: ctx.session.user.id,
        },
      });

      return presentStore(row);
    }),

  update: protectedProcedure
    .input(storeFields.extend({ slug: z.string().min(1) }))
    .mutation(async ({ ctx, input }) => {
      const existing = await ctx.db.store.findUnique({
        where: { slug: input.slug },
      });
      if (!existing) {
        throw new TRPCError({ code: "NOT_FOUND" });
      }
      if (existing.ownerId !== ctx.session.user.id) {
        throw new TRPCError({ code: "FORBIDDEN" });
      }

      const row = await ctx.db.store.update({
        where: { slug: input.slug },
        data: {
          name: input.name,
          handle: input.handle,
          bio: input.bio,
          followers: input.followers,
          following: input.following,
        },
      });

      return presentStore(row);
    }),

  saveStart: protectedProcedure
    .input(
      z.object({
        name: z.string().trim().min(1),
        handle: z.string().trim().min(1),
        phone: z.object({
          phone: z.string().trim(),
          countryCode: z.string().trim(),
        }),
        city: z.string().trim().min(1),
        state: z.string().trim().min(1),
        country: z.string().trim().min(1),
        locale: z.enum(["en", "es"]),
        image: z.string().trim().optional(),
      }),
    )
    .mutation(async ({ ctx, input }) => {
      if (!ctx.session.user.isStore) {
        throw new TRPCError({ code: "UNAUTHORIZED" });
      }

      if (!isStartPhone(input.phone)) {
        throw new TRPCError({
          code: "BAD_REQUEST",
          message: "Escribe un número de 10 dígitos.",
        });
      }

      const handle = input.handle.startsWith("@")
        ? input.handle
        : `@${input.handle}`;
      const store = await ctx.db.store.findUnique({
        where: { ownerId: ctx.session.user.id },
        select: { id: true },
      });
      if (!store) {
        throw new TRPCError({ code: "NOT_FOUND" });
      }

      await assertPhoneAvailable(ctx.db, input.phone, { storeId: store.id });

      const taken = await ctx.db.store.findFirst({
        where: { handle, NOT: { id: store.id } },
        select: { id: true },
      });
      if (taken) {
        throw new TRPCError({
          code: "CONFLICT",
          message: "Ese username ya existe.",
        });
      }

      const current = await ctx.db.user.findUnique({
        where: { id: ctx.session.user.id },
        select: { image: true },
      });
      const image = await storeProfilePicture(
        current?.image ?? null,
        handle.replace(/^@/, ""),
        input.image,
      );

      await ctx.db.$transaction([
        ctx.db.store.update({
          where: { id: store.id },
          data: {
            name: input.name,
            handle,
            phone: input.phone.phone,
            countryCode: input.phone.countryCode,
            city: input.city,
            state: input.state,
            country: input.country,
            locale: input.locale,
          },
        }),
        ctx.db.user.update({
          where: { id: ctx.session.user.id },
          data: { image, profileReady: true },
        }),
      ]);

      const jar = await cookies();
      jar.set("hixy-locale", input.locale, {
        httpOnly: true,
        sameSite: "lax",
        path: "/",
        maxAge: 60 * 60 * 24 * 365,
        secure: process.env.NODE_ENV === "production",
      });

      return { ok: true as const };
    }),
});
