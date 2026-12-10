import "~/styles/globals.css";

import { type Metadata } from "next";
import { Geist } from "next/font/google";
import { cookies } from "next/headers";

import { CartAccountSync } from "~/app/_components/cart-account-sync";
import { StoreOrdersBar } from "~/app/_components/store-orders-bar";
import { ViewCartBar } from "~/app/_components/view-cart-bar";
import { Toaster } from "~/components/ui/toast";
import { auth } from "~/server/auth";
import { TRPCReactProvider } from "~/trpc/react";

export const metadata: Metadata = {
  title: "Hixy",
  description: "Hixy is where stores share mixes. Afterglow is one of them.",
  icons: [{ rel: "icon", url: "/favicon.ico" }],
};

const geist = Geist({
  subsets: ["latin"],
  variable: "--font-geist-sans",
});

export default async function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  const locale = (await cookies()).get("hixy-locale")?.value;
  const lang = locale === "es" || locale === "en" ? locale : "en";
  const session = await auth();

  return (
    <html lang={lang} className={`${geist.variable}`}>
      <body className="relative isolate">
        <TRPCReactProvider>
          <CartAccountSync signedIn={Boolean(session?.user)} />
          {children}
          {session?.user?.isStore ? (
            <StoreOrdersBar />
          ) : (
            <ViewCartBar signedIn={Boolean(session?.user)} />
          )}
          <Toaster />
        </TRPCReactProvider>
      </body>
    </html>
  );
}
