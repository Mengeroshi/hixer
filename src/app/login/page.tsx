import { redirect } from "next/navigation";

import { HixyBrand } from "~/app/_components/hixy-brand";
import { LoginForm } from "~/app/_components/login-form";
import { auth } from "~/server/auth";

const authErrors: Record<string, string> = {
  CredentialsSignin: "Invalid email or password",
  AccessDenied: "Access denied",
  Configuration: "Auth is not configured yet. Set AUTH_SECRET.",
  OAuthAccountNotLinked:
    "An account with this email already exists. Sign in with email.",
  Default: "Something went wrong while signing in",
};

function safeCallbackUrl(value: string | undefined) {
  if (
    value?.startsWith("/") &&
    !value.startsWith("//") &&
    !value.startsWith("/login") &&
    !value.startsWith("/api/auth")
  ) {
    return value;
  }
  return "/profile";
}

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; callbackUrl?: string }>;
}) {
  const params = await searchParams;
  const callbackUrl = safeCallbackUrl(params.callbackUrl);
  const session = await auth();
  if (session?.user) {
    redirect(callbackUrl);
  }

  const authError = params.error
    ? (authErrors[params.error] ?? authErrors.Default)
    : undefined;

  return (
    <div className="bg-background text-foreground min-h-dvh">
      <div className="bg-surface-3 mx-auto flex h-dvh w-full max-w-[430px] flex-col overflow-y-auto px-4 pt-8 pb-6">
        <header className="border-border bg-surface-4! shadow-shadow rounded-base mb-8 border-2 px-4 py-4">
          <h1>
            <HixyBrand textClassName="text-3xl" />
          </h1>
          <p className="mt-2 text-sm">
            Sign in to follow stores, save mixes, or run your own shop.
          </p>
        </header>
        <LoginForm authError={authError} callbackUrl={callbackUrl} />
      </div>
    </div>
  );
}
