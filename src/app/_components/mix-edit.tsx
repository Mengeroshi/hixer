"use client"

import Image from "next/image"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { useRef, useState } from "react"
import { ArrowLeft, Check, ChevronsUpDown, ImagePlus, Plus, X } from "lucide-react"

import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "~/components/ui/accordion"
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "~/components/ui/alert-dialog"
import { Button, buttonVariants } from "~/components/ui/button"
import { Field, FieldError } from "~/components/ui/field"
import { Input } from "~/components/ui/input"
import { Label } from "~/components/ui/label"
import { Progress } from "~/components/ui/progress"
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "~/components/ui/command"
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "~/components/ui/popover"
import { Switch } from "~/components/ui/switch"
import { Textarea } from "~/components/ui/textarea"
import type { MixDetailData } from "~/app/_components/mix-detail"
import {
  CornerActions,
  StartShell,
  StepBack,
  StepFrame,
  formSectionClass,
  notify,
  useHasMounted,
} from "~/app/_components/start-shared"
import type { MixExclusive, MixMediaItem } from "~/lib/mix-pricing"
import { parsePrice } from "~/lib/cart"
import { api } from "~/trpc/react"
import { useUploadThing } from "~/utils/uploadthing"

type VariantRow = { name: string; price: string }
type ExtraRow = { name: string; price: string }

type DraftMediaItem = MixMediaItem & {
  /** Local file held until Listo; missing means the URL is already remote. */
  file?: File
}

type MixDraft = {
  name: string
  description: string
  media: DraftMediaItem[]
  variants: VariantRow[]
  extras: ExtraRow[]
  exclusive: MixExclusive
  ingredients: string[]
  preparationText: string
  tags: string[]
  available: boolean
  storeSlug: string
  storeName: string
}

type ShopOption = {
  slug: string
  name: string
}

const steps = [
  { title: "Nombre", subtitle: "Cómo se llama el mix" },
  {
    title: "Reel de fotos",
    subtitle: "Máximo 4 fotos y 1 video de 30 segundos.",
  },
  { title: "Descripción", subtitle: "Qué incluye el mix" },
  { title: "Ingredientes", subtitle: "Qué lleva el mix" },
  { title: "Preparación", subtitle: "Opcional. Uno por línea." },
  { title: "Disponibilidad", subtitle: "Si alguien puede pedirlo" },
  { title: "Tienda de origen", subtitle: "De qué tienda sale" },
  {
    title: "Variantes",
    subtitle: "El comprador elige una (radio). Cada una lleva precio.",
  },
  {
    title: "Extras",
    subtitle: "El comprador marca las que quiera (checkbox). Precio opcional.",
  },
  { title: "Tags", subtitle: "Palabras para encontrar el mix" },
] as const

const TIENDA_STEP = 6

function linesToList(text: string) {
  return text
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean)
}

function listToLines(items: string[]) {
  return items.join("\n")
}

function emptyDraft(storeSlug = "", storeName = ""): MixDraft {
  return {
    name: "",
    description: "",
    media: [],
    variants: [{ name: "", price: "" }],
    extras: [],
    exclusive: null,
    ingredients: [""],
    preparationText: "",
    tags: [],
    available: true,
    storeSlug,
    storeName,
  }
}

function draftFromMix(mix: MixDetailData): MixDraft {
  return {
    name: mix.name,
    description: mix.description,
    media: mix.media.length
      ? mix.media
      : mix.image
        ? [{ type: "image", url: mix.image }]
        : [],
    variants:
      mix.variants.length > 0
        ? mix.variants.map((variant) => ({
            name: variant.name,
            price: variant.price,
          }))
        : [{ name: "", price: parsePrice(mix.price).toFixed(2) || "" }],
    extras: mix.extras.map((extra) => ({
      name: extra.name,
      price: extra.price === "0.00" ? "" : extra.price,
    })),
    exclusive: mix.exclusive,
    ingredients: mix.ingredients.length > 0 ? [...mix.ingredients] : [""],
    preparationText: listToLines(mix.preparation),
    tags: [...mix.tags],
    available: mix.available,
    storeSlug: mix.store?.slug ?? "",
    storeName: mix.store?.name ?? "",
  }
}

function readVideoDuration(file: File) {
  return new Promise<number>((resolve, reject) => {
    const url = URL.createObjectURL(file)
    const video = document.createElement("video")
    video.preload = "metadata"
    video.onloadedmetadata = () => {
      URL.revokeObjectURL(url)
      resolve(video.duration)
    }
    video.onerror = () => {
      URL.revokeObjectURL(url)
      reject(new Error("No se pudo leer el video."))
    }
    video.src = url
  })
}

