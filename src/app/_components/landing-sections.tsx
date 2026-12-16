import Image from "next/image";
import Link from "next/link";
import { Fragment, type CSSProperties, type ReactNode } from "react";
import { Search, X } from "lucide-react";

import {
  Face,
  MenuDemo,
  PayDemo,
  SplitDemo,
} from "~/app/_components/landing-demos";
import { Reveal } from "~/app/_components/landing-reveal";
import { VideoDemo } from "~/app/_components/landing-video";
import styles from "~/app/_components/landing.module.css";
import { buttonVariants } from "~/components/ui/button";
import { cn } from "~/lib/utils";

const SIGN_UP_STORE = "/sign-up?role=store";
const SIGN_UP_EXPLORER = "/sign-up";

const displayClass =
  "text-[clamp(2.5rem,5.6vw,4.75rem)] leading-[0.98] font-black tracking-[-0.035em] text-balance";

export function BusinessPanel() {
  return (
    <>
      <Field surface="bg-surface-3" className="pt-12 md:pt-20">
        <div className="grid grid-cols-[minmax(0,1fr)] items-center gap-14 md:grid-cols-[1.1fr_1fr] md:gap-10">
          <div>
            <h1 className="text-[clamp(2.75rem,6.6vw,5.625rem)] leading-[0.96] font-black tracking-[-0.04em] text-balance">
              ¿Escanear un QR para ver el menú?
            </h1>
            <Answer tone="text-surface-2">
              Mejor que te busquen en&nbsp;@hixy
            </Answer>
            <ActionLink href={SIGN_UP_STORE} className="mt-9">
              Registra tu negocio
            </ActionLink>
          </div>
          <SearchInsteadOfQr />
        </div>
      </Field>

      <Field surface="bg-surface-2" className="pt-0! md:pb-0!">
        <div className="grid grid-cols-[minmax(0,1fr)] gap-12 md:grid-cols-[1.15fr_1fr] md:gap-16">
          <div className="md:py-32">
            <h2 className={displayClass}>
              ¿Comisiones por cobrar con punto de venta?
            </h2>
            <Answer tone="text-surface-1">
              Cobra con 0% de comisión con CoDi y Pey
            </Answer>
          </div>
          <Ticket />
        </div>
      </Field>

      <Field surface="bg-surface-1">
        <div className="mb-12 md:mb-16">
          <h2 className={cn(displayClass, "max-w-[16ch]")}>
            ¿Solo precios y letras en tu menú digital?
          </h2>
          <Answer tone="text-surface-5" emoji="✨">
            Dale vida con Hixy
          </Answer>
        </div>
        <MenuDemo />
      </Field>

      <Field surface="bg-surface-5">
        <PlacesHeadline />
      </Field>

      <Field surface="bg-surface-4">
        <h2 className="sr-only">Cómo empezar</h2>
        <ol className="grid grid-cols-[minmax(0,1fr)] gap-6 lg:grid-cols-3 lg:gap-7 lg:pb-24">
          <Step
            number={1}
            title="Crea tu cuenta"
            text="Agrega los datos de tu fonda, cafetería, restaurante o fuente de sodas."
            surface="bg-surface-1"
          >
            <div className="border-border bg-surface-5 rounded-base flex h-12 items-center border-2 px-4 text-base">
              Tu fonda
            </div>
            <div className="border-border bg-surface-5 rounded-base mt-3 flex h-12 items-center border-2 px-4 text-base">
              @tufonda
            </div>
          </Step>
          <Step
            number={2}
            title="Agrega tus productos"
            text="Cada producto es un mix. Pon los ingredientes, la preparación, las variantes y los extras."
            surface="bg-surface-2"
            className="lg:translate-y-12"
          >
            <div className="flex items-center gap-4">
              <span className="border-border relative size-27 shrink-0 overflow-hidden rounded-2xl border-2">
                <Image
                  src="/mixes/mina-lavender-cream-float.jpg"
                  alt=""
                  fill
                  sizes="108px"
                  className="object-cover"
                />
              </span>
              <p className="text-base">
                <span className="block text-lg font-bold">
                  Flotante de lavanda
                </span>
                Chica, grande
                <span className="block">Extra: miel</span>
              </p>
            </div>
          </Step>
          <Step
            number={3}
            title="Listo para cobrar con CoDi y Pey"
            surface="bg-surface-3"
            className="lg:translate-y-24"
          >
            <div className="border-border bg-surface-5 rounded-base grid h-27 place-items-center border-2 px-6">
              <PeyCodiLogo className="w-44" />
            </div>
          </Step>
        </ol>
      </Field>

      <VideoField
        surface="bg-surface-2"
        tone="text-surface-1"
        answer="Crea tu cuenta, agrega tus productos y cobra"
      >
        <VideoDemo poster="/landing/video-negocios.jpg" />
      </VideoField>

      <Field surface="bg-surface-3" last className="pb-0! md:pt-20">
        <div className="grid grid-cols-[minmax(0,1fr)] items-end gap-10 md:grid-cols-[1.3fr_1fr]">
          <div className="md:pb-28">
            <h2 className={displayClass}>Empieza a cobrar con CoDi hoy</h2>
            <ActionLink href={SIGN_UP_STORE} className="mt-9">
              Registra tu negocio
            </ActionLink>
          </div>
          <Mascot />
        </div>
      </Field>
    </>
  );
}

