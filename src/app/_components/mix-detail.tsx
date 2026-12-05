"use client"

import Link from "next/link"
import { useState } from "react"
import { ArrowLeft } from "lucide-react"

import { MixActions } from "~/app/_components/mix-actions"
import { ProfileAvatar } from "~/app/_components/profile-avatar"
import {
  Carousel,
  CarouselContent,
  CarouselItem,
  CarouselNext,
  CarouselPrevious,
} from "~/components/ui/carousel"
import { Checkbox } from "~/components/ui/checkbox"
import { Label } from "~/components/ui/label"
import { RadioGroup, RadioGroupItem } from "~/components/ui/radio-group"
import { formatMoney, parsePrice } from "~/lib/cart"
import type {
  MixExclusive,
  MixExtra,
  MixMediaItem,
  MixVariant,
} from "~/lib/mix-pricing"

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
  store?: {
    slug: string
    name: string
    handle: string
    image?: string | null
  } | null
}

function exclusiveLabel(exclusive: MixExclusive) {
  if (exclusive === "exclusivo") {
    return "Exclusivo"
  }
  if (exclusive === "limitada") {
    return "Edición limitada"
  }
  return null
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
  const reel =
    mix.media.length > 0
      ? mix.media
      : mix.image
        ? [{ type: "image" as const, url: mix.image }]
        : []
  const [variantName, setVariantName] = useState(mix.variants[0]?.name ?? "")
  const [selectedExtras, setSelectedExtras] = useState<string[]>([])

  const selectedVariant = mix.variants.find(
    (variant) => variant.name === variantName,
  )
  const chargedAmount =
    mix.variants.length > 0
      ? parsePrice(selectedVariant?.price ?? "0") +
        selectedExtras.reduce((total, name) => {
          const extra = mix.extras.find((entry) => entry.name === name)
          return total + parsePrice(extra?.price ?? "0")
        }, 0)
      : parsePrice(mix.price)
  const chargedPrice = formatMoney(chargedAmount)
  const badge = exclusiveLabel(mix.exclusive)

  return (
    <div className="bg-secondary-background min-h-dvh text-foreground">
      <div className="relative mx-auto flex h-dvh w-full max-w-[430px] flex-col bg-surface-5">
        <div className="flex-1 overflow-y-auto px-4 pb-24">
          <header className="border-border bg-surface-2 -mx-4 flex items-center gap-3 border-b-2 px-4 py-4">
            <Link
              href="/profile"
              aria-label="Back to profile"
              className="grid size-10 place-items-center rounded-full border-2 border-border bg-surface-3 shadow-shadow"
            >
              <ArrowLeft className="size-4" />
            </Link>
            <p className="text-sm font-heading">{mix.kind}</p>
          </header>

          {reel.length > 0 ? (
            <Carousel className="w-full">
              <CarouselContent className="-ml-0">
                {reel.map((item, index) => (
                  <CarouselItem key={`${item.url}-${index}`} className="pl-0">
                    <figure className="relative overflow-hidden rounded-2xl border-2 border-border shadow-shadow">
                      {item.type === "video" ? (
                        <video
                          src={item.url}
                          controls
                          playsInline
                          className="aspect-square w-full object-cover"
                        />
                      ) : (
                        <img
                          src={item.url}
                          alt={mix.name}
                          className="aspect-square w-full object-cover grayscale-[0.4] sepia-[0.35] saturate-50 contrast-95"
                        />
                      )}
                      {item.type === "image" ? (
                        <>
                          <span
                            aria-hidden
                            className="pointer-events-none absolute inset-0 bg-[#f0e2d3]/55 mix-blend-multiply"
                          />
                          <span
                            aria-hidden
                            className="pointer-events-none absolute inset-0 bg-[#ecd3f5]/25 mix-blend-soft-light"
                          />
                        </>
                      ) : null}
                    </figure>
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
            <figure className="relative overflow-hidden rounded-2xl border-2 border-border shadow-shadow">
              <div className="grid aspect-square place-items-center bg-surface-5 p-4">
                <span className="text-center text-sm font-heading">
                  {mix.name}
                </span>
              </div>
            </figure>
          )}

          <div className="mt-4 flex items-start justify-between gap-3">
            <div>
              <h1 className="text-2xl font-heading tracking-tight">{mix.name}</h1>
              <p className="mt-1 text-lg font-heading">{mix.price}</p>
              {badge ? (
                <p className="mt-2 inline-flex rounded-xl border-2 border-border bg-surface-1 px-3 py-1 text-xs font-heading">
                  {badge}
                </p>
              ) : null}
            </div>
            <span
              className={
                mix.available
                  ? "shrink-0 rounded-xl border-2 border-border bg-surface-2 px-3 py-1 text-xs font-heading"
                  : "shrink-0 rounded-xl border-2 border-border bg-surface-3 px-3 py-1 text-xs font-heading text-foreground/50"
              }
            >
              {mix.available ? "Available" : "Sold out"}
            </span>
          </div>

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

          <p className="mt-3 text-sm">{mix.description}</p>

          {mix.variants.length > 0 ? (
            <section className="mt-6">
              <h2 className="text-sm font-heading">Variantes</h2>
              <RadioGroup
                value={variantName}
                onValueChange={(value) => {
                  if (typeof value === "string") {
                    setVariantName(value)
                  }
                }}
                className="mt-2 gap-2"
              >
                {mix.variants.map((variant) => (
                  <label
                    key={variant.name}
                    className="flex items-center justify-between gap-3 rounded-xl border-2 border-border bg-surface-3 px-3 py-2"
                  >
                    <span className="flex items-center gap-3">
                      <RadioGroupItem value={variant.name} />
                      <span className="text-sm font-heading">{variant.name}</span>
                    </span>
                    <span className="text-sm font-heading">
                      {formatMoney(parsePrice(variant.price))}
                    </span>
                  </label>
                ))}
              </RadioGroup>
            </section>
          ) : null}

          {mix.extras.length > 0 ? (
            <section className="mt-6">
              <h2 className="text-sm font-heading">Extras</h2>
              <ul className="mt-2 space-y-2">
                {mix.extras.map((extra) => {
                  const checked = selectedExtras.includes(extra.name)
                  return (
                    <li key={extra.name}>
                      <label className="flex items-center justify-between gap-3 rounded-xl border-2 border-border bg-surface-5 px-3 py-2">
                        <span className="flex items-center gap-3">
                          <Checkbox
                            checked={checked}
                            onCheckedChange={(value) => {
                              setSelectedExtras((current) =>
                                value
                                  ? [...current, extra.name]
                                  : current.filter((name) => name !== extra.name),
                              )
                            }}
                          />
                          <Label className="text-sm font-heading">
                            {extra.name}
                          </Label>
                        </span>
                        <span className="text-sm font-heading">
                          {formatMoney(parsePrice(extra.price))}
                        </span>
                      </label>
                    </li>
                  )
                })}
              </ul>
            </section>
          ) : null}

          <section className="mt-6">
            <h2 className="text-sm font-heading">Ingredients</h2>
            <ul className="mt-2 grid grid-cols-[repeat(auto-fit,minmax(9.5rem,1fr))] gap-2">
              {mix.ingredients.map((ingredient) => (
                <li
                  key={ingredient}
                  className="rounded-xl border-2 border-border bg-surface-3 px-3 py-2 text-sm"
                >
                  {ingredient}
                </li>
              ))}
            </ul>
          </section>

          {mix.preparation && mix.preparation.length > 0 ? (
            <section className="mt-6">
              <h2 className="text-sm font-heading">Preparation</h2>
              <ol className="mt-2 space-y-2">
                {mix.preparation.map((step, index) => (
                  <li
                    key={`${index}-${step}`}
                    className="rounded-xl border-2 border-border bg-main px-3 py-2 text-sm"
                  >
                    <span className="font-heading">{index + 1}.</span> {step}
                  </li>
                ))}
              </ol>
            </section>
          ) : null}

          {mix.tags && mix.tags.length > 0 ? (
            <section className="mt-6">
              <h2 className="text-sm font-heading">Tags</h2>
              <ul className="mt-2 flex flex-wrap gap-2">
                {mix.tags.map((tag) => (
                  <li
                    key={tag}
                    className="rounded-full border-2 border-border bg-surface-5 px-3 py-1 text-xs font-heading"
                  >
                    {tag}
                  </li>
                ))}
              </ul>
            </section>
          ) : null}
        </div>

        {mix.store ? (
          <MixActions
            key={mix.slug}
            slug={mix.slug}
            name={mix.name}
            price={chargedPrice}
            image={
              mix.image !== ""
                ? mix.image
                : (reel.find((item) => item.type === "image")?.url ?? "")
            }
            available={mix.available}
            canEdit={canEdit}
            store={mix.store}
            liked={liked}
            likeCount={mix.likeCount ?? 0}
            signedIn={signedIn}
            variant={mix.variants.length > 0 ? variantName : undefined}
            extras={selectedExtras.length > 0 ? selectedExtras : undefined}
          />
        ) : null}
      </div>
    </div>
  )
}
