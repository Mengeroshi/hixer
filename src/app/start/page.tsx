import { redirect } from "next/navigation";

import { auth } from "~/server/auth";

export default async function StartPage() {
  const session = await auth();
  if (!session?.user) {
    redirect("/login?callbackUrl=/start");
  }

  return (
    <div className="bg-secondary-background text-foreground min-h-dvh">
      <div className="bg-surface-4 mx-auto h-dvh w-full max-w-[430px]" />
    </div>
  );
}