export function CustomerPanel() {
  return (
    <>
      <Field surface="bg-surface-1" className="pt-12 pb-0! md:pt-20">
        <h1 className="max-w-[12ch] text-[clamp(3rem,8.4vw,6rem)] leading-[0.95] font-black tracking-[-0.04em] text-balance">
          Sáltate la fila con Hixy
        </h1>
        <Answer tone="text-surface-2">Ordena y paga desde tu mesa</Answer>
        <div>
          <ActionLink href={SIGN_UP_EXPLORER} className="mt-9">
            Crea tu cuenta y explora
          </ActionLink>
        </div>
        <QueueToTable />
      </Field>

      <Field surface="bg-surface-3">
        <div className="grid grid-cols-[minmax(0,1fr)] items-center gap-12 md:grid-cols-[1.15fr_1fr] md:gap-16">
          <div>
            <h2 className={displayClass}>Paga en un toque con CoDi y Pey</h2>
            <Answer tone="text-surface-5">Sin tarjetas, NIP ni efectivo</Answer>
          </div>
          <div className="md:justify-self-end">
            <PayDemo />
          </div>
        </div>
      </Field>

      <Field surface="bg-surface-2">
        <h2 className={cn(displayClass, "max-w-[14ch]")}>
          ¿Problemas dividiendo la cuenta?
        </h2>
        <Answer tone="text-surface-1">Hazlo fácil pagando en Hixy</Answer>
        <div className="mt-14">
          <SplitDemo />
        </div>
      </Field>

      <Field surface="bg-surface-5" className="overflow-hidden">
        <div className="grid grid-cols-[minmax(0,1fr)] items-center gap-14 md:grid-cols-[1fr_1.15fr] md:gap-16">
          <div className="order-last md:order-first">
            <FavoritesSearch />
          </div>
          <div>
            <Reveal as="h2" className={cn(displayClass, styles.burst)}>
              <span className="relative whitespace-nowrap">
                Adiós a los
                <span
                  aria-hidden
                  className={cn(
                    "absolute bottom-0 left-full ml-[0.18em] leading-none tracking-normal select-none",
                    styles.goodbye,
                  )}
                >
                  👋
                </span>
              </span>{" "}
              <br />
              menús con QR
            </Reveal>
            <Answer tone="text-surface-3">
              Busca tu restaurante, cafetería, fonda o taquería favorita
              en&nbsp;@hixy
            </Answer>
          </div>
        </div>
      </Field>

      <VideoField
        surface="bg-surface-1"
        tone="text-surface-2"
        answer="Pide, paga y divide la cuenta sin hacer fila"
      >
        <VideoDemo poster="/landing/video-clientes.jpg" />
      </VideoField>

      <Field surface="bg-surface-4" last className="pb-0! md:pt-20">
        <div className="grid grid-cols-[minmax(0,1fr)] items-end gap-10 md:grid-cols-[1fr_1.4fr]">
          <div className="order-last md:order-first">
            <Mascot flipped />
          </div>
          <div className="md:pb-28">
            <h2 className={displayClass}>
              Encuentra tu restaurante, cafetería, fonda o taquería favorita en
              Hixy
            </h2>
            <ActionLink href={SIGN_UP_EXPLORER} className="mt-9">
              Crea tu cuenta y explora
            </ActionLink>
          </div>
        </div>
      </Field>
    </>
  );
}

