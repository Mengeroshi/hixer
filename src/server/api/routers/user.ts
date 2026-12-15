import { TRPCError } from "@trpc/server";
import { cookies } from "next/headers";
import { z } from "zod";

import { isStartPhone } from "~/lib/phone";
import { foldSearchText } from "~/lib/search-fold";
import { assertPhoneAvailable } from "~/server/account-phone";
import {
  createTRPCRouter,
  protectedProcedure,
  publicProcedure,
} from "~/server/api/trpc";
import { storeProfilePicture } from "~/server/profile-image";

const explorerInput = z.object({
  name: z.string().trim().min(1),
  username: z.string().trim(),
  sex: z.enum(["mujer", "hombre", "otro"]),
  phone: z.object({
    phone: z.string().trim(),
    countryCode: z.string().trim(),
  }),
  birthDate: z.string().trim(),
  city: z.string().trim().min(1),
  state: z.string().trim().min(1),
  country: z.string().trim().min(1),
  locale: z.enum(["en", "es"]).optional(),
  image: z.string().trim().optional(),
});

function mexicoToday() {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/Mexico_City",
  }).format(new Date());
}

const searchPersonSelect = {
  id: true,
  username: true,
  phone: true,
  name: true,
  image: true,
} as const;

export const userRouter = createTRPCRouter({
  me: protectedProcedure.query(async ({ ctx }) => {
    const user = await ctx.db.user.findUnique({
      where: { id: ctx.session.user.id },
      select: {
        phone: true,
        countryCode: true,
        username: true,
        name: true,
        image: true,
        points: true,
      },
    });
    if (!user) {
      throw new TRPCError({ code: "UNAUTHORIZED" });
    }
    return {
      phone: user.phone ?? "",
      countryCode: user.countryCode || "+52",
      username: user.username ?? "",
      name: user.name ?? "",
      image: user.image ?? null,
      points: user.points,
    };
  }),

  byUsername: publicProcedure
    .input(z.object({ username: z.string().trim().min(1) }))
    .query(async ({ ctx, input }) => {
      const username = input.username.replace(/^@/, "").trim().toLowerCase();
      if (!username) {
        return null;
      }

      const user = await ctx.db.user.findFirst({
        where: {
          username,
          isStore: false,
        },
        select: {
          username: true,
          name: true,
          image: true,
          authoredMixes: {
            orderBy: { createdAt: "desc" },
            take: 30,
            select: {
              slug: true,
              name: true,
              image: true,
            },
          },
        },
      });

      if (!user?.username) {
        return null;
      }

      return {
        username: user.username,
        name: user.name?.trim() ? user.name.trim() : "",
        image: user.image ?? null,
        mixes: user.authoredMixes,
      };
    }),

  /** Compact people list for instant client-side `@` filtering on split. */
  searchIndex: protectedProcedure.query(async ({ ctx }) => {
    const rows = await ctx.db.user.findMany({
      where: {
        NOT: { id: ctx.session.user.id },
        username: { not: null },
      },
      take: 400,
      orderBy: { username: "asc" },
      select: {
        ...searchPersonSelect,
        store: { select: { handle: true, name: true } },
      },
    });

    return rows
      .filter((row) => Boolean(row.username))
      .map((row) => ({
        id: row.id,
        username: row.username,
        phone: row.phone,
        name: row.name,
        image: row.image,
        handle: row.store?.handle?.replace(/^@/, "") ?? null,
        storeName: row.store?.name ?? null,
      }));
  }),

  search: protectedProcedure
    .input(
      z.object({
        mode: z.enum(["username", "phone"]),
        query: z.string().trim(),
      }),
    )
    .query(async ({ ctx, input }) => {
      const query = input.query.trim();
      if (!query) {
        return [];
      }

      if (input.mode === "username") {
        const term = query.replace(/^@/, "").trim().toLowerCase();
        if (!term) {
          return [];
        }
        // Fallback server search (phone mode is primary; `@` uses searchIndex).
        const folded = foldSearchText(term);
        const handleAt = `@${folded}`;

        return ctx.db.$queryRaw<
          Array<{
            id: string
            username: string | null
            phone: string | null
            name: string | null
            image: string | null
          }>
        >`
          SELECT u.id, u.username, u.phone, u.name, u.image
          FROM "User" u
          LEFT JOIN "Store" s ON s."ownerId" = u.id
          WHERE u.id <> ${ctx.session.user.id}
            AND u.username IS NOT NULL
            AND u.username <> ''
            AND (
              u.username LIKE ${`${folded}%`}
              OR u.username LIKE ${`%${folded}%`}
              OR strpos(
                translate(
                  lower(coalesce(u.name, '')),
                  'áàäâãéèëêíìïîóòöôõúùüûñçÁÀÄÂÃÉÈËÊÍÌÏÎÓÒÖÔÕÚÙÜÛÑÇ',
                  'aaaaaeeeeiiiiooooouuuuncaaaaaeeeeiiiiooooouuuunc'
                ),
                ${folded}
              ) > 0
              OR lower(replace(coalesce(s.handle, ''), '@', '')) LIKE ${`%${folded}%`}
              OR lower(coalesce(s.handle, '')) = ${folded}
              OR lower(coalesce(s.handle, '')) = ${handleAt}
              OR lower(coalesce(s.name, '')) LIKE ${`%${folded}%`}
            )
          ORDER BY
            CASE
              WHEN u.username = ${folded} THEN 0
              WHEN u.username LIKE ${`${folded}%`} THEN 1
              WHEN u.username LIKE ${`%${folded}%`} THEN 2
              ELSE 3
            END,
            u.username ASC
          LIMIT 8
        `;
      }

      const phone = query.replace(/\D/g, "").slice(0, 10);
      if (!phone) {
        return [];
      }
      return ctx.db.user.findMany({
        where: {
          phone: { startsWith: phone },
          NOT: { id: ctx.session.user.id },
        },
        take: 8,
        select: searchPersonSelect,
        orderBy: { phone: "asc" },
      });
    }),

  saveStart: protectedProcedure
    .input(explorerInput)
    .mutation(async ({ ctx, input }) => {
      if (ctx.session.user.isStore) {
        throw new TRPCError({ code: "UNAUTHORIZED" });
      }

      if (!isStartPhone(input.phone)) {
        throw new TRPCError({
          code: "BAD_REQUEST",
          message: "Escribe un número de 10 dígitos.",
        });
      }

      if (
        !/^\d{4}-\d{2}-\d{2}$/.test(input.birthDate) ||
        input.birthDate >= mexicoToday()
      ) {
        throw new TRPCError({
          code: "BAD_REQUEST",
          message: "Elige una fecha de nacimiento.",
        });
      }

      const username = input.username.toLowerCase();
      if (!/^[a-z0-9.]{3,20}$/.test(username)) {
        throw new TRPCError({
          code: "BAD_REQUEST",
          message: "Usa de 3 a 20 letras, números o puntos.",
        });
      }

      await assertPhoneAvailable(ctx.db, input.phone, {
        userId: ctx.session.user.id,
      });

      const taken = await ctx.db.user.findFirst({
        where: { username, NOT: { id: ctx.session.user.id } },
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
        username,
        input.image,
      );

      await ctx.db.user.update({
        where: { id: ctx.session.user.id },
        data: {
          name: input.name,
          username,
          sex: input.sex,
          phone: input.phone.phone,
          countryCode: input.phone.countryCode,
          birthDate: new Date(`${input.birthDate}T00:00:00.000Z`),
          city: input.city,
          state: input.state,
          country: input.country,
          image,
          profileReady: true,
          ...(input.locale ? { locale: input.locale } : {}),
        },
      });

      if (input.locale) {
        const jar = await cookies();
        jar.set("hixy-locale", input.locale, {
          httpOnly: true,
          sameSite: "lax",
          path: "/",
          maxAge: 60 * 60 * 24 * 365,
          secure: process.env.NODE_ENV === "production",
        });
      }

      return { ok: true as const };
    }),

  deleteAccount: protectedProcedure.mutation(async ({ ctx }) => {
    const userId = ctx.session.user.id;

    await ctx.db.$transaction(async (tx) => {
      const store = await tx.store.findUnique({
        where: { ownerId: userId },
        select: { id: true },
      });
      if (store) {
        await tx.store.delete({ where: { id: store.id } });
      }
      await tx.user.delete({ where: { id: userId } });
    });

    const jar = await cookies();
    jar.delete("hixy-locale");

    return { ok: true as const };
  }),
});
