"use server";

import { hash } from "bcryptjs";
import { AuthError } from "next-auth";
import { redirect } from "next/navigation";
import { z } from "zod";

import { env } from "~/env";
import { signIn, signOut } from "~/server/auth";
import { db } from "~/server/db";
import { ensureOwnedStore } from "~/server/owned-store";
import {
  deleteSignupCookie,
  JUST_SIGNED_UP_COOKIE,
  setSignupCookie,
  SIGNUP_ROLE_COOKIE,
} from "~/server/auth/signup-cookie";

const emailAuthSchema = z.object({
  email: z.string().email(),
  password: z.string().min(8, "Password must be at least 8 characters"),
  isStore: z.boolean(),
  mode: z.enum(["signin", "signup"]),
});

export type AuthActionState = {
  error?: string;
};

function formString(formData: FormData, key: string) {
  const value = formData.get(key);
  return typeof value === "string" ? value : "";
}

function formValues(formData: FormData) {
  const mode = formString(formData, "mode");
  return {
    email: formString(formData, "email"),
    password: formString(formData, "password"),
    isStore: formData.get("isStore") === "on",
    mode: mode === "signup" ? "signup" : "signin",
  };
}

function safeRedirectTo(formData: FormData) {
  const value = formString(formData, "callbackUrl");
  if (value.startsWith("/") && !value.startsWith("//")) {
    return value;
  }
  return "/profile";
}

async function signInCredentials(
  email: string,
  password: string,
  redirectTo: string,
) {
  try {
    await signIn("credentials", {
      email,
      password,
      redirectTo,
    });
  } catch (error) {
    if (error instanceof AuthError) {
      return { error: "Invalid email or password" } satisfies AuthActionState;
    }
    throw error;
  }

  return {};
}

export async function authenticateWithEmail(
  _prev: AuthActionState,
  formData: FormData,
): Promise<AuthActionState> {
  const parsed = emailAuthSchema.safeParse(formValues(formData));
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Invalid details" };
  }

  const email = parsed.data.email.toLowerCase();
  const redirectTo = safeRedirectTo(formData);

  if (parsed.data.mode === "signin") {
    return signInCredentials(email, parsed.data.password, redirectTo);
  }

  const existing = await db.user.findUnique({ where: { email } });
  if (existing) {
    return {
      error: "An account with this email already exists. Sign in instead.",
    };
  }

  const passwordHash = await hash(parsed.data.password, 10);
  const user = await db.user.create({
    data: {
      email,
      passwordHash,
      isStore: parsed.data.isStore,
    },
  });
  await ensureOwnedStore(user);
  await setSignupCookie(JUST_SIGNED_UP_COOKIE, "1");

  try {
    await signIn("credentials", {
      email,
      password: parsed.data.password,
      redirectTo,
    });
  } catch (error) {
    if (error instanceof AuthError) {
      await deleteSignupCookie(JUST_SIGNED_UP_COOKIE);
      return { error: "Could not sign you in after creating the account" };
    }
    throw error;
  }

  return {};
}

async function signInWithProvider(
  provider: "google",
  configured: boolean,
  missingMessage: string,
  formData: FormData,
): Promise<AuthActionState> {
  if (!configured) {
    return { error: missingMessage };
  }

  const fromSignUp = formData.get("signup") === "1";
  if (fromSignUp) {
    const role = formData.get("role") === "store" ? "store" : "explore";
    await setSignupCookie(SIGNUP_ROLE_COOKIE, role);
  }

  await signIn(provider, {
    redirectTo: fromSignUp ? "/sign-up/continue" : safeRedirectTo(formData),
  });

  return {};
}

export async function signInWithGoogle(
  _prev: AuthActionState,
  formData: FormData,
): Promise<AuthActionState> {
  return signInWithProvider(
    "google",
    Boolean(env.AUTH_GOOGLE_ID && env.AUTH_GOOGLE_SECRET),
    "Google sign-in is not configured yet.",
    formData,
  );
}

export async function signOutAction() {
  await signOut({ redirectTo: "/login" });
}

export async function finishSignUp() {
  await deleteSignupCookie(JUST_SIGNED_UP_COOKIE);
  redirect("/start");
}