/** One full-width colour field per idea. */
function Field({
  surface,
  className,
  last = false,
  children,
}: {
  surface: string;
  className?: string;
  last?: boolean;
  children: ReactNode;
}) {
  return (
    <section
      className={cn(
        styles.stage,
        "border-border overflow-x-clip",
        !last && "border-b-2",
        surface,
      )}
    >
      <div
        className={cn(
          "mx-auto max-w-6xl px-5 py-20 md:px-10 md:py-28",
          className,
        )}
      >
        {children}
      </div>
    </section>
  );
}

/** The promo, right before the last call to action. */
function VideoField({
  surface,
  tone,
  answer,
  children,
}: {
  surface: string;
  tone: string;
  answer: string;
  children: ReactNode;
}) {
  return (
    <Field surface={surface}>
      <div className="grid grid-cols-[minmax(0,1fr)] items-center gap-12 md:grid-cols-[1.15fr_1fr] md:gap-16">
        <div>
          <h2 className={displayClass}>Míralo en una cafetería</h2>
          <Answer tone={tone}>{answer}</Answer>
        </div>
        <div className="md:flex md:justify-end">{children}</div>
      </div>
    </Field>
  );
}

/**
 * Black so it never reads as one of the page's buttons. The highlighted copy
 * lies over the plain one and is drawn left to right when it scrolls into view.
 */
function Answer({
  tone,
  emoji,
  children,
}: {
  tone: string;
  /** Shows up once the highlight is drawn, then fades away. */
  emoji?: string;
  children: ReactNode;
}) {
  const line = "box-decoration-clone px-3 py-[0.28em]";
  return (
    <Reveal
      as="p"
      className={cn(
        "relative mt-7 w-fit text-[clamp(1.375rem,2.5vw,2rem)] leading-[1.6] font-bold tracking-[-0.01em] text-balance",
        styles.answer,
        styles.burst,
      )}
    >
      <span className={line}>{children}</span>
      <span
        aria-hidden
        className={cn("absolute inset-0 select-none", styles.marker)}
      >
        <span className={cn("bg-foreground", line, tone)}>{children}</span>
      </span>
      {emoji && (
        <span
          aria-hidden
          className={cn(
            "absolute bottom-[40%] left-[calc(100%-0.3em)] text-[2.1em] leading-none select-none",
            styles.sparkle,
          )}
        >
          {emoji}
        </span>
      )}
    </Reveal>
  );
}

/** Every so often it lifts like a sticker and presses itself back on. */
function ActionLink({
  href,
  className,
  children,
}: {
  href: string;
  className?: string;
  children: ReactNode;
}) {
  return (
    <Reveal as="div" className={cn("flex w-fit", styles.action, className)}>
      <Link
        href={href}
        className={cn(
          buttonVariants({ size: "lg" }),
          "bg-surface-2! h-14 px-7 text-lg font-bold active:scale-[0.97]",
          styles.sticker,
        )}
      >
        {children}
      </Link>
    </Reveal>
  );
}

