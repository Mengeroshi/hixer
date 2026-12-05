"use client"

import Link from "next/link"
import { useState } from "react"
import { Minus, Pencil, Plus, Share2, X } from "lucide-react"

import { Button } from "~/components/ui/button"
import { Checkbox } from "~/components/ui/checkbox"
import { Label } from "~/components/ui/label"
import { RadioGroup, RadioGroupItem } from "~/components/ui/radio-group"
import {
  Sheet,
  SheetClose,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from "~/components/ui/sheet"
import { addToStoreCart, formatMoney, parsePrice } from "~/lib/cart"
import {
  lineTotalFromSelection,
  type MixExtra,
  type MixVariant,
} from "~/lib/mix-pricing"

const fabClass =
  "grid size-12 place-items-center rounded-full border-2 border-border bg-surface-4 shadow-shadow transition-transform"

const actionClass =
  "grid size-11 place-items-center rounded-full border-2 border-border bg-surface-5 shadow-shadow"

type MixActionsProps = {
  slug: string
  name: string
  price: string
  image: string
  available: boolean
  canEdit: boolean
  variants: MixVariant[]
  extras: MixExtra[]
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
  variants,
  extras,
  store,
}: MixActionsProps) {
  const hasOptions = variants.length > 0 || extras.length > 0
  const [open, setOpen] = useState(false)
  const [cartOpen, setCartOpen] = useState(false)
  const [quantity, setQuantity] = useState(1)
  const [variantName, setVariantName] = useState(variants[0]?.name ?? "")
  const [selectedExtras, setSelectedExtras] = useState<string[]>([])

  const selection = lineTotalFromSelection(
    variants,
    extras,
    variants.length > 0 ? variantName : undefined,
    selectedExtras,
    price,
  )
  const chargedAmount = selection.ok
    ? selection.amount
    : parsePrice(variants[0]?.price ?? price)
  const lineTotal = formatMoney(chargedAmount * quantity)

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

  function resetSheet() {
    setQuantity(1)
    setVariantName(variants[0]?.name ?? "")
    setSelectedExtras([])
  }

  function addLine(qty: number, variant?: string, extraNames?: string[]) {
    if (!available) {
      return
    }
    const total = lineTotalFromSelection(
      variants,
      extras,
      variant,
      extraNames,
      price,
    )
    if (!total.ok) {
      return
    }
    addToStoreCart(
      store,
      {
        slug,
        name,
        price: formatMoney(total.amount),
        image,
        variant,
        extras: extraNames && extraNames.length > 0 ? extraNames : undefined,
      },
      qty,
    )
  }

  function handleCta() {
    if (!available) {
      return
    }
    if (!hasOptions) {
      addLine(1)
      return
    }
    setOpen(false)
    resetSheet()
    setCartOpen(true)
  }

  function confirmCart() {
    if (!available || !selection.ok) {
      setCartOpen(false)
      return
    }
    addLine(
      quantity,
      variants.length > 0 ? variantName : undefined,
      selectedExtras.length > 0 ? selectedExtras : undefined,
    )
    setCartOpen(false)
  }

  return (
    <>
      <div className="absolute right-4 bottom-24 z-10 flex flex-col items-center gap-3">
        {open ? (
          <div className="flex flex-col items-center gap-3">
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

      {available ? (
        <div className="border-border bg-surface-2 absolute inset-x-0 bottom-0 z-10 border-t-2 px-4 py-3">
          <Button type="button" className="w-full" onClick={handleCta}>
            Agregar al carrito
          </Button>
        </div>
      ) : null}

      <Sheet open={cartOpen} onOpenChange={setCartOpen}>
        <SheetContent
          side="bottom"
          className="mx-auto max-h-[85dvh] max-w-[430px] overflow-y-auto rounded-t-2xl border-x-2 shadow-shadow"
        >
          <SheetHeader>
            <SheetTitle>Agregar al carrito</SheetTitle>
            <SheetDescription>
              Elige cómo quieres {name} de {store.name}.
            </SheetDescription>
          </SheetHeader>

          <div className="space-y-5 px-4 py-2">
            {variants.length > 0 ? (
              <section>
                <h3 className="text-sm font-heading">Variantes</h3>
                <RadioGroup
                  value={variantName}
                  onValueChange={(value) => {
                    if (typeof value === "string") {
                      setVariantName(value)
                    }
                  }}
                  className="mt-2 gap-2"
                >
                  {variants.map((variant) => (
                    <label
                      key={variant.name}
                      className="flex items-center justify-between gap-3 rounded-xl border-2 border-border bg-surface-3 px-3 py-2"
                    >
                      <span className="flex items-center gap-3">
                        <RadioGroupItem value={variant.name} />
                        <span className="text-sm font-heading">
                          {variant.name}
                        </span>
                      </span>
                      <span className="text-sm font-heading">
                        {formatMoney(parsePrice(variant.price))}
                      </span>
                    </label>
                  ))}
                </RadioGroup>
              </section>
            ) : null}

            {extras.length > 0 ? (
              <section>
                <h3 className="text-sm font-heading">Extras</h3>
                <ul className="mt-2 space-y-2">
                  {extras.map((extra) => {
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
                                    : current.filter(
                                        (entry) => entry !== extra.name,
                                      ),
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

            <div className="flex items-center justify-center gap-4 py-2">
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
          </div>

          <SheetFooter>
            <Button
              type="button"
              disabled={!selection.ok}
              onClick={confirmCart}
            >
              Agregar {quantity} · {lineTotal}
            </Button>
            <SheetClose render={<Button variant="neutral" />}>
              Cancelar
            </SheetClose>
          </SheetFooter>
        </SheetContent>
      </Sheet>
    </>
  )
}
