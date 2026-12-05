"use client"

import Image from "next/image"
import Link from "next/link"
import { useImperativeHandle, useState, type Ref } from "react"
import { Minus, Pencil, Plus, Share2, X } from "lucide-react"

import {
  formSectionClass,
  StepBack,
} from "~/app/_components/start-shared"
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "~/components/ui/alert-dialog"
import { Button } from "~/components/ui/button"
import { Progress } from "~/components/ui/progress"
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "~/components/ui/sheet"
import { Toggle } from "~/components/ui/toggle"
import { ToggleGroup, ToggleGroupItem } from "~/components/ui/toggle-group"
import {
  addToStoreCart,
  formatMoney,
  parsePrice,
  setStoreCartItemQuantity,
} from "~/lib/cart"
import {
  lineTotalFromSelection,
  type MixExtra,
  type MixVariant,
} from "~/lib/mix-pricing"

const fabClass =
  "grid size-12 place-items-center rounded-full border-2 border-border bg-surface-4 shadow-shadow transition-transform"

const actionClass =
  "grid size-11 place-items-center rounded-full border-2 border-border bg-surface-5 shadow-shadow"

const optionToggleClass =
  "bg-surface-5! text-foreground shadow-shadow transition-all data-pressed:translate-x-boxShadowX data-pressed:translate-y-boxShadowY data-pressed:bg-surface-2! data-pressed:text-foreground data-pressed:shadow-none aria-pressed:translate-x-boxShadowX aria-pressed:translate-y-boxShadowY aria-pressed:bg-surface-2! aria-pressed:text-foreground aria-pressed:shadow-none"

type SheetStep = "variant" | "extras" | "quantity"

export type MixActionsHandle = {
  openOptions: (opts?: { variantName?: string }) => void
}

