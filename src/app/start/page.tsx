import { redirect } from "next/navigation";

import { StartExplorerForm } from "~/app/_components/start-explorer-form";
import { StartStoreForm } from "~/app/_components/start-store-form";
import { auth } from "~/server/auth";
import { db } from "~/server/db";

export default async function StartPage() {
  const session = await auth();
  if (!session?.user) {
    redirect("/login?callbackUrl=/start");
  }

  const user = await db.user.findUnique({
    where: { id: session.user.id },
    select: {
      name: true,
      image: true,
      isStore: true,
      username: true,
      sex: true,
      phone: true,
      countryCode: true,
      birthDate: true,
      city: true,
      state: true,
      country: true,
      locale: true,
      profileReady: true,
      store: {
        select: {
          name: true,
          handle: true,
          phone: true,
          countryCode: true,
          city: true,
          state: true,
          country: true,
          locale: true,
        },
      },
    },
  });

  if (!user) {
    // Stale JWT after the user was deleted. The route handler clears the cookie.
    redirect("/api/auth/clear-session");
  }

  if (user.profileReady) {
    redirect("/profile");
  }

  if (user.isStore) {
    return (
      <StartStoreForm
        profileReady={user.profileReady}
        image={user.image ?? ""}
        initial={{
          name: user.store?.name ?? "",
          handle: user.store?.handle ?? "",
          phone: {
            phone: user.store?.phone ?? "",
            countryCode: user.store?.countryCode ?? "+52",
          },
          city: user.store?.city ?? "",
          state: user.store?.state ?? "",
          country: user.store?.country ?? "",
          locale: user.store?.locale === "en" ? "en" : "es",
        }}
      />
    );
  }

  const sex =
    user.sex === "mujer" || user.sex === "hombre" || user.sex === "otro"
      ? user.sex
      : "";

  return (
    <StartExplorerForm
      profileReady={user.profileReady}
      image={user.image ?? ""}
      initial={{
        name: user.name ?? "",
        username: user.username ?? "",
        sex,
        phone: {
          phone: user.phone ?? "",
          countryCode: user.countryCode || "+52",
        },
        birthDate: user.birthDate
          ? user.birthDate.toISOString().slice(0, 10)
          : "",
        city: user.city ?? "",
        state: user.state ?? "",
        country: user.country ?? "",
        locale: user.locale === "en" ? "en" : "es",
      }}
    />
  );
}
