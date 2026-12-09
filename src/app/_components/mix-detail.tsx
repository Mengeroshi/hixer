"use client"

import dynamic from "next/dynamic"
import Image from "next/image"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { useEffect, useRef, useState } from "react"
import { ArrowLeft, Heart, Pencil, Share2 } from "lucide-react"

import {
  MixActions,
  type MixActionsHandle,
} from "~/app/_components/mix-actions"
import { ProfileAvatar } from "~/app/_components/profile-avatar"
import {
  formSectionClass,
  notify,
  useHasMounted,
} from "~/app/_components/start-shared"
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "~/components/ui/accordion"
import { Button, buttonVariants } from "~/components/ui/button"
import {
  Carousel,
  CarouselContent,
  CarouselItem,
  CarouselNext,
  CarouselPrevious,
} from "~/components/ui/carousel"
import { cn } from "~/lib/utils"
import { formatMoney, parsePrice } from "~/lib/cart"
import type {
  MixExclusive,
  MixExtra,
  MixMediaItem,
  MixVariant,
} from "~/lib/mix-pricing"
import { api } from "~/trpc/react"

const HoloCard = dynamic(
  () =>
    import("react-holo-card-effect").then((mod) => mod.HoloCard),
  { ssr: false },
)

function MixStill({
  url,
  alt,
  holo,
}: {
  url: string
  alt: string
  holo: boolean
}) {
  const [showHolo, setShowHolo] = useState(false)

  useEffect(() => {
    if (holo) {
      setShowHolo(true)
    }
  }, [holo])

  if (showHolo) {
    return (
      <div className="flex justify-center overflow-hidden">
        <HoloCard url={url} width={360} height={360} showSparkles />
      </div>
    )
  }

  return (
    <figure className="relative aspect-square overflow-hidden rounded-2xl border-2 border-border bg-surface-5 shadow-shadow">
      <Image
        src={url}
        alt={alt}
        fill
        sizes="(max-width: 768px) 100vw, 360px"
        className="object-cover grayscale-[0.4] sepia-[0.35] saturate-50 contrast-95"
      />
      <span
        aria-hidden
        className="pointer-events-none absolute inset-0 bg-[#f0e2d3]/55 mix-blend-multiply"
      />
      <span
        aria-hidden
        className="pointer-events-none absolute inset-0 bg-[#ecd3f5]/25 mix-blend-soft-light"
      />
    </figure>
  )
}

export type MixDetailData = {
  slug: string
  name: string
  kind: string
  price: string
  image: string
  media: MixMediaItem[]
  variants: MixVariant[]
  extras: MixExtra[]
  exclusive: MixExclusive
  description: string
  ingredients: string[]
  preparation: string[]
  tags: string[]
  available: boolean
  likeCount?: number
  authorId?: string | null
  accepted?: boolean
  store?: {
    slug: string
    name: string
    handle: string
    image?: string | null
    ownerId?: string | null
  } | null
}

type SpecialBadge = {
  id: "limitada" | "exclusivo" | "accepted"
  label: string
  holo: boolean
}

function specialBadges(mix: MixDetailData): SpecialBadge[] {
  const badges: SpecialBadge[] = []
  if (mix.exclusive === "limitada") {
    badges.push({ id: "limitada", label: "Edición limitada", holo: true })
  }
  if (mix.exclusive === "exclusivo") {
    badges.push({ id: "exclusivo", label: "hixy exclusive", holo: true })
  }
  const accepted =
    mix.accepted ??
    Boolean(
      mix.authorId &&
        mix.authorId !== (mix.store?.ownerId ?? null),
    )
  if (accepted) {
    badges.push({ id: "accepted", label: "Aceptado por la tienda", holo: true })
  }
  return badges
}

function LikeBadge({
  pressed,
  count,
}: {
  pressed: boolean
  count: number
}) {
  return (
    <span className="inline-flex items-center gap-2 rounded-xl border-2 border-border bg-surface-2 px-3 py-1.5 shadow-shadow">
      <Heart className={`size-4 ${pressed ? "fill-current" : ""}`} />
      <span className="text-sm font-heading">{count}</span>
    </span>
  )
}

function MixLikeControlLive({
  slug,
  liked,
  likeCount,
}: {
  slug: string
  liked: boolean
  likeCount: number
}) {
  const [pressed, setPressed] = useState(liked)
  const [count, setCount] = useState(likeCount)
  const likeMix = api.mix.like.useMutation()

  async function toggleLike() {
    try {
      const result = await likeMix.mutateAsync({ slug })
      setPressed(result.liked)
      setCount(result.likeCount)
    } catch (error) {
      notify(
        "error",
        error instanceof Error ? error.message : "Could not like mix",
      )
    }
  }

  return (
    <button
      type="button"
      aria-label="Like"
      aria-pressed={pressed}
      onClick={() => void toggleLike()}
    >
      <LikeBadge pressed={pressed} count={count} />
    </button>
  )
}

