"use client";

import Link from "next/link";
import { useActionState, useState } from "react";

import { GoogleMark } from "~/app/_components/auth-provider-marks";
import { Alert, AlertDescription } from "~/components/ui/alert";
import { Button } from "~/components/ui/button";
import { Field } from "~/components/ui/field";
import { Input } from "~/components/ui/input";
import { Label } from "~/components/ui/label";
import { ToggleGroup, ToggleGroupItem } from "~/components/ui/toggle-group";
import {
  type AuthActionState,
  authenticateWithEmail,
  signInWithGoogle,
} from "~/server/auth/actions";

const initialState: AuthActionState = {};

export function SignUpForm({
  initialRole = "explore",
}: {
  initialRole?: "explore" | "store";
}) {
  const [role, setRole] = useState<"explore" | "store">(initialRole);
  const [showEmail, setShowEmail] = useState(false);
  const [emailState, emailAction, emailPending] = useActionState(
    authenticateWithEmail,
    initialState,
  );
  const [googleState, googleAction, googlePending] = useActionState(
    signInWithGoogle,
    initialState,
  );
  const error = emailState.error ?? googleState.error;

  return (
    <div className="flex flex-1 flex-col gap-5">
      <ToggleGroup
        className="bg-surface-5! w-full items-stretch rounded-base border-2 border-border p-1"
        orientation="horizontal"
        value={[role]}
        onValueChange={(next) => {
          const picked = next[0];
          if (picked === "explore" || picked === "store") {
            setRole(picked);
          }
        }}
      >
        <ToggleGroupItem
          value="explore"
          className="border-transparent! bg-transparent! shadow-none data-pressed:border-border! data-pressed:bg-surface-2! data-pressed:shadow-shadow aria-pressed:border-border! aria-pressed:bg-surface-2! aria-pressed:shadow-shadow h-auto! min-w-0 flex-1 shrink self-stretch px-3 py-3 text-center whitespace-normal"
        >
          👀 Quiero explorar Hixy
        </ToggleGroupItem>
        <ToggleGroupItem
          value="store"
          className="border-transparent! bg-transparent! shadow-none data-pressed:border-border! data-pressed:bg-surface-2! data-pressed:shadow-shadow aria-pressed:border-border! aria-pressed:bg-surface-2! aria-pressed:shadow-shadow h-auto! min-w-0 flex-1 shrink self-stretch px-3 py-3 text-center whitespace-normal"
        >
          🏪 Quiero vender en Hixy (tengo un negocio)
        </ToggleGroupItem>
      </ToggleGroup>

      <p className="text-sm">Sign up con</p>

      {error ? (
        <Alert className="bg-surface-5!">
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      ) : null}

      <form action={googleAction}>
        <input type="hidden" name="signup" value="1" />
        <input type="hidden" name="role" value={role} />
        <Button type="submit" disabled={googlePending} className="bg-surface-1! w-full">
          <GoogleMark />
          Google
        </Button>
      </form>

      <Button
        type="button"
        className="bg-surface-3! w-full"
        onClick={() => setShowEmail(true)}
      >
        Email
      </Button>

      {showEmail ? (
        <form action={emailAction} className="flex flex-col gap-3">
          <input type="hidden" name="mode" value="signup" />
          <input type="hidden" name="callbackUrl" value="/sign-up/continue" />
          {role === "store" ? (
            <input type="hidden" name="isStore" value="on" />
          ) : null}
          <Field>
            <Label htmlFor="sign-up-email">Email</Label>
            <Input
              id="sign-up-email"
              name="email"
              type="email"
              autoComplete="email"
              required
              className="bg-surface-5!"
            />
          </Field>
          <Field>
            <Label htmlFor="sign-up-password">Password</Label>
            <Input
              id="sign-up-password"
              name="password"
              type="password"
              autoComplete="new-password"
              required
              minLength={8}
              className="bg-surface-5!"
            />
          </Field>
          <Button type="submit" disabled={emailPending} className="bg-surface-2! w-full">
            Create account
          </Button>
        </form>
      ) : null}

      <p className="text-center text-sm">
        Already have an account?{" "}
        <Link href="/login" className="font-heading underline underline-offset-2">
          Sign in
        </Link>
      </p>
    </div>
  );
}
