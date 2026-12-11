"use client"

import Image from "next/image"
import Link from "next/link"
import { useState } from "react"
import { Heart, Store } from "lucide-react"

import type { FeedMix } from "~/app/_components/home-feed"
import { MixActions } from "~/app/_components/mix-actions"
import { ProfileAvatar } from "~/app/_components/profile-avatar"
import { notify, useHasMounted } from "~/app/_components/start-shared"
import { StoreFollowButton } from "~/app/_components/store-follow-button"
import {
  Carousel,
  CarouselContent,
  CarouselItem,
  CarouselNext,
  CarouselPrevious,
} from "~/components/ui/carousel"
import { api } from "~/trpc/react"

function atHandle(raw: string) {
  return `@${raw.replace(/^@+/, "")}`
}

function formatFeedAge(createdAt: Date) {
  const ms = Date.now() - createdAt.getTime()
  const minutes = Math.max(0, Math.floor(ms / 60_000))
  if (minutes < 1) return "ahora"
  if (minutes < 60) return `${minutes} min`
  const hours = Math.floor(minutes / 60)
  if (hours < 24) return `${hours} h`
  const days = Math.floor(hours / 24)
  if (days < 7) return `${days} d`
  const weeks = Math.floor(days / 7)
  if (weeks < 5) return `${weeks} sem`
  const months = Math.floor(days / 30)
  if (months < 12) return `${months} mes`
  return `${Math.floor(days / 365)} a`
}

function mediaSlides(mix: FeedMix) {
  const fromMedia = mix.media.filter((item) => item.url.trim().length > 0)
  if (fromMedia.length > 0) {
    return fromMedia
  }
  if (mix.image.trim()) {
    return [{ type: "image" as const, url: mix.image }]
  }
  return []
}

function LikeBadge({ pressed, count }: { pressed: boolean; count: number }) {
  return (
    <span className="inline-flex items-center gap-2 rounded-xl border-2 border-border bg-surface-5 px-3 py-1.5 shadow-shadow">
      <Heart className={`size-4 ${pressed ? "fill-current" : ""}`} />
      <span className="text-sm font-heading">{count}</span>
    </span>
  )
}