function visibleCreateSteps(needsShop: boolean) {
  return needsShop
    ? steps.map((_, index) => index)
    : steps.flatMap((_, index) => (index === TIENDA_STEP ? [] : [index]))
}

function nextCreateStep(current: number, needsShop: boolean) {
  const order = visibleCreateSteps(needsShop)
  const at = order.indexOf(current)
  return order[at + 1] ?? current
}

function prevCreateStep(current: number, needsShop: boolean) {
  const order = visibleCreateSteps(needsShop)
  const at = order.indexOf(current)
  return order[Math.max(0, at - 1)] ?? 0
}

function MixStepHeading({
  step,
  progressStep,
  progressTotal,
  title,
  subtitle,
  onBack,
  backHref,
}: {
  step: number
  progressStep: number
  progressTotal: number
  title: string
  subtitle: string
  onBack: () => void
  backHref: string
}) {
  return (
    <div className="mb-6 flex flex-col gap-3">
      {step === 0 ? (
        <Link
          href={backHref}
          aria-label="Regresar"
          className={buttonVariants({
            size: "icon",
            variant: "neutral",
            className: "bg-surface-4!",
          })}
        >
          <ArrowLeft />
        </Link>
      ) : (
        <StepBack onBack={onBack} />
      )}
      <Progress
        className="[&_[data-slot=progress-track]]:bg-surface-5 [&_[data-slot=progress-indicator]]:bg-surface-1"
        value={((progressStep + 1) / progressTotal) * 100}
      />
      <h1 className="font-heading text-3xl">{title}</h1>
      <p className="text-sm">{subtitle}</p>
    </div>
  )
}

function StoreShopCombobox({
  shops,
  storeSlug,
  storeName,
  onChange,
}: {
  shops: ShopOption[]
  storeSlug: string
  storeName: string
  onChange: (next: { storeSlug: string; storeName: string }) => void
}) {
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState("")
  const selected = shops.find((shop) => shop.slug === storeSlug)
  const label = selected?.name ?? (storeName.trim() ? storeName.trim() : "")
  const trimmedQuery = query.trim()
  const exactMatch = shops.some(
    (shop) => shop.name.toLowerCase() === trimmedQuery.toLowerCase(),
  )
  const canCreate = trimmedQuery.length > 0 && !exactMatch

  return (
    <Field>
      <Label>Tienda</Label>
      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger
          render={
            <Button
              type="button"
              variant="neutral"
              className="bg-surface-5! h-10 w-full justify-between font-base"
            />
          }
        >
          <span className={label ? "" : "text-foreground/50"}>
            {label || "Busca o agrega una tienda"}
          </span>
          <ChevronsUpDown className="size-4 opacity-60" />
        </PopoverTrigger>
        <PopoverContent
          align="start"
          className="w-[var(--anchor-width)] p-0"
          sideOffset={6}
        >
          <Command shouldFilter>
            <CommandInput
              placeholder="Buscar tienda…"
              value={query}
              onValueChange={setQuery}
            />
            <CommandList>
              <CommandEmpty>
                {canCreate ? (
                  <button
                    type="button"
                    className="w-full px-2 py-3 text-left text-sm font-heading"
                    onClick={() => {
                      onChange({ storeSlug: "", storeName: trimmedQuery })
                      setQuery("")
                      setOpen(false)
                    }}
                  >
                    Agregar “{trimmedQuery}”
                  </button>
                ) : (
                  "No hay tiendas."
                )}
              </CommandEmpty>
              <CommandGroup>
                {shops.map((shop) => (
                  <CommandItem
                    key={shop.slug}
                    value={shop.name}
                    onSelect={() => {
                      onChange({ storeSlug: shop.slug, storeName: shop.name })
                      setQuery("")
                      setOpen(false)
                    }}
                  >
                    <Check
                      className={
                        storeSlug === shop.slug ? "opacity-100" : "opacity-0"
                      }
                    />
                    {shop.name}
                  </CommandItem>
                ))}
                {canCreate ? (
                  <CommandItem
                    value={`agregar ${trimmedQuery}`}
                    onSelect={() => {
                      onChange({ storeSlug: "", storeName: trimmedQuery })
                      setQuery("")
                      setOpen(false)
                    }}
                  >
                    <Plus className="size-4" />
                    Agregar “{trimmedQuery}”
                  </CommandItem>
                ) : null}
              </CommandGroup>
            </CommandList>
          </Command>
        </PopoverContent>
      </Popover>
      {storeName && !storeSlug ? (
        <p className="text-xs text-foreground/70">
          Se creará la tienda “{storeName.trim()}”.
        </p>
      ) : null}
    </Field>
  )
}

