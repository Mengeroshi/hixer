"use client";

import Link from "next/link";
import { useActionState, useState } from "react";

import { GoogleMark } from "~/app/_components/auth-provider-marks";
import { Button } from "~/components/ui/button";
import { Tabs, TabsList, TabsTrigger } from "~/components/ui/tabs";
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

function RoleTabs({
  isStore,
  onChange,
}: {
  isStore: boolean;
  onChange: (next: boolean) => void;
}) {
  return (
    <Tabs
      className="w-full"
      value={isStore ? "store" : "explore"}
      onValueChange={(value) => onChange(value === "store")}
    >
      <TabsList className="bg-surface-3 grid w-full grid-cols-2">
        <TabsTrigger value="explore">👀 Explore Hixy</TabsTrigger>
        <TabsTrigger value="store">🏪 I&apos;m a store</TabsTrigger>
      </TabsList>
    </Tabs>
  );
}

export function LoginForm({
  authError,
  callbackUrl = "/profile",
}: {
  authError?: string;
  callbackUrl?: string;
}) {
  const [mode, setMode] = useState<"signin" | "signup">("signin");
  const [isStore, setIsStore] = useState(false);
  const [state, formAction, pending] = useActionState(
    authenticateWithEmail,
    initialState,
  );
  const [googleState, googleAction, googlePending] = useActionState(
    signInWithGoogle,
    initialState,
  );
  const error = state.error ?? googleState.error ?? authError;
  const demoSignIn = mode === "signin";
  const [email, setEmail] = useState("");
  const [emailMode, setEmailMode] = useState(mode);
  const shownEmail = emailMode === mode ? email : "";
  const emailReady = EMAIL_OK.test(shownEmail);

  return (
    <div className="flex flex-1 flex-col gap-5">
      {mode === "signup" ? (
        <RoleTabs isStore={isStore} onChange={setIsStore} />
      ) : null}
      <form action={googleAction}>
        <input type="hidden" name="callbackUrl" value={callbackUrl} />
        <Button
          type="submit"
          disabled={googlePending}
          className="h-12 w-full rounded-xl"
        >
          <GoogleMark />
          Google
        </Button>
      </form>

      <form action={formAction} className="flex flex-col gap-3">
        <input type="hidden" name="callbackUrl" value={callbackUrl} />
        <input type="hidden" name="mode" value={mode} />
        <label className="flex flex-col gap-1.5">
          <span className="font-heading text-sm">Email</span>
          <input
            name="email"
            type="email"
            autoComplete="email"
            required
            value={shownEmail}
            onChange={(event) => {
              setEmailMode(mode);
              setEmail(event.target.value);
            }}
            className="border-border bg-surface-5 h-12 rounded-xl border-2 px-3 text-sm outline-none focus-visible:ring-2 focus-visible:ring-black"
          />
        </label>
        {emailReady ? (
          <label className="flex flex-col gap-1.5">
            <span className="font-heading text-sm">Password</span>
            <input
              key={`password-${mode}`}
              name="password"
              type="password"
              autoComplete={
                mode === "signin" ? "current-password" : "new-password"
              }
              required
              minLength={8}
              defaultValue={
                demoSignIn && shownEmail === DEMO_SIGNIN.email
                  ? DEMO_SIGNIN.password
                  : undefined
              }
              className="border-border bg-surface-5 h-12 rounded-xl border-2 px-3 text-sm outline-none focus-visible:ring-2 focus-visible:ring-black"
            />
          </label>
        ) : null}

        {mode === "signup" ? (
          <input type="hidden" name="isStore" value={isStore ? "on" : "off"} />
        ) : null}

        {error ? (
          <p className="border-border bg-main rounded-xl border-2 px-3 py-2 text-sm">
            {error}
          </p>
        ) : null}

        <Button
          type="submit"
          disabled={pending}
          className="mt-1 h-12 w-full rounded-xl"
        >
          {pending
            ? "Working…"
            : mode === "signin"
              ? "Sign in"
              : "Create account"}
        </Button>
      </form>

      <p className="text-center text-sm">
        {mode === "signin" ? (
          <>
            No account yet?{" "}
            <button
              type="button"
              className="font-heading underline underline-offset-2"
              onClick={() => {
                setIsStore(false);
                setMode("signup");
              }}
            >
              Create one
            </button>
          </>
        ) : (
          <>
            Already have an account?{" "}
            <button
              type="button"
              className="font-heading underline underline-offset-2"
              onClick={() => setMode("signin")}
            >
              Sign in
            </button>
          </>
        )}
      </p>

      <p className="text-center text-sm">
        <Link href="/" className="font-heading underline underline-offset-2">
          Back to Hixy
        </Link>
      </p>
    </div>
  );
}
