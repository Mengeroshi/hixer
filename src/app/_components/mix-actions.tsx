"use client"

import Link from "next/link"
import { useState } from "react"
import { Heart, Minus, Pencil, Plus, Share2, ShoppingCart, X } from "lucide-react"

import { notify } from "~/app/_components/start-shared"
import { Button } from "~/components/ui/button"
import { api } from "~/trpc/react"
import {
  Sheet,
  SheetClose,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from "~/components/ui/sheet"
import { addToStoreCart } from "~/lib/cart"

const fabClass =
  "grid size-12 place-items-center rounded-full border-2 border-border bg-surface-3 shadow-shadow transition-transform"

const actionClass =
  "grid size-11 place-items-center rounded-full border-2 border-border bg-surface-5 shadow-shadow"

type MixActionsProps = {
  slug: string
  name: string
  price: string
  image: string
  available: boolean
  canEdit: boolean
  liked: boolean
  likeCount: number
  signedIn: boolean
  variant?: string
  extras?: string[]
  store: {
    slug: string
    name: string
    handle: string
  }
}

export function MixActions({
  slug,
  name,
  price,
  image,
  available,
  canEdit,
  liked,
  likeCount,
  signedIn,
  variant,
  extras,
  store,
}: MixActionsProps) {
  const [open, setOpen] = useState(false)
  const [pressed, setPressed] = useState(liked)
  const [count, setCount] = useState(likeCount)
  const [cartOpen, setCartOpen] = useState(false)
  const [quantity, setQuantity] = useState(1)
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

  async function handleShare() {
    const url = window.location.href
    setOpen(false)
    try {
      if (navigator.share) {
        await navigator.share({ title: name, text: name, url })
        return
      }
      await navigator.clipboard.writeText(url)
    } catch {
      // user cancelled share
    }
  }

  function openCartSheet() {
    if (!available) {
      return
    }
    setOpen(false)
    setQuantity(1)
    setCartOpen(true)
  }

  function confirmCart() {
    if (!available) {
      setCartOpen(false)
      return
    }
    addToStoreCart(
      store,
      {
        slug,
        name,
        price,
        image,
        variant,
        extras,
      },
      quantity,
    )
    setCartOpen(false)
  }

  return (
    <>
      <div className="absolute right-4 bottom-20 z-10 flex flex-col items-center gap-3">
        {open ? (
          <div className="flex flex-col items-center gap-3">
            {signedIn ? (
              <div className="flex flex-col items-center gap-1">
                <button
                  type="button"
                  aria-label="Like"
                  aria-pressed={pressed}
                  onClick={() => void toggleLike()}
                  className={pressed ? `${actionClass} bg-surface-2!` : actionClass}
                >
                  <Heart className="size-5" />
                </button>
                <span className="text-xs font-heading">{count}</span>
              </div>
            ) : (
              <div className="flex flex-col items-center gap-1">
                <Link
                  href={`/login?callbackUrl=${encodeURIComponent(`/mixes/${slug}`)}`}
                  aria-label="Like"
                  className={actionClass}
                >
                  <Heart className="size-5" />
                </Link>
                <span className="text-xs font-heading">{count}</span>
              </div>
            )}
            <button
              type="button"
              aria-label="Share mix"
              onClick={() => void handleShare()}
              className={actionClass}
            >
              <Share2 className="size-5" />
            </button>
            {canEdit ? (
              <Link
                href={`/mixes/${slug}/edit`}
                aria-label="Edit mix"
                className={actionClass}
                onClick={() => setOpen(false)}
              >
                <Pencil className="size-5" />
              </Link>
            ) : null}
            {available ? (
              <button
                type="button"
                aria-label="Add to cart"
                onClick={openCartSheet}
                className={actionClass}
              >
                <ShoppingCart className="size-5" />
              </button>
            ) : null}
          </div>
        ) : null}

        <button
          type="button"
          aria-label={open ? "Close actions" : "Open actions"}
          aria-expanded={open}
          onClick={() => setOpen((value) => !value)}
          className={fabClass}
        >
          {open ? <X className="size-5" /> : <Plus className="size-5" />}
        </button>
      </div>

      <Sheet open={cartOpen} onOpenChange={setCartOpen}>
        <SheetContent
          side="bottom"
          className="mx-auto max-w-[430px] rounded-t-2xl border-x-2 shadow-shadow"
        >
          <SheetHeader>
            <SheetTitle>Add to cart</SheetTitle>
            <SheetDescription>
              How many {name} do you want from {store.name}?
              {variant || (extras?.length ?? 0) > 0
                ? ` ${[variant, ...(extras ?? [])].filter(Boolean).join(" · ")}`
                : ""}
            </SheetDescription>
          </SheetHeader>

          <div className="flex items-center justify-center gap-4 px-4 py-2">
            <button
              type="button"
              aria-label="Decrease quantity"
              disabled={quantity <= 1}
              onClick={() => setQuantity((value) => Math.max(1, value - 1))}
              className="grid size-11 place-items-center rounded-full border-2 border-border bg-surface-5 shadow-shadow disabled:opacity-40"
            >
              <Minus className="size-4" />
            </button>
            <span className="min-w-10 text-center text-2xl font-heading">
              {quantity}
            </span>
            <button
              type="button"
              aria-label="Increase quantity"
              onClick={() => setQuantity((value) => value + 1)}
              className="grid size-11 place-items-center rounded-full border-2 border-border bg-surface-5 shadow-shadow"
            >
              <Plus className="size-4" />
            </button>
          </div>

          <SheetFooter>
            <Button type="button" onClick={confirmCart}>
              Add {quantity} to cart · {price}
            </Button>
            <SheetClose render={<Button variant="neutral" />}>
              Cancel
            </SheetClose>
          </SheetFooter>
        </SheetContent>
      </Sheet>
    </>
  )
}
