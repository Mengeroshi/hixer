"use client";

import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { Check, Heart, Pointer, RotateCcw } from "lucide-react";

import styles from "~/app/_components/landing.module.css";
import { ProfileBlobatar } from "~/app/_components/profile-avatar";
import { Button } from "~/components/ui/button";
import { Tabs, TabsList, TabsTrigger } from "~/components/ui/tabs";
import { ToggleGroup, ToggleGroupItem } from "~/components/ui/toggle-group";
import { formatMoney } from "~/lib/cart";
import { cn } from "~/lib/utils";

const menu = [
  {
    id: "yuzu",
    name: "Soda de yuzu",
    price: 65,
    likes: 128,
    photo: "/mixes/yuzu-cream-soda.jpg",
    description: "Yuzu, soda y crema batida con una rodaja de limón.",
    surface: "bg-surface-3",
  },
  {
    id: "pistache",
    name: "Helado de pistache",
    price: 70,
    likes: 94,
    photo: "/mixes/velvet-warm-pistachio-drizzle.jpg",
    description: "Pistache con miel tibia y pistaches tostados.",
    surface: "bg-surface-2",
  },
  {
    id: "jamaica",
    name: "Flotante de jamaica",
    price: 62,
    likes: 211,
    photo: "/mixes/test-hibiscus-float.jpg",
    description: "Agua de jamaica bien fría con helado de vainilla.",
    surface: "bg-surface-4",
  },
  {
    id: "ajonjoli",
    name: "Cono de ajonjolí",
    price: 68,
    likes: 77,
    photo: "/mixes/velvet-black-sesame-cone.jpg",
    description: "Helado de ajonjolí negro en cono de carbón.",
    surface: "bg-surface-5",
  },
] as const;

/** The app's generated avatar, scaled to whatever circle it sits in. */
export function Face({
  name,
  className,
}: {
  name: string;
  className?: string;
}) {
  return (
    <span
      className={cn(
        "border-border block shrink-0 overflow-hidden rounded-full border-2 [&>*]:size-full! [&>*]:max-w-none",
        className,
      )}
    >
      <ProfileBlobatar name={name} size={96} />
    </span>
  );
}

/**
 * A text-only menu. Each line turns into the mix card the app shows. A hand
 * taps through the lines on its own, until the visitor picks one.
 */
