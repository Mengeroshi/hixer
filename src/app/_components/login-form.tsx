"use client";

import Link from "next/link";
import { useActionState, useState } from "react";

import { GoogleMark } from "~/app/_components/auth-provider-marks";
import { Button } from "~/components/ui/button";
import {
  type AuthActionState,
  authenticateWithEmail,
  signInWithGoogle,
} from "~/server/auth/actions";

const initialState: AuthActionState = {};
const EMAIL_OK = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** Demo customer from prisma/seed. Password fills once this email is typed. */
const DEMO_SIGNIN = {
  email: "mina@hixy.local",
  password: "mina12345",
} as const;

export function LoginForm({
  authError,
  callbackUrl = "/profile",
}: {
  authError?: string;
  callbackUrl?: string;
}) {
  const [state, formAction, pending] = useActionState(
    authenticateWithEmail,
    initialState,
  );
  const [googleState, googleAction, googlePending] = useActionState(
    signInWithGoogle,
    initialState,
  );
  const error = state.error ?? googleState.error ?? authError;
  const [email, setEmail] = useState("");
  const emailReady = EMAIL_OK.test(email);

  return (
    <div className="flex flex-1 flex-col gap-5">
      <form action={googleAction}>
        <input type="hidden" name="callbackUrl" value={callbackUrl} />
        <Button
          type="submit"
          disabled={googlePending}
          className="bg-surface-1! h-12 w-full rounded-xl"
        >
          <GoogleMark />
          Google
        </Button>
      </form>

      <form action={formAction} className="flex flex-col gap-3">
        <input type="hidden" name="callbackUrl" value={callbackUrl} />
        <input type="hidden" name="mode" value="signin" />
        <label className="flex flex-col gap-1.5">
          <span className="font-heading text-sm">Email</span>
          <input
            name="email"
            type="email"
            autoComplete="email"
            required
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            className="border-border bg-surface-5! h-12 rounded-xl border-2 px-3 text-sm outline-none focus-visible:ring-2 focus-visible:ring-black"
          />
        </label>
        {emailReady ? (
          <label className="flex flex-col gap-1.5">
            <span className="font-heading text-sm">Password</span>
            <input
              name="password"
              type="password"
              autoComplete="current-password"
              required
              minLength={8}
              defaultValue={
                email === DEMO_SIGNIN.email ? DEMO_SIGNIN.password : undefined
              }
              className="border-border bg-surface-5! h-12 rounded-xl border-2 px-3 text-sm outline-none focus-visible:ring-2 focus-visible:ring-black"
            />
          </label>
        ) : null}

        {error ? (
          <p className="border-border bg-surface-4! rounded-xl border-2 px-3 py-2 text-sm">
            {error}
          </p>
        ) : null}

        <Button
          type="submit"
          disabled={pending}
          className="bg-surface-2! mt-1 h-12 w-full rounded-xl"
        >
          {pending ? "Working…" : "Sign in"}
        </Button>
      </form>

      <p className="text-center text-sm">
        No account yet?{" "}
        <Link
          href="/sign-up"
          className="font-heading underline underline-offset-2"
        >
          Create one
        </Link>
      </p>

      <p className="text-center text-sm">
        <Link href="/" className="font-heading underline underline-offset-2">
          Back to Hixy
        </Link>
      </p>
    </div>
  );
}