function revokeDraftMedia(item: DraftMediaItem) {
  if (item.file && item.url.startsWith("blob:")) {
    URL.revokeObjectURL(item.url)
  }
}

async function uploadDraftMedia(
  media: DraftMediaItem[],
  startUpload: (
    files: File[],
  ) => Promise<Array<{ ufsUrl?: string; url: string }> | undefined>,
): Promise<MixMediaItem[] | null> {
  const uploaded: MixMediaItem[] = []
  for (const item of media) {
    if (!item.file) {
      uploaded.push({ type: item.type, url: item.url })
      continue
    }
    const result = await startUpload([item.file])
    const url = result?.[0]?.ufsUrl ?? result?.[0]?.url
    if (!url) {
      return null
    }
    uploaded.push({ type: item.type, url })
  }
  return uploaded
}

function MediaEditor({
  media,
  disabled,
  error,
  onChange,
  onError,
}: {
  media: DraftMediaItem[]
  disabled?: boolean
  error?: string
  onChange: (media: DraftMediaItem[]) => void
  onError: (message: string | undefined) => void
}) {
  const fileInputRef = useRef<HTMLInputElement>(null)

  const imageCount = media.filter((item) => item.type === "image").length
  const hasVideo = media.some((item) => item.type === "video")

  async function handleFiles(fileList: FileList | null) {
    if (!fileList || fileList.length === 0) {
      return
    }
    const file = fileList[0]
    if (!file) {
      return
    }

    const isVideo = file.type.startsWith("video/")
    if (isVideo) {
      if (hasVideo) {
        onError("Puedes agregar 1 video.")
        return
      }
      try {
        const duration = await readVideoDuration(file)
        if (duration > 30) {
          onError("El video dura 30 segundos como máximo.")
          return
        }
      } catch {
        onError("No se pudo leer el video.")
        return
      }
    } else if (imageCount >= 4) {
      onError("Puedes agregar 4 fotos.")
      return
    }

    onError(undefined)
    onChange([
      ...media,
      {
        type: isVideo ? "video" : "image",
        url: URL.createObjectURL(file),
        file,
      },
    ])
  }

  return (
    <div className="space-y-3">
      <ul className="grid grid-cols-2 gap-3">
        {media.map((item, index) => (
          <li
            key={`${item.url}-${index}`}
            className="relative aspect-square overflow-hidden rounded-base border-2 border-border bg-surface-5"
          >
            {item.type === "video" ? (
              <video
                src={item.url}
                className="size-full object-cover"
                muted
                playsInline
              />
            ) : (
              <Image
                src={item.url}
                alt=""
                fill
                sizes="50vw"
                unoptimized={item.url.startsWith("blob:")}
                className="object-cover"
              />
            )}
            <button
              type="button"
              aria-label="Quitar"
              disabled={Boolean(disabled)}
              onClick={() => {
                const next = media.filter((_, itemIndex) => itemIndex !== index)
                revokeDraftMedia(item)
                onChange(next)
              }}
              className="absolute top-2 right-2 grid size-8 place-items-center rounded-base border-2 border-border bg-surface-2 shadow-shadow"
            >
              <X className="size-3.5" />
            </button>
            <span className="absolute bottom-2 left-2 rounded-base border-2 border-border bg-surface-3 px-2 py-0.5 text-xs font-heading">
              {item.type === "video" ? "Video" : "Foto"}
            </span>
          </li>
        ))}
      </ul>

      <input
        ref={fileInputRef}
        type="file"
        accept="image/*,video/*"
        className="sr-only"
        onChange={(event) => {
          void handleFiles(event.target.files)
          event.target.value = ""
        }}
      />
      <Button
        type="button"
        variant="neutral"
        disabled={Boolean(disabled) || (imageCount >= 4 && hasVideo)}
        className="bg-surface-2! w-full"
        onClick={() => fileInputRef.current?.click()}
      >
        <ImagePlus className="size-4" />
        Agregar foto o video
      </Button>
      {error ? <FieldError>{error}</FieldError> : null}
    </div>
  )
}

