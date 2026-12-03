import { redirect } from "next/navigation";

import {
  FinishSignUp,
  ResumeSignIn,
} from "~/app/sign-up/continue/finish-sign-up";
import { auth } from "~/server/auth";
import {
  AUTH_NEXT_COOKIE,
  JUST_SIGNED_UP_COOKIE,
  readSignupCookie,
} from "~/server/auth/signup-cookie";

export default async function SignUpContinuePage() {
  const session = await auth();
  if (!session?.user) {
    redirect("/login?callbackUrl=/sign-up/continue");
  }

  const justSignedUp = await readSignupCookie(JUST_SIGNED_UP_COOKIE);
  if (justSignedUp) {
    return <FinishSignUp />;
  }

  const next = await readSignupCookie(AUTH_NEXT_COOKIE);
  if (next) {
    return <ResumeSignIn />;
  }

  if (session.user.isStore) {
    redirect("/profile");
  }

  redirect("/");
}
