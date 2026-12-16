"use client";

import { Tabs as TabsPrimitive } from "@base-ui/react/tabs";
import Link from "next/link";
import { useState, type ReactNode } from "react";

import { HixyBrand } from "~/app/_components/hixy-brand";
import styles from "~/app/_components/landing.module.css";
import { buttonVariants } from "~/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "~/components/ui/tabs";
import { cn } from "~/lib/utils";

export type LandingAudience = "negocios" | "clientes";

const triggerClass =
  "data-active:bg-surface-2 hover:not-data-active:border-border hover:not-data-active:bg-surface-4 relative z-10 h-full min-w-0 flex-auto cursor-pointer px-1 text-[0.8125rem] min-[360px]:px-2 min-[360px]:text-sm md:px-5 md:text-base";

// The panel spans the window, so its focus ring has to sit inside it.
const panelClass =
  "mt-0 focus-visible:ring-4 focus-visible:ring-offset-0 focus-visible:ring-inset";

export function LandingShell({
  initialAudience,
  signedIn,
  business,
  customer,
}: {
  initialAudience: LandingAudience;
  signedIn: boolean;
  business: ReactNode;
  customer: ReactNode;
}) {
  const [audience, setAudience] = useState(initialAudience);

  function pickAudience(next: unknown) {
    if (next !== "negocios" && next !== "clientes") return;
    setAudience(next);
    // Keeps each side of the page shareable without a server round trip.
    window.history.replaceState(null, "", `/home?para=${next}`);
    window.scrollTo({ top: 0, behavior: "instant" });
  }

  return (
    <div
      lang="es"
      className="bg-background text-foreground selection:bg-foreground selection:text-background min-h-dvh"
    >
      <Tabs value={audience} onValueChange={pickAudience}>
        {/* On phones the negative offset lets the logo row scroll away and keeps the switch. */}
        <header className="border-border bg-surface-4 sticky -top-14 z-30 border-b-2 md:top-0">
          <div className="mx-auto grid max-w-6xl grid-cols-[1fr_auto] items-center px-5 md:h-20 md:grid-cols-[1fr_auto_1fr] md:px-10">
            <Link
              href="/home"
              aria-label="Hixy, inicio"
              className="flex h-16 w-fit items-center md:col-start-1 md:row-start-1"
            >
              <HixyBrand textClassName="text-2xl" />
            </Link>
            <TabsList
              aria-label="¿Para quién es Hixy?"
              className={cn(
                "bg-surface-5! shadow-shadow relative col-span-2 row-start-2 mb-4 flex h-14 w-full md:col-span-1 md:col-start-2 md:row-start-1 md:mb-0 md:h-12 md:w-auto",
                styles.switch,
              )}
            >
              {/* Slides to the side you pick. Until it is measured, the active tab paints itself. */}
              <TabsPrimitive.Indicator
                className={cn(
                  "border-border bg-surface-2 rounded-base absolute inset-y-1 left-0 border-2",
                  styles.thumb,
                )}
              />
              <TabsTrigger value="negocios" className={triggerClass}>
                Soy un negocio
              </TabsTrigger>
              <TabsTrigger value="clientes" className={triggerClass}>
                Quiero pagar con Hixy
              </TabsTrigger>
            </TabsList>
            <Link
              href={signedIn ? "/" : "/login"}
              className={cn(
                buttonVariants({ variant: "noShadow" }),
                "bg-surface-5! hover:bg-surface-3! h-11 justify-self-end md:col-start-3 md:row-start-1",
              )}
            >
              {signedIn ? "Ir a Hixy" : "Entrar"}
            </Link>
          </div>
        </header>

        <main>
          <TabsContent value="negocios" keepMounted className={panelClass}>
            {business}
          </TabsContent>
          <TabsContent value="clientes" keepMounted className={panelClass}>
            {customer}
          </TabsContent>
        </main>
      </Tabs>
    </div>
  );
}