function VariantRows({
  rows,
  onChange,
}: {
  rows: VariantRow[]
  onChange: (rows: VariantRow[]) => void
}) {
  return (
    <div className="space-y-3">
      {rows.map((row, index) => (
        <div key={`variant-${index}`} className="flex items-start gap-2">
          <Field className="flex-1">
            <Label htmlFor={`variant-name-${index}`}>Nombre</Label>
            <Input
              id={`variant-name-${index}`}
              value={row.name}
              onChange={(event) => {
                const next = [...rows]
                next[index] = { ...row, name: event.target.value }
                onChange(next)
              }}
              className="bg-surface-5!"
            />
          </Field>
          <Field className="w-28">
            <Label htmlFor={`variant-price-${index}`}>Precio</Label>
            <Input
              id={`variant-price-${index}`}
              inputMode="decimal"
              value={row.price}
              onChange={(event) => {
                const next = [...rows]
                next[index] = { ...row, price: event.target.value }
                onChange(next)
              }}
              className="bg-surface-5!"
            />
          </Field>
          {rows.length > 1 ? (
            <Button
              type="button"
              size="icon"
              variant="neutral"
              className="bg-surface-4! mt-6"
              aria-label={`Quitar variante ${index + 1}`}
              onClick={() =>
                onChange(rows.filter((_, itemIndex) => itemIndex !== index))
              }
            >
              <X />
            </Button>
          ) : null}
        </div>
      ))}
      <Button
        type="button"
        variant="neutral"
        className="bg-surface-2!"
        onClick={() => onChange([...rows, { name: "", price: "" }])}
      >
        <Plus className="size-4" />
        Agregar variante
      </Button>
    </div>
  )
}

function ExtraRows({
  rows,
  onChange,
}: {
  rows: ExtraRow[]
  onChange: (rows: ExtraRow[]) => void
}) {
  return (
    <div className="space-y-3">
      {rows.map((row, index) => (
        <div key={`extra-${index}`} className="flex items-start gap-2">
          <Field className="flex-1">
            <Label htmlFor={`extra-name-${index}`}>Nombre</Label>
            <Input
              id={`extra-name-${index}`}
              value={row.name}
              onChange={(event) => {
                const next = [...rows]
                next[index] = { ...row, name: event.target.value }
                onChange(next)
              }}
              className="bg-surface-5!"
            />
          </Field>
          <Field className="w-28">
            <Label htmlFor={`extra-price-${index}`}>Precio</Label>
            <Input
              id={`extra-price-${index}`}
              inputMode="decimal"
              value={row.price}
              placeholder="0"
              onChange={(event) => {
                const next = [...rows]
                next[index] = { ...row, price: event.target.value }
                onChange(next)
              }}
              className="bg-surface-5!"
            />
          </Field>
          <Button
            type="button"
            size="icon"
            variant="neutral"
            className="bg-surface-4! mt-6"
            aria-label={`Quitar extra ${index + 1}`}
            onClick={() =>
              onChange(rows.filter((_, itemIndex) => itemIndex !== index))
            }
          >
            <X />
          </Button>
        </div>
      ))}
      <Button
        type="button"
        variant="neutral"
        className="bg-surface-2!"
        onClick={() => onChange([...rows, { name: "", price: "" }])}
      >
        <Plus className="size-4" />
        Agregar extra
      </Button>
    </div>
  )
}

function NameRows({
  rows,
  onChange,
  idPrefix,
  addLabel,
  removeLabel,
  keepOne = false,
}: {
  rows: string[]
  onChange: (rows: string[]) => void
  idPrefix: string
  addLabel: string
  removeLabel: (index: number) => string
  keepOne?: boolean
}) {
  return (
    <div className="space-y-3">
      {rows.map((row, index) => (
        <div key={`${idPrefix}-${index}`} className="flex items-start gap-2">
          <Field className="flex-1">
            <Label htmlFor={`${idPrefix}-name-${index}`}>Nombre</Label>
            <Input
              id={`${idPrefix}-name-${index}`}
              value={row}
              onChange={(event) => {
                const next = [...rows]
                next[index] = event.target.value
                onChange(next)
              }}
              className="bg-surface-5!"
            />
          </Field>
          {!keepOne || rows.length > 1 ? (
            <Button
              type="button"
              size="icon"
              variant="neutral"
              className="bg-surface-4! mt-6"
              aria-label={removeLabel(index)}
              onClick={() =>
                onChange(rows.filter((_, itemIndex) => itemIndex !== index))
              }
            >
              <X />
            </Button>
          ) : null}
        </div>
      ))}
      <Button
        type="button"
        variant="neutral"
        className="bg-surface-2!"
        onClick={() => onChange([...rows, ""])}
      >
        <Plus className="size-4" />
        {addLabel}
      </Button>
    </div>
  )
}

