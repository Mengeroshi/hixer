import { redirect } from "next/navigation";

import { HixyBrand } from "~/app/_components/hixy-brand";
import { SignUpForm } from "~/app/_components/sign-up-form";
import { auth } from "~/server/auth";
import { db } from "~/server/db";

export default async function SignUpPage({
  searchParams,
}: {
  searchParams: Promise<{ role?: string | string[] }>;
}) {
  const { role } = await searchParams;
  const session = await auth();
  if (session?.user) {
    const user = await db.user.findUnique({
      where: { id: session.user.id },
      select: { profileReady: true },
    });
    if (user?.profileReady !== false) {
      redirect("/sign-up/continue");
    }
  }

  return (
    <div className="bg-background text-foreground min-h-dvh">
      <div className="bg-surface-4 mx-auto flex h-dvh w-full max-w-[430px] flex-col overflow-y-auto px-4 pt-8 pb-6">
        <header className="border-border bg-surface-3! shadow-shadow rounded-base mb-8 border-2 px-4 py-4">
          <HixyBrand textClassName="text-3xl" />
          <h1 className="font-heading mt-3 text-3xl">Registrate.</h1>
        </header>

        <SignUpForm initialRole={role === "store" ? "store" : "explore"} />
      </div>
    </div>
  );
}