export function MenuDemo() {
  const [picked, setPicked] = useState(0);
  const [reaching, setReaching] = useState(false);
  const [onScreen, setOnScreen] = useState(false);
  const [hovering, setHovering] = useState(false);
  const [taken, setTaken] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);

  const mix = menu[picked] ?? menu[0];
  const next = (picked + 1) % menu.length;
  const running = onScreen && !hovering && !taken;

  useEffect(() => {
    const root = rootRef.current;
    if (!root) return;
    const observer = new IntersectionObserver(
      ([entry]) => setOnScreen(entry?.isIntersecting ?? false),
      { threshold: 0.3 },
    );
    observer.observe(root);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (!running) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const reach = setTimeout(() => setReaching(true), 1700);
    const tap = setTimeout(() => {
      setPicked(next);
      setReaching(false);
    }, 2250);
    return () => {
      clearTimeout(reach);
      clearTimeout(tap);
      setReaching(false);
    };
  }, [running, next]);

  return (
    <Tabs
      ref={rootRef}
      value={menu[picked]?.id}
      onValueChange={(id) => {
        setTaken(true);
        setPicked(menu.findIndex((item) => item.id === id));
      }}
      orientation="vertical"
      className="grid! grid-cols-[minmax(0,1fr)] items-stretch! gap-8! md:grid-cols-2 md:gap-10! lg:grid-cols-[minmax(0,1fr)_26rem] lg:gap-14!"
    >
      <TabsList
        aria-label="Menú de ejemplo"
        className="bg-secondary-background! relative h-auto! w-full p-3! md:p-5!"
        onClick={() => setTaken(true)}
        // Scrolling under a still mouse also fires this, so only real movement counts.
        onPointerMove={(event) => {
          if (event.pointerType !== "mouse") return;
          if (event.movementX || event.movementY) setHovering(true);
        }}
        onPointerLeave={() => setHovering(false)}
      >
        {menu.map((item) => (
          <TabsTrigger
            key={item.id}
            value={item.id}
            id={`menu-tab-${item.id}`}
            aria-controls="menu-demo-card"
            className="data-active:bg-surface-2! hover:bg-surface-5 min-h-14 flex-1 cursor-pointer gap-2 px-2 text-[0.9375rem] font-medium data-active:font-bold min-[360px]:gap-3 min-[360px]:px-3 min-[360px]:text-base md:px-5 lg:text-2xl"
          >
            <span className="truncate">{item.name}</span>
            <span
              aria-hidden
              className="border-foreground/50 min-w-2 flex-1 translate-y-1 border-b-2 border-dotted"
            />
            <span className="tabular-nums">{formatMoney(item.price)}</span>
          </TabsTrigger>
        ))}
        {/* One line tall, so moving by 100% lands on the next line. */}
        <span
          aria-hidden
          data-on={running}
          style={{
            transform: `translateY(${(reaching ? next : picked) * 100}%)`,
          }}
          className={cn(
            "pointer-events-none absolute inset-x-0 top-3 h-[calc((100%-1.5rem)/4)] md:top-5 md:h-[calc((100%-2.5rem)/4)]",
            styles.hand,
          )}
        >
          <span
            key={picked}
            className={cn(
              "absolute top-[48%] right-[27%] block size-9 lg:size-11",
              styles.tap,
            )}
          >
            <Pointer className="fill-secondary-background size-full" />
          </span>
        </span>
      </TabsList>

      <div
        id="menu-demo-card"
        role="tabpanel"
        aria-labelledby={`menu-tab-${mix.id}`}
        className={cn(
          "border-border shadow-shadow overflow-hidden rounded-2xl border-2 transition-colors duration-200",
          mix.surface,
        )}
      >
        <div className="border-border relative aspect-square overflow-hidden border-b-2">
          {menu.map((item) => (
            <Image
              key={item.id}
              src={item.photo}
              alt={item.id === mix.id ? item.name : ""}
              fill
              sizes="(max-width: 768px) 90vw, 416px"
              data-on={item.id === mix.id}
              className={cn("object-cover", styles.swap)}
            />
          ))}
          <span className="border-border bg-surface-5 shadow-shadow absolute right-4 bottom-4 rounded-xl border-2 px-3 py-1 text-lg font-bold tabular-nums">
            {formatMoney(mix.price)}
          </span>
        </div>
        <div className="flex items-start gap-4 p-5">
          <div className="min-w-0 flex-1">
            <h3 className="text-xl">{mix.name}</h3>
            <p className="mt-1 min-h-12 text-base">{mix.description}</p>
          </div>
          <span className="border-border bg-surface-1 inline-flex items-center gap-2 rounded-xl border-2 px-3 py-1.5 text-sm font-bold tabular-nums">
            <Heart aria-hidden className="size-4 fill-current" />
            {mix.likes}
          </span>
        </div>
      </div>
    </Tabs>
  );
}