function validateStep(
  index: number,
  draft: MixDraft,
  needsShop: boolean,
): string | undefined {
  if (index === 0 && !draft.name.trim()) {
    return "Escribe el nombre."
  }
  if (index === 1) {
    const images = draft.media.filter((item) => item.type === "image").length
    const videos = draft.media.filter((item) => item.type === "video").length
    if (images > 4) {
      return "Puedes agregar 4 fotos."
    }
    if (videos > 1) {
      return "Puedes agregar 1 video."
    }
  }
  if (index === 2 && !draft.description.trim()) {
    return "Escribe la descripción."
  }
  if (index === 3) {
    const named = draft.ingredients.map((row) => row.trim()).filter(Boolean)
    if (named.length === 0) {
      return "Agrega al menos un ingrediente."
    }
    if (draft.ingredients.some((row) => !row.trim())) {
      return "Escribe el nombre del ingrediente."
    }
  }
  if (
    index === TIENDA_STEP &&
    needsShop &&
    !draft.storeSlug &&
    !draft.storeName.trim()
  ) {
    return "Elige o agrega una tienda."
  }
  if (index === 7) {
    const valid = draft.variants.filter(
      (row) => row.name.trim() && parsePrice(row.price) > 0,
    )
    if (valid.length === 0) {
      return "Agrega una variante con nombre y precio."
    }
    if (
      draft.variants.some(
        (row) => row.name.trim() && !(parsePrice(row.price) > 0),
      )
    ) {
      return "Escribe un precio mayor a cero."
    }
  }
  if (index === 8 && draft.extras.some((row) => !row.name.trim())) {
    return "Escribe el nombre del extra."
  }
  if (index === 9 && draft.tags.some((row) => !row.trim())) {
    return "Escribe el nombre del tag."
  }
  return undefined
}

function buildPayload(
  draft: MixDraft,
  needsShop: boolean,
  media: MixMediaItem[],
) {
  return {
    name: draft.name.trim(),
    description: draft.description.trim(),
    media,
    variants: draft.variants
      .filter((row) => row.name.trim() && parsePrice(row.price) > 0)
      .map((row) => ({
        name: row.name.trim(),
        price: parsePrice(row.price).toFixed(2),
      })),
    extras: draft.extras
      .filter((row) => row.name.trim())
      .map((row) => ({
        name: row.name.trim(),
        price: row.price.trim()
          ? parsePrice(row.price).toFixed(2)
          : "0.00",
      })),
    exclusive: draft.exclusive,
    ingredients: draft.ingredients.map((row) => row.trim()).filter(Boolean),
    preparation: linesToList(draft.preparationText),
    tags: draft.tags.map((row) => row.trim()).filter(Boolean),
    available: draft.available,
    ...(needsShop
      ? draft.storeSlug
        ? { storeSlug: draft.storeSlug }
        : { storeName: draft.storeName.trim() }
      : {}),
  }
}