function MixLikeControl({
  slug,
  liked,
  likeCount,
  signedIn,
}: {
  slug: string
  liked: boolean
  likeCount: number
  signedIn: boolean
}) {
  const mounted = useHasMounted()

  if (!signedIn) {
    return (
      <Link
        href={`/login?callbackUrl=${encodeURIComponent(`/mixes/${slug}`)}`}
        aria-label="Like"
      >
        <LikeBadge pressed={liked} count={likeCount} />
      </Link>
    )
  }

  if (!mounted) {
    return (
      <span aria-label="Like">
        <LikeBadge pressed={liked} count={likeCount} />
      </span>
    )
  }

  return (
    <MixLikeControlLive slug={slug} liked={liked} likeCount={likeCount} />
  )
}

export function MixDetail({
  mix,
  canEdit = false,
  liked = false,
  signedIn = false,
}: {
  mix: MixDetailData
  canEdit?: boolean
  liked?: boolean
  signedIn?: boolean
}) {
  const router = useRouter()
  const actionsRef = useRef<MixActionsHandle>(null)
  const mounted = useHasMounted()

  function handleBack() {
    try {
      const referrer = document.referrer
      if (referrer) {
        const url = new URL(referrer)
        if (url.origin === window.location.origin) {
          router.back()
          return
        }
      }
    } catch {
      // ignore bad referrer
    }
    router.push("/")
  }

  async function handleShare() {
    const url = window.location.href
    try {
      if (navigator.share) {
        await navigator.share({ title: mix.name, text: mix.name, url })
        return
      }
      await navigator.clipboard.writeText(url)
      notify("success", "Enlace copiado")
    } catch {
      // user cancelled share
    }
  }

  const reel =
    mix.media.length > 0
      ? mix.media
      : mix.image
        ? [{ type: "image" as const, url: mix.image }]
        : []
  const badges = specialBadges(mix)
  const isSpecial = badges.length > 0
  const accordionSections = [
    {
      title: "Ingredientes",
      body: (
        <ul className="grid grid-cols-[repeat(auto-fit,minmax(9.5rem,1fr))] gap-2">
          {mix.ingredients.map((ingredient, index) => (
            <li
              key={ingredient}
              className={`rounded-xl border-2 border-border px-3 py-2 text-sm ${formSectionClass(index)}`}
            >
              {ingredient}
            </li>
          ))}
        </ul>
      ),
      show: true,
    },
    {
      title: "Preparación",
      body: (
        <ol className="space-y-2">
          {mix.preparation.map((step, index) => (
            <li
              key={`${index}-${step}`}
              className={`rounded-xl border-2 border-border px-3 py-2 text-sm ${formSectionClass(index)}`}
            >
              <span className="font-heading">{index + 1}.</span> {step}
            </li>
          ))}
        </ol>
      ),
      show: mix.preparation.length > 0,
    },
    {
      title: "Tags",
      body: (
        <ul className="flex flex-wrap gap-2">
          {mix.tags.map((tag, index) => (
            <li
              key={tag}
              className={`rounded-full border-2 border-border px-3 py-1 text-xs font-heading ${formSectionClass(index)}`}
            >
              {tag}
            </li>
          ))}
        </ul>
      ),
      show: mix.tags.length > 0,
    },
    {
      title: "Variantes",
      body: (
        <ul className="space-y-2">
          {mix.variants.map((variant, index) => (
            <li key={variant.name}>
              <button
                type="button"
                onClick={() =>
                  actionsRef.current?.openOptions({
                    variantName: variant.name,
                  })
                }
                className={`flex w-full items-center justify-between gap-3 rounded-xl border-2 border-border px-3 py-2 text-left text-sm ${formSectionClass(index)}`}
              >
                <span className="font-heading">{variant.name}</span>
                <span className="font-heading">
                  {formatMoney(parsePrice(variant.price))}
                </span>
              </button>
            </li>
          ))}
        </ul>
      ),
      show: mix.variants.length > 0,
    },
    {
      title: "Extras",
      body: (
        <ul className="flex flex-wrap gap-2">
          {mix.extras.map((extra, index) => (
            <li
              key={extra.name}
              className={`flex w-fit items-center gap-2 rounded-xl border-2 border-border px-3 py-2 text-sm ${formSectionClass(index)}`}
            >
              <span className="font-heading">{extra.name}</span>
              <span className="font-heading">
                {formatMoney(parsePrice(extra.price))}
              </span>
            </li>
          ))}
        </ul>
      ),
      show: mix.extras.length > 0,
    },
  ].filter((section) => section.show)

  return (
    <div className="bg-secondary-background min-h-dvh text-foreground">
      <div className="relative mx-auto flex h-dvh w-full max-w-[430px] flex-col bg-surface-3">
        <div className="flex-1 overflow-y-auto px-4 pb-48">
          <header className="border-border bg-surface-4 -mx-4 flex items-center gap-3 border-b-2 px-4 py-4">
            <Button
              type="button"
              size="icon"
              variant="neutral"
              aria-label="Regresar"
              onClick={handleBack}
              className="bg-surface-5! shadow-shadow"
            >
              <ArrowLeft className="size-4" />
            </Button>
            <p className="text-sm font-heading">{mix.kind}</p>
          </header>

          <div className="relative mt-4">
            {reel.length > 0 ? (
              <Carousel className="w-full">
                <CarouselContent className="-ml-0">
                  {reel.map((item, index) => (
                    <CarouselItem key={`${item.url}-${index}`} className="pl-0">
                      {item.type === "video" ? (
                        <figure className="relative overflow-hidden rounded-2xl border-2 border-border bg-surface-5 shadow-shadow">
                          <video
                            src={item.url}
                            controls
                            playsInline
                            className="aspect-square w-full object-cover"
                          />
                        </figure>
                      ) : (
                        <MixStill
                          url={item.url}
                          alt={mix.name}
                          holo={isSpecial}
                        />
                      )}
                    </CarouselItem>
                  ))}
                </CarouselContent>
                {reel.length > 1 ? (
                  <>
                    <CarouselPrevious className="left-2" />
                    <CarouselNext className="right-2" />
                  </>
                ) : null}
              </Carousel>
            ) : (
              <figure className="relative overflow-hidden rounded-2xl border-2 border-border bg-surface-5 shadow-shadow">
                <div className="grid aspect-square place-items-center p-4">
                  <span className="text-center text-sm font-heading">
                    {mix.name}
                  </span>
                </div>
              </figure>
            )}

            {canEdit ? (
              <Link
                href={`/mixes/${mix.slug}/edit`}
                aria-label="Edit mix"
                className={cn(
                  buttonVariants({ size: "icon", variant: "neutral" }),
                  "absolute top-3 left-3 z-20 bg-surface-5! shadow-shadow",
                )}
              >
                <Pencil className="size-4" />
              </Link>
            ) : null}

            <Button
              type="button"
              size="icon"
              variant="neutral"
              aria-label="Share mix"
              onClick={() => void handleShare()}
              className="absolute top-3 right-3 z-20 bg-surface-5! shadow-shadow"
            >
              <Share2 className="size-4" />
            </Button>
          </div>

          <div className="mt-4 flex items-start justify-between gap-3">
            <div className="min-w-0">
              <h1 className="text-2xl font-heading tracking-tight">{mix.name}</h1>
              <p className="mt-1 text-sm">{mix.description}</p>
              <p className="mt-1 text-lg font-heading">{mix.price}</p>
            </div>
            <div className="flex shrink-0 flex-col items-end gap-2">
              <MixLikeControl
                slug={mix.slug}
                liked={liked}
                likeCount={mix.likeCount ?? 0}
                signedIn={signedIn}
              />
              <span
                className={
                  mix.available
                    ? "rounded-xl border-2 border-border bg-surface-2 px-3 py-1 text-xs font-heading"
                    : "rounded-xl border-2 border-border bg-surface-5 px-3 py-1 text-xs font-heading text-foreground/50"
                }
              >
                {mix.available ? "Available" : "Sold out"}
              </span>
            </div>
          </div>

          {badges.length > 0 ? (
            <ul className="mt-3 flex flex-wrap gap-2">
              {badges.map((badge, index) => (
                <li
                  key={badge.id}
                  className={`inline-flex rounded-xl border-2 border-border px-3 py-1 text-xs font-heading ${formSectionClass(index)} ${badge.id === "exclusivo" ? "mix-holo-badge" : ""}`}
                >
                  <span className="relative z-10">{badge.label}</span>
                </li>
              ))}
            </ul>
          ) : null}

          {mix.store ? (
            <Link
              href={`/stores/${mix.store.slug}`}
              className="mt-3 flex items-center gap-2 rounded-xl border-2 border-border bg-surface-5 px-3 py-2 shadow-shadow"
            >
              <ProfileAvatar
                name={mix.store.handle}
                image={mix.store.image}
                alt={mix.store.name}
                className="size-9"
                size={36}
              />
              <span className="min-w-0">
                <span className="block truncate text-sm font-heading">
                  {mix.store.name}
                </span>
                <span className="block truncate text-xs text-foreground/70">
                  {mix.store.handle}
                </span>
              </span>
            </Link>
          ) : null}

          {mounted && accordionSections.length > 0 ? (
            <Accordion multiple className="mt-6 flex flex-col gap-3">
              {accordionSections.map((section, index) => (
                <AccordionItem key={section.title} value={section.title}>
                  <AccordionTrigger className={formSectionClass(index)}>
                    {section.title}
                  </AccordionTrigger>
                  <AccordionContent className="bg-surface-5">
                    {section.body}
                  </AccordionContent>
                </AccordionItem>
              ))}
            </Accordion>
          ) : null}
        </div>

        {mix.store ? (
          <MixActions
            key={mix.slug}
            ref={actionsRef}
            slug={mix.slug}
            name={mix.name}
            price={mix.price}
            image={
              mix.image !== ""
                ? mix.image
                : (reel.find((item) => item.type === "image")?.url ?? "")
            }
            available={mix.available}
            store={mix.store}
            variants={mix.variants}
            extras={mix.extras}
          />
        ) : null}
      </div>
    </div>
  )
}