function FeedLikeControl({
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
  const [pressed, setPressed] = useState(liked)
  const [count, setCount] = useState(likeCount)
  const likeMix = api.mix.like.useMutation()

  if (!signedIn) {
    return (
      <Link
        href={`/login?callbackUrl=${encodeURIComponent("/")}`}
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

export function FeedPost({
  mix,
  signedIn,
  viewerId,
}: {
  mix: FeedMix
  signedIn: boolean
  viewerId: string | null
}) {
  const slides = mediaSlides(mix)
  const storeHandle = atHandle(mix.store.handle)
  const authorUsername = mix.author?.username?.trim()
    ? atHandle(mix.author.username)
    : null
  const headerLabel =
    mix.accepted && authorUsername
      ? `${storeHandle} y ${authorUsername}`
      : storeHandle
  const captionHandles =
    mix.accepted && authorUsername
      ? `${storeHandle} ${authorUsername}`
      : storeHandle
  const isOwnStore = Boolean(
    viewerId && mix.store.ownerId && viewerId === mix.store.ownerId,
  )
  const showSeguir = !isOwnStore

  return (
    <li className="bg-surface-3">
      <div className="flex items-center gap-3 px-4 py-3">
        <Link
          href={`/stores/${mix.store.slug}`}
          className="relative flex shrink-0 items-center"
          aria-label={headerLabel}
        >
          <ProfileAvatar
            name={mix.store.handle}
            image={mix.store.image}
            alt={mix.store.name}
            className="size-10 border-2 border-border"
            size={40}
          />
          {mix.accepted && mix.author ? (
            <ProfileAvatar
              name={mix.author.username ?? mix.store.handle}
              image={mix.author.image}
              alt={mix.author.username ?? "Autor"}
              className="-ml-3 size-10 border-2 border-border"
              size={40}
            />
          ) : null}
        </Link>

        <div className="min-w-0 flex-1">
          <Link href={`/stores/${mix.store.slug}`} className="block min-w-0">
            <p className="truncate text-sm font-heading">{headerLabel}</p>
          </Link>
          <p className="text-xs text-foreground/70">
            · {formatFeedAge(mix.createdAt)}
          </p>
        </div>

        {showSeguir ? (
          <StoreFollowButton
            storeSlug={mix.store.slug}
            following={mix.followingStore}
            signedIn={signedIn}
            callbackUrl="/"
          />
        ) : null}
      </div>

      <div className="relative">
        {slides.length > 1 ? (
          <Carousel className="w-full" opts={{ loop: false }}>
            <CarouselContent className="ml-0">
              {slides.map((slide) => (
                <CarouselItem key={slide.url} className="basis-full pl-0">
                  <FeedMedia
                    slide={slide}
                    name={mix.name}
                    href={`/mixes/${mix.slug}`}
                  />
                </CarouselItem>
              ))}
            </CarouselContent>
            <CarouselPrevious className="left-2 z-10" />
            <CarouselNext className="right-2 z-10" />
          </Carousel>
        ) : slides.length === 1 ? (
          <FeedMedia
            slide={slides[0]!}
            name={mix.name}
            href={`/mixes/${mix.slug}`}
          />
        ) : (
          <Link
            href={`/mixes/${mix.slug}`}
            className="grid aspect-[4/3] place-items-center border-y-2 border-border bg-surface-5"
            aria-label={mix.name}
          >
            <Store className="size-10 text-foreground/40" />
          </Link>
        )}
        {mix.price ? (
          <span className="pointer-events-none absolute right-3 bottom-3 z-10 rounded-xl border-2 border-border bg-surface-5 px-2.5 py-1 text-sm font-heading shadow-shadow">
            {mix.price}
          </span>
        ) : null}
      </div>

      <div className="flex flex-wrap items-center gap-3 px-4 py-3">
        <FeedLikeControl
          slug={mix.slug}
          liked={mix.liked}
          likeCount={mix.likeCount}
          signedIn={signedIn}
        />
        {mix.available ? (
          <MixActions
            slug={mix.slug}
            name={mix.name}
            price={mix.price}
            image={mix.image}
            available={mix.available}
            variants={mix.variants}
            extras={mix.extras}
            store={{
              slug: mix.store.slug,
              name: mix.store.name,
              handle: mix.store.handle,
            }}
            placement="inline"
          />
        ) : (
          <p className="text-xs font-heading text-foreground/50">Agotado</p>
        )}
      </div>

      <div className="px-4 pb-4">
        <p className="text-sm">
          <Link
            href={`/stores/${mix.store.slug}`}
            className="font-heading underline-offset-2 hover:underline"
          >
            {captionHandles}
          </Link>
          {mix.description ? (
            <>
              {" "}
              <span className="text-foreground/90">{mix.description}</span>
            </>
          ) : null}
        </p>
      </div>
    </li>
  )
}

function FeedMedia({
  slide,
  name,
  href,
}: {
  slide: { type: "image" | "video"; url: string }
  name: string
  href: string
}) {
  if (slide.type === "video") {
    return (
      <Link
        href={href}
        className="relative block aspect-[4/3] overflow-hidden border-y-2 border-border bg-black"
        aria-label={name}
      >
        <video
          src={slide.url}
          className="size-full object-cover"
          muted
          playsInline
          preload="metadata"
        />
      </Link>
    )
  }

  return (
    <Link href={href} className="block" aria-label={name}>
      <figure className="relative aspect-[4/3] overflow-hidden border-y-2 border-border">
        <Image
          src={slide.url}
          alt={name}
          fill
          sizes="(max-width: 768px) 100vw, 430px"
          className="object-cover"
        />
      </figure>
    </Link>
  )
}