function StepBody({
  step,
  draft,
  setDraft,
  shops,
  storeName,
  needsShop,
  mediaError,
  setMediaError,
}: {
  step: number
  draft: MixDraft
  setDraft: (next: MixDraft | ((current: MixDraft) => MixDraft)) => void
  shops: ShopOption[]
  storeName?: string
  needsShop: boolean
  mediaError?: string
  setMediaError: (message: string | undefined) => void
}) {
  if (step === 0) {
    return (
      <Field>
        <Label htmlFor="mix-name">Nombre</Label>
        <Input
          id="mix-name"
          value={draft.name}
          onChange={(event) =>
            setDraft((current) => ({ ...current, name: event.target.value }))
          }
          className="bg-surface-5!"
        />
      </Field>
    )
  }

  if (step === 1) {
    return (
      <MediaEditor
        media={draft.media}
        error={mediaError}
        onError={setMediaError}
        onChange={(media) => setDraft((current) => ({ ...current, media }))}
      />
    )
  }

  if (step === 2) {
    return (
      <Field>
        <Label htmlFor="mix-description">Descripción</Label>
        <Textarea
          id="mix-description"
          rows={4}
          value={draft.description}
          onChange={(event) =>
            setDraft((current) => ({
              ...current,
              description: event.target.value,
            }))
          }
          className="bg-surface-5!"
        />
      </Field>
    )
  }

  if (step === 3) {
    return (
      <NameRows
        rows={draft.ingredients}
        onChange={(ingredients) =>
          setDraft((current) => ({ ...current, ingredients }))
        }
        idPrefix="ingredient"
        addLabel="Agregar ingrediente"
        removeLabel={(index) => `Quitar ingrediente ${index + 1}`}
        keepOne
      />
    )
  }

  if (step === 4) {
    return (
      <Field>
        <Label htmlFor="mix-preparation">Preparación</Label>
        <Textarea
          id="mix-preparation"
          rows={6}
          value={draft.preparationText}
          onChange={(event) =>
            setDraft((current) => ({
              ...current,
              preparationText: event.target.value,
            }))
          }
          className="bg-surface-5!"
        />
      </Field>
    )
  }

  if (step === 5) {
    return (
      <label className="flex items-center justify-between gap-3 rounded-base border-2 border-border bg-surface-5 px-3 py-3">
        <span className="text-sm font-heading">Disponible</span>
        <Switch
          checked={draft.available}
          onCheckedChange={(checked) =>
            setDraft((current) => ({ ...current, available: checked }))
          }
          className="data-checked:bg-surface-2!"
        />
      </label>
    )
  }

  if (step === TIENDA_STEP) {
    if (!needsShop) {
      return (
        <p className="rounded-base border-2 border-border bg-surface-5 px-3 py-3 text-sm font-heading">
          {storeName}
        </p>
      )
    }
    return (
      <StoreShopCombobox
        shops={shops}
        storeSlug={draft.storeSlug}
        storeName={draft.storeName}
        onChange={({ storeSlug, storeName }) =>
          setDraft((current) => ({ ...current, storeSlug, storeName }))
        }
      />
    )
  }

  if (step === 7) {
    return (
      <VariantRows
        rows={draft.variants}
        onChange={(variants) =>
          setDraft((current) => ({ ...current, variants }))
        }
      />
    )
  }

  if (step === 8) {
    return (
      <ExtraRows
        rows={draft.extras}
        onChange={(extras) => setDraft((current) => ({ ...current, extras }))}
      />
    )
  }

  return (
    <NameRows
      rows={draft.tags}
      onChange={(tags) => setDraft((current) => ({ ...current, tags }))}
      idPrefix="tag"
      addLabel="Agregar tag"
      removeLabel={(index) => `Quitar tag ${index + 1}`}
    />
  )
}

function draftFingerprint(draft: MixDraft) {
  return JSON.stringify({
    ...draft,
    media: draft.media.map((item) => ({
      type: item.type,
      url: item.url,
      local: Boolean(item.file),
      name: item.file?.name ?? null,
      size: item.file?.size ?? null,
    })),
  })
}

function MixSectionsAccordion({
  draft,
  setDraft,
  shops,
  storeName,
  needsShop,
  mediaError,
  setMediaError,
  errors,
  onClearError,
  includeTienda,
}: {
  draft: MixDraft
  setDraft: (next: MixDraft | ((current: MixDraft) => MixDraft)) => void
  shops: ShopOption[]
  storeName?: string
  needsShop: boolean
  mediaError?: string
  setMediaError: (message: string | undefined) => void
  errors: Record<number, string>
  onClearError: (index: number) => void
  includeTienda: boolean
}) {
  const [open, setOpen] = useState<string[]>(["0"])
  const [edited, setEdited] = useState(() => new Set<string>())

  function markEdited(index: number) {
    const key = String(index)
    setEdited((current) => {
      if (current.has(key)) {
        return current
      }
      const next = new Set(current)
      next.add(key)
      return next
    })
    setOpen((current) =>
      current.includes(key) ? current : [...current, key],
    )
  }

  function handleOpenChange(next: Array<string | number>) {
    const values = next.map(String)
    const newlyOpened = values.filter((value) => !open.includes(value))
    const active = newlyOpened.at(-1)
    const nextOpen = new Set(edited)
    if (active) {
      nextOpen.add(active)
    }
    setOpen([...nextOpen])
  }

  return (
    <Accordion
      multiple
      value={open}
      onValueChange={(next) => {
        handleOpenChange(next as Array<string | number>)
      }}
      className="flex flex-col gap-3"
    >
      {steps.map((section, index) => {
        if (index === TIENDA_STEP && !includeTienda) {
          return null
        }
        return (
          <AccordionItem key={section.title} value={String(index)}>
            <AccordionTrigger className={formSectionClass(index)}>
              {section.title}
            </AccordionTrigger>
            <AccordionContent className="bg-surface-5">
              <p className="mb-3 text-sm">{section.subtitle}</p>
              <StepBody
                step={index}
                draft={draft}
                setDraft={(next) => {
                  onClearError(index)
                  markEdited(index)
                  setDraft(next)
                }}
                shops={shops}
                storeName={storeName}
                needsShop={needsShop}
                mediaError={index === 1 ? mediaError : undefined}
                setMediaError={setMediaError}
              />
              {errors[index] ? (
                <FieldError className="mt-2">{errors[index]}</FieldError>
              ) : null}
            </AccordionContent>
          </AccordionItem>
        )
      })}
    </Accordion>
  )
}

