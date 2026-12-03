import { PrismaAdapter } from "@auth/prisma-adapter";
import { compare } from "bcryptjs";
import { type DefaultSession, type NextAuthConfig } from "next-auth";
import Credentials from "next-auth/providers/credentials";
import Google from "next-auth/providers/google";
import { z } from "zod";

import { env } from "~/env";
import { db } from "~/server/db";
import { usernameFromGoogle } from "~/server/auth/google-profile";
import {
  deleteSignupCookie,
  JUST_SIGNED_UP_COOKIE,
  readSignupCookie,
  setSignupCookie,
  SIGNUP_ROLE_COOKIE,
} from "~/server/auth/signup-cookie";

/**
 * Module augmentation for `next-auth` types. Allows us to add custom properties to the `session`
 * object and keep type safety.
 *
 * @see https://next-auth.js.org/getting-started/typescript#module-augmentation
 */
declare module "next-auth" {
  interface Session extends DefaultSession {
    user: {
      id: string;
      isStore: boolean;
    } & DefaultSession["user"];
  }

  interface User {
    isStore?: boolean;
  }
}

const credentialsSchema = z.object({
  email: z.string().email(),
  password: z.string().min(8),
});

/**
 * Options for NextAuth.js used to configure adapters, providers, callbacks, etc.
 *
 * @see https://next-auth.js.org/configuration/options
 */
export const authConfig = {
  providers: [
    ...(env.AUTH_GOOGLE_ID && env.AUTH_GOOGLE_SECRET
      ? [
          Google({
            clientId: env.AUTH_GOOGLE_ID,
            clientSecret: env.AUTH_GOOGLE_SECRET,
          }),
        ]
      : []),
    Credentials({
      credentials: {
        email: { label: "Email", type: "email" },
        password: { label: "Password", type: "password" },
      },
      authorize: async (credentials) => {
        const parsed = credentialsSchema.safeParse(credentials);
        if (!parsed.success) {
          return null;
        }

        const email = parsed.data.email.toLowerCase();
        const user = await db.user.findUnique({ where: { email } });
        if (!user?.passwordHash) {
          return null;
        }

        const valid = await compare(parsed.data.password, user.passwordHash);
        if (!valid) {
          return null;
        }

        return {
          id: user.id,
          email: user.email,
          name: user.name,
          image: user.image,
          isStore: user.isStore,
        };
      },
    }),
  ],
  adapter: PrismaAdapter(db),
  session: {
    strategy: "jwt",
  },
  pages: {
    signIn: "/login",
  },
  callbacks: {
    jwt: async ({ token, user, account, isNewUser }) => {
      if (!user) {
        return token;
      }

      token.sub = user.id;
      const provider = account?.provider;
      if (provider === "google" && user.id) {
        if (isNewUser) {
          const role = await readSignupCookie(SIGNUP_ROLE_COOKIE);
          const username = usernameFromGoogle(user.email, user.name);
          const taken = username
            ? await db.user.findFirst({
                where: { username, NOT: { id: user.id } },
                select: { id: true },
              })
            : null;
          await db.user.update({
            where: { id: user.id },
            data: {
              isStore: role === "store",
              profileReady: false,
              ...(username && !taken ? { username } : {}),
            },
          });
          const { ensureOwnedStore } = await import("~/server/owned-store");
          await ensureOwnedStore({
            id: user.id,
            name: user.name,
            email: user.email,
          });
          await setSignupCookie(JUST_SIGNED_UP_COOKIE, "1");
        }

        await deleteSignupCookie(SIGNUP_ROLE_COOKIE);
        const row = await db.user.findUnique({
          where: { id: user.id },
          select: { isStore: true },
        });
        token.isStore = Boolean(row?.isStore);
        return token;
      }

      token.isStore = Boolean(user.isStore);
      return token;
    },
    session: ({ session, token }) => ({
      ...session,
      user: {
        ...session.user,
        id: token.sub!,
        isStore: Boolean(token.isStore),
      },
    }),
  },
} satisfies NextAuthConfig;