function PeyCodiLogo({ className }: { className?: string }) {
  return (
    <Image
      src="/pey/pey-codi.svg"
      alt="Pey y CoDi"
      width={184}
      height={60}
      unoptimized
      className={cn("h-auto", className)}
    />
  );
}

const places: { photo?: string; word: string }[] = [
  { word: "Para" },
  { photo: "/mixes/moonbeam-hojicha-cloud.jpg", word: "cafeterías," },
  { photo: "/stores/el-moro.jpg", word: "restaurantes" },
  { word: "y" },
  { photo: "/stores/roxy.jpg", word: "fuentes" },
  { word: "de" },
  { word: "sodas" },
];

/** Letters and photos rise one after another, like a wave crossing the line. */
function PlacesHeadline() {
  let position = 0;
  const rise = (className?: string) => ({
    className: cn(styles.waveItem, className),
    style: { "--i": position++ } as CSSProperties,
  });

  return (
    <Reveal
      as="h2"
      className={cn(
        "text-[clamp(1.75rem,8.8vw,2.6rem)] leading-[1.12] font-black tracking-[-0.035em] md:text-[clamp(3rem,7.6vw,6rem)]",
        styles.wave,
      )}
    >
      <span className="sr-only">
        {places.map(({ word }) => word).join(" ")}
      </span>
      <span aria-hidden>
        {places.map(({ photo, word }) => (
          <Fragment key={word}>
            <span className="whitespace-nowrap">
              {photo && (
                <>
                  <span {...rise(styles.photo)}>
                    <InlinePhoto src={photo} />
                  </span>{" "}
                </>
              )}
              {[...word].map((letter, index) => (
                <span key={index} {...rise()}>
                  {letter}
                </span>
              ))}
            </span>{" "}
          </Fragment>
        ))}
      </span>
    </Reveal>
  );
}

function InlinePhoto({ src }: { src: string }) {
  return (
    <span className="border-border relative inline-block h-[0.82em] w-[1.35em] translate-y-[0.1em] overflow-hidden rounded-full border-2">
      <Image src={src} alt="" fill sizes="260px" className="object-cover" />
    </span>
  );
}

function Mascot({ flipped = false }: { flipped?: boolean }) {
  return (
    <Image
      src="/hixy-logo.png"
      alt=""
      width={900}
      height={909}
      sizes="(max-width: 768px) 70vw, 420px"
      className={cn(
        "mx-auto block h-auto w-[min(70vw,26rem)]",
        flipped && "-scale-x-100",
      )}
    />
  );
}

function Step({
  number,
  title,
  text,
  surface,
  className,
  children,
}: {
  number: number;
  title: string;
  text?: string;
  surface: string;
  className?: string;
  children: ReactNode;
}) {
  return (
    <Reveal
      as="li"
      threshold={0.25}
      style={{ "--i": number - 1 } as CSSProperties}
      className={cn(
        styles.step,
        "border-border shadow-shadow flex flex-col rounded-2xl border-2 p-6 md:p-7 md:max-lg:flex-row md:max-lg:items-center md:max-lg:gap-10",
        surface,
        className,
      )}
    >
      <div className="md:max-lg:flex-1">
        <span aria-hidden className="text-7xl leading-none font-black">
          {number}
        </span>
        <h3 className="mt-5 text-2xl leading-tight text-balance">{title}</h3>
        {text ? <p className="mt-3 text-base">{text}</p> : null}
      </div>
      <div
        aria-hidden
        className="mt-auto pt-7 md:max-lg:my-auto md:max-lg:w-72 md:max-lg:pt-0"
      >
        {children}
      </div>
    </Reveal>
  );
}