function MixCreateForm({
  isStore,
  storeName,
  shops,
}: {
  isStore: boolean
  storeName?: string
  shops: ShopOption[]
}) {
  const router = useRouter()
  const mounted = useHasMounted()
  const needsShop = !isStore
  const [step, setStep] = useState(0)
  const [review, setReview] = useState(false)
  const [draft, setDraft] = useState(() => emptyDraft())
  const [error, setError] = useState<string>()
  const [errors, setErrors] = useState<Record<number, string>>({})
  const [mediaError, setMediaError] = useState<string>()
  const [saving, setSaving] = useState(false)
  const { startUpload } = useUploadThing("mixImage")
  const create = api.mix.create.useMutation({
    onSuccess: (mix) => router.push(`/mixes/${mix.slug}`),
    onError: (mutationError) => {
      notify("error", mutationError.message)
      setError(mutationError.message)
      setReview(true)
    },
  })

  const order = visibleCreateSteps(needsShop)
  const progressStep = Math.max(0, order.indexOf(step))
  const current = steps[step]!
  const isLast = step === order[order.length - 1]
  const stepValid = !validateStep(step, draft, needsShop) && !mediaError
  const busy = saving || create.isPending

  async function confirm() {
    const nextErrors: Record<number, string> = {}
    for (const index of order) {
      const message = validateStep(index, draft, needsShop)
      if (message) {
        nextErrors[index] = message
      }
    }
    if (mediaError) {
      nextErrors[1] = mediaError
    }
    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors)
      const first = nextErrors[Number(Object.keys(nextErrors)[0])]
      if (first) {
        notify("error", first)
      }
      return
    }
    setErrors({})
    setError(undefined)
    setSaving(true)
    const media = await uploadDraftMedia(draft.media, startUpload)
    if (!media) {
      setSaving(false)
      setErrors({ 1: "No se pudo subir el reel." })
      notify("error", "No se pudo subir el reel.")
      return
    }
    create.mutate(buildPayload(draft, needsShop, media), {
      onSettled: () => setSaving(false),
    })
  }

  function goNext() {
    const message = validateStep(step, draft, needsShop) ?? mediaError
    if (message) {
      setError(message)
      return
    }
    setError(undefined)
    if (!isLast) {
      setStep(nextCreateStep(step, needsShop))
      return
    }
    setErrors({})
    setReview(true)
  }

  if (review) {
    return (
      <StartShell>
        <div className="min-h-0 flex-1 overflow-y-auto">
          <CornerActions
            pending={busy}
            onConfirm={() => void confirm()}
            backHref="/profile"
            onBack={() => {
              setError(undefined)
              setReview(false)
            }}
          />
          {mounted ? (
            <MixSectionsAccordion
              draft={draft}
              setDraft={setDraft}
              shops={shops}
              storeName={storeName}
              needsShop={needsShop}
              mediaError={mediaError}
              setMediaError={setMediaError}
              errors={errors}
              includeTienda={needsShop}
              onClearError={(index) =>
                setErrors((current) => {
                  const copy = { ...current }
                  delete copy[index]
                  return copy
                })
              }
            />
          ) : null}
          {error ? <FieldError className="mt-3">{error}</FieldError> : null}
        </div>
      </StartShell>
    )
  }

  return (
    <StartShell>
      <StepFrame
        action={
          <Button
            type="button"
            disabled={!stepValid || busy}
            className="bg-surface-2! h-12 w-full"
            onClick={goNext}
          >
            Siguiente
          </Button>
        }
      >
        <MixStepHeading
          step={step}
          progressStep={progressStep}
          progressTotal={order.length}
          title={current.title}
          subtitle={current.subtitle}
          backHref="/profile"
          onBack={() => {
            setError(undefined)
            setStep(prevCreateStep(step, needsShop))
          }}
        />
        <StepBody
          step={step}
          draft={draft}
          setDraft={setDraft}
          shops={shops}
          storeName={storeName}
          needsShop={needsShop}
          mediaError={mediaError}
          setMediaError={setMediaError}
        />
        {error ? <FieldError className="mt-3">{error}</FieldError> : null}
      </StepFrame>
    </StartShell>
  )
}

