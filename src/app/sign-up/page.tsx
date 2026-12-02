import { redirect } from "next/navigation";

import { SignUpForm } from "~/app/_components/sign-up-form";
import { auth } from "~/server/auth";

export default async function SignUpPage() {
  const session = await auth();
  if (session?.user) {
    redirect("/sign-up/continue");
  }

  return (
    <div className="bg-secondary-background text-foreground min-h-dvh">
      <div className="bg-surface-4 mx-auto flex h-dvh w-full max-w-[430px] flex-col overflow-y-auto px-4 pt-8 pb-6">
        <header className="border-border bg-surface-3 shadow-shadow rounded-base mb-8 border-2 px-4 py-4">
          <h1 className="font-heading text-3xl">Registrate.</h1>
        </header>

        <SignUpForm />
      </div>
    </div>
  );
}