/** Hero, negocios. The headline says it; the picture repeats it. */
function SearchInsteadOfQr() {
  return (
    <div
      aria-hidden
      className="relative mx-auto h-[27rem] w-full max-w-md md:mr-0"
    >
      <div
        className={cn(
          "border-border bg-surface-5 absolute top-0 left-0 w-[58%] rounded-2xl border-2 p-5 text-center",
          styles.paper,
        )}
      >
        <p className="mb-3 text-xl font-black">Menú</p>
        <PaperQr className="w-full" />
      </div>

      <div
        className={cn(
          "border-border bg-surface-4 shadow-shadow absolute right-0 bottom-0 w-[86%] rounded-2xl border-2 p-4",
          styles.search,
        )}
      >
        <SearchBox>
          <span className={cn("inline-block", styles.typed)}>@tufonda</span>
        </SearchBox>
        <div className={cn("mt-4", styles.result)}>
          <div className="flex items-center gap-3">
            <Face name="tufonda" className="size-12" />
            <p className="min-w-0 flex-1 text-base leading-snug">
              <span className="block text-lg font-bold">Tu fonda</span>
              @tufonda
            </p>
          </div>
          <div className="mt-4 grid grid-cols-3 gap-2">
            {[
              "/stores/michoacana.jpg",
              "/mixes/mina-honey-cardamom-shake.jpg",
              "/mixes/moonbeam-yuzu-night-float.jpg",
            ].map((src) => (
              <span
                key={src}
                className="border-border rounded-base relative aspect-square overflow-hidden border-2"
              >
                <Image
                  src={src}
                  alt=""
                  fill
                  sizes="130px"
                  priority
                  className="object-cover"
                />
              </span>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

const favorites = [
  { name: "Tu taquería", handle: "tutaqueria", surface: "bg-surface-1" },
  { name: "Tu fonda", handle: "tufonda", surface: "bg-surface-2" },
  { name: "Tu cafetería", handle: "tucafeteria", surface: "bg-surface-3" },
  { name: "Tu restaurante", handle: "turestaurante", surface: "bg-surface-4" },
] as const;

function FavoritesSearch() {
  return (
    <div aria-hidden className="relative mx-auto w-full max-w-md md:mx-0">
      <SearchBox className="bg-surface-5!">@tu</SearchBox>
      <ul className="mt-4 space-y-3">
        {favorites.map((store) => (
          <li
            key={store.handle}
            className={cn(
              "border-border shadow-shadow flex items-center gap-4 rounded-2xl border-2 p-4",
              store.surface,
            )}
          >
            <Face name={store.handle} className="size-12" />
            <p className="min-w-0 text-base leading-snug">
              <span className="block text-lg font-bold">{store.name}</span>@
              {store.handle}
            </p>
          </li>
        ))}
      </ul>
    </div>
  );
}

function SearchBox({
  className,
  children,
}: {
  className?: string;
  children: ReactNode;
}) {
  return (
    <div
      className={cn(
        "border-border bg-surface-5 flex h-14 items-center gap-3 rounded-full border-2 px-5 text-xl font-bold",
        className,
      )}
    >
      <Search className="size-6 shrink-0 stroke-[2.5]" />
      {children}
      <X className="ml-auto size-5 shrink-0" />
    </div>
  );
}

function Ticket() {
  return (
    <div
      aria-hidden
      className={cn(
        "order-first w-full max-w-sm self-start justify-self-center md:order-last md:justify-self-end md:pb-16",
        styles.ticketOutline,
      )}
    >
      <div
        className={cn(
          styles.ticket,
          "bg-secondary-background px-7 pt-12 pb-12 text-lg tabular-nums md:pt-24",
        )}
      >
        <p className="text-center text-2xl font-black">Tu fonda</p>
        <p className="text-center text-base">@tufonda</p>
        <dl className="mt-7 space-y-2">
          <TicketRow label="2 comidas corridas" amount="$190.00" />
          <TicketRow label="2 aguas de jamaica" amount="$50.00" />
        </dl>
        <dl className="border-foreground mt-5 border-t-2 border-dashed pt-5">
          <TicketRow
            label="Total"
            amount="$240.00"
            className="text-3xl font-black tracking-tight"
          />
        </dl>
        <p className="mt-8 text-center text-base">Pagado con</p>
        <PeyCodiLogo className="mx-auto mt-2 w-52" />
      </div>
    </div>
  );
}

function TicketRow({
  label,
  amount,
  className,
}: {
  label: string;
  amount: string;
  className?: string;
}) {
  return (
    <div className={cn("flex justify-between gap-4", className)}>
      <dt>{label}</dt>
      <dd>{amount}</dd>
    </div>
  );
}

const queue = ["fila-luz", "fila-teo", "fila-mar", "fila-ivo", "fila-sol"];
const queueSpot = 3;
const queueFaceClass =
  "size-[clamp(3rem,14vw,6rem)] shrink-0 rounded-full border-2 lg:size-24";

/** Hero, clientes. The dashed spot is where you were standing. */
function QueueToTable() {
  return (
    <div aria-hidden className={cn("mt-12 lg:mt-16", styles.queueScene)}>
      <div className="flex flex-col gap-10 lg:flex-row lg:items-end lg:justify-between lg:gap-6">
        <div className="flex items-end gap-2 lg:gap-3">
          {queue.map((name, index) => (
            <Fragment key={name}>
              {index === queueSpot ? (
                <span className={cn("border-dashed", queueFaceClass)} />
              ) : null}
              <Face
                name={name}
                className={cn(
                  queueFaceClass,
                  index === queue.length - 1 && "hidden xl:block",
                )}
              />
            </Fragment>
          ))}
        </div>

        <div className="relative mt-12 w-full max-w-sm self-center lg:-mt-40 lg:self-end">
          <div className={cn("absolute -top-12 left-6 z-10", styles.hopX)}>
            <div className={styles.hopY}>
              <Face name="hixy-tu" className="size-24" />
            </div>
          </div>
          <div className="border-border bg-surface-5 rounded-t-2xl border-2 border-b-0 p-5 pt-16">
            <div className="flex items-baseline justify-between gap-3">
              <p className="text-2xl font-black whitespace-nowrap">Mesa 4</p>
              <p className="border-border bg-surface-2 rounded-base border-2 px-2 py-0.5 text-sm font-bold whitespace-nowrap min-[360px]:px-2.5 min-[360px]:text-base">
                En preparación
              </p>
            </div>
            <div className="mt-5 flex items-center gap-4">
              <span className="border-border relative size-24 shrink-0 overflow-hidden rounded-2xl border-2">
                <Image
                  src="/mixes/test-hibiscus-float.jpg"
                  alt=""
                  fill
                  sizes="96px"
                  priority
                  className="object-cover"
                />
              </span>
              <p className="text-base leading-snug">
                <span className="block text-lg font-bold">
                  Flotante de jamaica
                </span>
                $62.00, pagado
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

const QR_SIZE = 25;

/** Decorative QR. It is not meant to scan, so it encodes nothing. */
function isQrModuleDark(x: number, y: number) {
  for (const [cornerX, cornerY] of [
    [0, 0],
    [QR_SIZE - 7, 0],
    [0, QR_SIZE - 7],
  ] as const) {
    const dx = x - cornerX;
    const dy = y - cornerY;
    if (dx >= -1 && dx <= 7 && dy >= -1 && dy <= 7) {
      const ring = Math.max(Math.abs(dx - 3), Math.abs(dy - 3));
      return ring === 3 || ring <= 1;
    }
  }
  return ((x * 73) ^ (y * 151) ^ (x * y * 31)) % 7 < 3;
}

const qrPath = Array.from({ length: QR_SIZE * QR_SIZE }, (_, index) => {
  const x = index % QR_SIZE;
  const y = Math.floor(index / QR_SIZE);
  return isQrModuleDark(x, y) ? `M${x} ${y}h1v1h-1z` : "";
}).join("");

function PaperQr({ className }: { className?: string }) {
  return (
    <svg
      viewBox={`0 0 ${QR_SIZE} ${QR_SIZE}`}
      shapeRendering="crispEdges"
      className={className}
    >
      <path d={qrPath} fill="currentColor" />
    </svg>
  );
}