export function MixActions({
  ref,
  slug,
  name,
  price,
  image,
  available,
  canEdit,
  variants,
  extras,
  store,
}: {
  ref?: Ref<MixActionsHandle>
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
}) {
  const hasVariants = variants.length > 0
  const hasExtras = extras.length > 0
  const hasOptions = hasVariants || hasExtras

  const steps: SheetStep[] = []
  if (hasVariants) steps.push("variant")
  if (hasExtras) steps.push("extras")
  if (hasOptions) steps.push("quantity")

  const [fabOpen, setFabOpen] = useState(false)
  const [cartOpen, setCartOpen] = useState(false)
  const [removeOpen, setRemoveOpen] = useState(false)
  const [stepIndex, setStepIndex] = useState(0)
  const [quantity, setQuantity] = useState(1)
  const [variantName, setVariantName] = useState("")
  const [selectedExtras, setSelectedExtras] = useState<string[]>([])

  const currentStep = steps[stepIndex] ?? "quantity"
  const progressValue =
    steps.length > 0 ? ((stepIndex + 1) / steps.length) * 100 : 100
  const chosenVariant =
    hasVariants && variantName !== "" ? variantName : undefined

  const selection = lineTotalFromSelection(
    variants,
    extras,
    chosenVariant,
    selectedExtras,
    price,
  )

  const unitAmount = selection.ok ? selection.amount : null
  const totalAmount = unitAmount !== null ? unitAmount * quantity : null
  const unitPriceLabel =
    unitAmount !== null
      ? formatMoney(unitAmount)
      : hasVariants
        ? price
        : formatMoney(parsePrice(price))
  const totalPriceLabel =
    totalAmount !== null ? formatMoney(totalAmount) : null

  const summaryBadges = [
    ...(chosenVariant ? [chosenVariant] : []),
    ...selectedExtras,
  ]

  function resetSheet(opts?: { variantName?: string }) {
    setQuantity(1)
    setSelectedExtras([])
    setVariantName(opts?.variantName ?? "")
    setStepIndex(0)
    setRemoveOpen(false)
  }

  function openOptions(opts?: { variantName?: string }) {
    if (!available || !hasOptions) {
      return
    }
    resetSheet(opts)
    setFabOpen(false)
    setCartOpen(true)
  }

  useImperativeHandle(ref, () => ({ openOptions }))

  async function handleShare() {
    const url = window.location.href
    setFabOpen(false)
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
    openOptions()
  }

  function handleSheetOpenChange(open: boolean) {
    setCartOpen(open)
    if (!open) {
      resetSheet()
    }
  }

  function handleContinuar() {
    if (currentStep === "variant" && variantName === "") {
      return
    }
    if (stepIndex < steps.length - 1) {
      setStepIndex((value) => value + 1)
    }
  }

  function handleAtras() {
    if (stepIndex > 0) {
      setStepIndex((value) => value - 1)
    }
  }

  function confirmCart() {
    if (!available || !selection.ok) {
      return
    }
    addLine(
      quantity,
      chosenVariant,
      selectedExtras.length > 0 ? selectedExtras : undefined,
    )
    setCartOpen(false)
    resetSheet()
  }

  function confirmRemove() {
    setStoreCartItemQuantity(
      store.slug,
      {
        slug,
        variant: chosenVariant,
        extras: selectedExtras.length > 0 ? selectedExtras : undefined,
      },
      0,
    )
    setRemoveOpen(false)
    setCartOpen(false)
    resetSheet()
  }

  function toggleExtra(extraName: string, pressed: boolean) {
    setSelectedExtras((current) =>
      pressed
        ? current.includes(extraName)
          ? current
          : [...current, extraName]
        : current.filter((entry) => entry !== extraName),
    )
  }

  const canContinuar =
    currentStep !== "variant" || variantName.trim().length > 0

  return (
    <>
      <div className="absolute right-4 bottom-24 z-10 flex flex-col items-center gap-3">
        {fabOpen ? (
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
                onClick={() => setFabOpen(false)}
              >
                <Pencil className="size-5" />
              </Link>
            ) : null}
          </div>
        ) : null}

        <button
          type="button"
          aria-label={fabOpen ? "Close actions" : "Open actions"}
          aria-expanded={fabOpen}
          onClick={() => setFabOpen((value) => !value)}
          className={fabClass}
        >
          {fabOpen ? <X className="size-5" /> : <Plus className="size-5" />}
        </button>
      </div>

      {available ? (
        <div className="border-border bg-surface-2 absolute inset-x-0 bottom-0 z-10 border-t-2 px-4 py-3">
          <Button type="button" className="w-full" onClick={handleCta}>
            Agregar al carrito
          </Button>
        </div>
      ) : null}

      <Sheet open={cartOpen} onOpenChange={handleSheetOpenChange}>
        <SheetContent
          side="bottom"
          className="mx-auto flex max-h-[85dvh] max-w-[430px] flex-col rounded-t-2xl border-x-2 p-0 shadow-shadow"
        >
          <SheetHeader className="border-border shrink-0 border-b-2 px-4 pt-4 pb-3 pr-12">
            <div className="flex items-start gap-3">
              {image ? (
                <Image
                  src={image}
                  alt=""
                  width={56}
                  height={56}
                  className="size-14 shrink-0 rounded-xl border-2 border-border object-cover"
                />
              ) : (
                <div className="grid size-14 shrink-0 place-items-center rounded-xl border-2 border-border bg-surface-5 text-xs font-heading">
                  {name.slice(0, 1)}
                </div>
              )}
              <div className="min-w-0 flex-1">
                <SheetTitle className="truncate text-left">{name}</SheetTitle>
                <p className="text-left text-lg font-heading">{unitPriceLabel}</p>
                <SheetDescription className="sr-only">
                  Resumen y opciones de {name}.
                </SheetDescription>
                {summaryBadges.length > 0 ? (
                  <ul className="mt-2 flex flex-wrap gap-2">
                    {summaryBadges.map((badge, index) => (
                      <li
                        key={badge}
                        className={`inline-flex w-fit rounded-xl border-2 border-border px-2.5 py-1 text-xs font-heading ${formSectionClass(index)}`}
                      >
                        {badge}
                      </li>
                    ))}
                  </ul>
                ) : null}
              </div>
            </div>
          </SheetHeader>

          <div className="flex min-h-0 flex-1 flex-col overflow-y-auto px-4 py-4">
            <div className="mb-4 flex items-center gap-3">
              {stepIndex > 0 ? <StepBack onBack={handleAtras} /> : null}
              <Progress
                className="flex-1 [&_[data-slot=progress-indicator]]:bg-surface-1 [&_[data-slot=progress-track]]:bg-surface-5"
                value={progressValue}
              />
            </div>

            {currentStep === "variant" ? (
              <div className="space-y-3">
                <div>
                  <h2 className="text-2xl font-heading">Variante</h2>
                  <p className="text-sm">Elige una opción</p>
                </div>
                <ToggleGroup
                  value={variantName !== "" ? [variantName] : []}
                  onValueChange={(next) => {
                    setVariantName(next[0] ?? "")
                  }}
                  orientation="vertical"
                  spacing={2}
                  className="w-full items-stretch"
                >
                  {variants.map((variant) => (
                    <ToggleGroupItem
                      key={variant.name}
                      value={variant.name}
                      className={`h-auto w-full justify-between px-3 py-3 ${optionToggleClass}`}
                    >
                      <span>{variant.name}</span>
                      <span>{formatMoney(parsePrice(variant.price))}</span>
                    </ToggleGroupItem>
                  ))}
                </ToggleGroup>
              </div>
            ) : null}

            {currentStep === "extras" ? (
              <div className="space-y-3">
                <div>
                  <h2 className="text-2xl font-heading">Extras</h2>
                  <p className="text-sm">Suma lo que quieras</p>
                </div>
                <div className="flex flex-wrap gap-2">
                  {extras.map((extra) => (
                    <Toggle
                      key={extra.name}
                      pressed={selectedExtras.includes(extra.name)}
                      onPressedChange={(next) =>
                        toggleExtra(extra.name, next)
                      }
                      className={`h-auto w-fit px-3 py-2 ${optionToggleClass}`}
                    >
                      <span>{extra.name}</span>
                      <span className="ml-1">
                        {formatMoney(parsePrice(extra.price))}
                      </span>
                    </Toggle>
                  ))}
                </div>
              </div>
            ) : null}

            {currentStep === "quantity" ? (
              <div className="space-y-4">
                <div>
                  <h2 className="text-2xl font-heading">Cantidad</h2>
                  <p className="text-sm">Cuántos quieres</p>
                </div>
                <div className="flex items-center justify-center gap-4 py-2">
                  <Button
                    type="button"
                    size="icon"
                    variant="neutral"
                    aria-label="Decrease quantity"
                    disabled={quantity <= 1}
                    onClick={() =>
                      setQuantity((value) => Math.max(1, value - 1))
                    }
                    className="bg-surface-5!"
                  >
                    <Minus className="size-4" />
                  </Button>
                  <span className="min-w-10 text-center text-2xl font-heading">
                    {quantity}
                  </span>
                  <Button
                    type="button"
                    size="icon"
                    variant="neutral"
                    aria-label="Increase quantity"
                    onClick={() => setQuantity((value) => value + 1)}
                    className="bg-surface-5!"
                  >
                    <Plus className="size-4" />
                  </Button>
                </div>
                <Button
                  type="button"
                  variant="neutral"
                  className="bg-surface-4! w-full"
                  onClick={() => setRemoveOpen(true)}
                >
                  Eliminar
                </Button>
              </div>
            ) : null}
          </div>

          <div className="border-border shrink-0 border-t-2 bg-surface-2 px-4 py-3">
            {currentStep === "quantity" ? (
              <Button
                type="button"
                className="w-full"
                disabled={!selection.ok}
                onClick={confirmCart}
              >
                {totalPriceLabel
                  ? `Agregar al carrito · ${totalPriceLabel}`
                  : "Agregar al carrito"}
              </Button>
            ) : (
              <Button
                type="button"
                className="w-full"
                disabled={!canContinuar}
                onClick={handleContinuar}
              >
                Continuar
              </Button>
            )}
          </div>
        </SheetContent>
      </Sheet>

      <AlertDialog open={removeOpen} onOpenChange={setRemoveOpen}>
        <AlertDialogContent className="bg-surface-5">
          <AlertDialogHeader>
            <AlertDialogTitle>¿Quitar del carrito?</AlertDialogTitle>
            <AlertDialogDescription>
              Se quita esta combinación del carrito si ya estaba agregada.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel className="bg-surface-4!">
              Cancelar
            </AlertDialogCancel>
            <Button
              type="button"
              className="bg-surface-1!"
              onClick={confirmRemove}
            >
              Eliminar
            </Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  )
}