function MixEditForm({ mix }: { mix: MixDetailData }) {
  const router = useRouter()
  const mounted = useHasMounted()
  const [initialDraft] = useState(() => draftFromMix(mix))
  const [draft, setDraft] = useState(() => draftFromMix(mix))
  const [errors, setErrors] = useState<Record<number, string>>({})
  const [mediaError, setMediaError] = useState<string>()
  const [saving, setSaving] = useState(false)
  const [deleteOpen, setDeleteOpen] = useState(false)
  const dirty = draftFingerprint(draft) !== draftFingerprint(initialDraft)
  const { startUpload } = useUploadThing("mixImage")
  const update = api.mix.update.useMutation({
    onSuccess: () => router.push(`/mixes/${mix.slug}`),
    onError: (mutationError) => notify("error", mutationError.message),
  })
  const remove = api.mix.delete.useMutation({
    onSuccess: () => router.push("/profile"),
    onError: (mutationError) =>
      notify("error", mutationError.message || "No se pudo eliminar el mix."),
  })

  async function submit() {
    if (!dirty) {
      return
    }
    const nextErrors: Record<number, string> = {}
    for (let index = 0; index < steps.length; index += 1) {
      if (index === TIENDA_STEP) {
        continue
      }
      const message = validateStep(index, draft, false)
      if (message) {
        nextErrors[index] = message
      }
    }
    if (mediaError) {
      nextErrors[1] = mediaError
    }
    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors)
      const first = nextErrors[Number(Object.keys(nextErrors)[0])]
      if (first) {
        notify("error", first)
      }
      return
    }
    setErrors({})
    setSaving(true)
    const media = await uploadDraftMedia(draft.media, startUpload)
    if (!media) {
      setSaving(false)
      setErrors({ 1: "No se pudo subir el reel." })
      notify("error", "No se pudo subir el reel.")
      return
    }
    update.mutate(
      {
        slug: mix.slug,
        ...buildPayload(draft, false, media),
      },
      { onSettled: () => setSaving(false) },
    )
  }

  const busy = saving || update.isPending || remove.isPending

  return (
    <StartShell>
      <div className="min-h-0 flex-1 overflow-y-auto pb-4">
        <CornerActions
          backHref={`/mixes/${mix.slug}`}
          pending={busy}
          confirmDisabled={!dirty || remove.isPending}
          onConfirm={() => void submit()}
        />
        {mounted ? (
          <MixSectionsAccordion
            draft={draft}
            setDraft={setDraft}
            shops={[]}
            needsShop={false}
            mediaError={mediaError}
            setMediaError={setMediaError}
            errors={errors}
            includeTienda={false}
            onClearError={(index) =>
              setErrors((current) => {
                const copy = { ...current }
                delete copy[index]
                return copy
              })
            }
          />
        ) : null}
      </div>

      <div className="shrink-0 pt-4">
        <Button
          type="button"
          className="bg-surface-1! h-12 w-full"
          disabled={remove.isPending}
          onClick={() => setDeleteOpen(true)}
        >
          Eliminar mix
        </Button>
      </div>

      <AlertDialog open={deleteOpen} onOpenChange={setDeleteOpen}>
        <AlertDialogContent className="bg-surface-5">
          <AlertDialogHeader>
            <AlertDialogTitle>¿Eliminar este mix?</AlertDialogTitle>
            <AlertDialogDescription>
              Se borra del perfil y del feed. Los pedidos ya pagados no cambian.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel
              className="bg-surface-4!"
              disabled={remove.isPending}
            >
              Cancelar
            </AlertDialogCancel>
            <Button
              type="button"
              className="bg-surface-1!"
              disabled={remove.isPending}
              onClick={() => remove.mutate({ slug: mix.slug })}
            >
              Eliminar
            </Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </StartShell>
  )
}

export function MixEdit({ mix }: { mix: MixDetailData }) {
  return <MixEditForm mix={mix} />
}

export function MixCreate({
  isStore,
  storeName,
  shops = [],
}: {
  isStore: boolean
  storeName?: string
  shops?: ShopOption[]
}) {
  return (
    <MixCreateForm isStore={isStore} storeName={storeName} shops={shops} />
  )
}