/** One tap pays. The visitor does the tap. */
export function PayDemo() {
  const [paid, setPaid] = useState(false);
  const payRef = useRef<HTMLButtonElement>(null);
  const repeatRef = useRef<HTMLButtonElement>(null);

  // The pressed button leaves the screen, so focus moves to the one that replaces it.
  function show(next: boolean) {
    flushSync(() => setPaid(next));
    (next ? repeatRef : payRef).current?.focus({ preventScroll: true });
  }

  return (
    <div className="border-border bg-surface-5 shadow-shadow w-full max-w-md rounded-[2rem] border-2 p-6 md:p-8">
      <div className="flex items-center gap-3">
        <Face name="tufonda" className="size-12" />
        <p className="min-w-0 text-base">
          <span className="block font-bold">Tu fonda</span>
          <span className="block leading-snug">2 comidas corridas, mesa 4</span>
        </p>
      </div>
      <p className="mt-8 text-5xl font-black tracking-tight tabular-nums min-[360px]:text-6xl md:text-7xl">
        {formatMoney(190)}
      </p>

      <div className="relative mt-8 h-16">
        <Button
          type="button"
          ref={payRef}
          data-on={!paid}
          inert={paid}
          onClick={() => show(true)}
          className={cn(
            "bg-surface-2! absolute inset-0 h-16 w-full text-xl font-bold",
            styles.swap,
          )}
        >
          Pagar
        </Button>
        <div
          data-on={paid}
          inert={!paid}
          className={cn(
            "border-border rounded-base absolute inset-0 flex items-center gap-3 border-2 bg-black pr-2 pl-5 text-xl font-bold text-white",
            styles.swap,
          )}
        >
          <Check aria-hidden className="text-surface-2 size-7 stroke-[3]" />
          <span className="flex-1">Pagado</span>
          <Button
            type="button"
            size="icon-lg"
            variant="noShadow"
            aria-label="Repetir la demostración"
            ref={repeatRef}
            onClick={() => show(false)}
            className="bg-surface-3!"
          >
            <RotateCcw />
          </Button>
        </div>
      </div>
      <p aria-live="polite" className="sr-only">
        {paid ? "Pagado con un toque" : ""}
      </p>

      <Image
        src="/pey/pey-codi.svg"
        alt="Pey y CoDi"
        width={184}
        height={60}
        unoptimized
        className="mt-7 h-auto w-40"
      />
    </div>
  );
}

const bill = 360;
const people = ["Ana", "Beto", "Caro", "Dani"] as const;
const peopleSurfaces = [
  "bg-surface-1",
  "bg-surface-3",
  "bg-surface-4",
  "bg-surface-5",
] as const;

/** Same limits as the app: 2 to 4 people, equal parts. */
export function SplitDemo() {
  const [count, setCount] = useState(3);
  const share = bill / count;

  return (
    <div>
      <div className="flex flex-wrap items-end justify-between gap-x-10 gap-y-6">
        <p className="text-lg">
          La cuenta
          <span className="block text-5xl font-black tracking-tight tabular-nums md:text-6xl">
            {formatMoney(bill)}
          </span>
        </p>
        <div>
          <p id="split-demo-label" className="mb-2 text-lg">
            ¿Entre cuántos?
          </p>
          <ToggleGroup
            aria-labelledby="split-demo-label"
            value={[String(count)]}
            onValueChange={(next) => {
              const value = Number(next[0]);
              if (value >= 2 && value <= 4) setCount(value);
            }}
          >
            {[2, 3, 4].map((value) => (
              <ToggleGroupItem
                key={value}
                value={String(value)}
                aria-label={`${value} personas`}
                className={cn(
                  "bg-surface-5! data-pressed:bg-foreground! data-pressed:text-background! h-14 w-16 text-xl font-bold",
                  styles.press,
                )}
              >
                {value}
              </ToggleGroupItem>
            ))}
          </ToggleGroup>
        </div>
      </div>

      <ul className="mt-10 grid grid-cols-2 gap-4 md:grid-cols-4 md:gap-5">
        {people.map((name, index) => {
          const joins = index < count;
          return (
            <li
              key={name}
              aria-hidden={!joins || undefined}
              className={cn(
                "relative rounded-2xl border-2",
                joins ? "border-border" : "border-foreground/40 border-dashed",
              )}
            >
              <div
                data-on={joins}
                className={cn(
                  "shadow-shadow -m-0.5 flex flex-col items-center rounded-2xl border-2 border-black px-3 py-6",
                  peopleSurfaces[index],
                  styles.swap,
                )}
              >
                <Face name={`hixy-${name}`} className="size-20 md:size-24" />
                <span className="mt-4 text-lg">{name}</span>
                <span className="text-2xl font-black tabular-nums md:text-3xl">
                  {formatMoney(share)}
                </span>
              </div>
            </li>
          );
        })}
      </ul>
      <p aria-live="polite" className="sr-only">
        {`${formatMoney(share)} por persona`}
      </p>
    </div>
  );
}
