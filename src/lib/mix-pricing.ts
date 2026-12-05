import { z } from "zod"

import { formatMoney, parsePrice } from "~/lib/cart"

export const mediaItemSchema = z.object({
  type: z.enum(["image", "video"]),
  url: z.string().trim().url(),
})

export const variantSchema = z.object({
  name: z.string().trim().min(1),
  price: z.string().trim().min(1),
})

export const extraSchema = z.object({
  name: z.string().trim().min(1),
  price: z.string().trim().min(1),
})

export const exclusiveSchema = z.enum(["exclusivo", "limitada"]).nullable()

export type MixMediaItem = z.infer<typeof mediaItemSchema>
export type MixVariant = z.infer<typeof variantSchema>
export type MixExtra = z.infer<typeof extraSchema>
export type MixExclusive = z.infer<typeof exclusiveSchema>

export function asMedia(value: unknown): MixMediaItem[] {
  const parsed = z.array(mediaItemSchema).safeParse(value)
  return parsed.success ? parsed.data : []
}

export function asVariants(value: unknown): MixVariant[] {
  const parsed = z.array(variantSchema).safeParse(value)
  return parsed.success ? parsed.data : []
}

export function asExtras(value: unknown): MixExtra[] {
  const parsed = z.array(extraSchema).safeParse(value)
  return parsed.success ? parsed.data : []
}

export function asExclusive(value: unknown): MixExclusive {
  const parsed = exclusiveSchema.safeParse(value)
  return parsed.success ? parsed.data : null
}

export function normalizePriceInput(raw: string): string | null {
  const amount = parsePrice(raw)
  if (!(amount > 0)) {
    return null
  }
  return amount.toFixed(2)
}

export function normalizeExtraPriceInput(raw: string): string {
  const trimmed = raw.trim()
  if (!trimmed) {
    return "0.00"
  }
  const amount = parsePrice(trimmed)
  if (Number.isNaN(amount) || amount < 0) {
    return "0.00"
  }
  return amount.toFixed(2)
}

export function priceDisplayFromVariants(
  variants: MixVariant[],
  fallback = "",
): string {
  if (variants.length === 0) {
    return fallback
  }
  const amounts = variants.map((variant) => parsePrice(variant.price))
  const min = Math.min(...amounts)
  const max = Math.max(...amounts)
  if (min === max) {
    return formatMoney(min)
  }
  return `${formatMoney(min)}–${formatMoney(max)}`
}

export function firstImageUrl(media: MixMediaItem[]): string {
  return media.find((item) => item.type === "image")?.url ?? ""
}

export function toCents(amount: number): number {
  return Math.round(amount * 100)
}

export function lineTotalFromSelection(
  variants: MixVariant[],
  extras: MixExtra[],
  variantName: string | undefined,
  extraNames: string[] | undefined,
  fallbackPrice: string,
): { ok: true; amount: number } | { ok: false; message: string } {
  if (variants.length > 0) {
    if (!variantName) {
      return { ok: false, message: "Elige una variante." }
    }
    const variant = variants.find((entry) => entry.name === variantName)
    if (!variant) {
      return { ok: false, message: "Elige una variante." }
    }
    let amount = parsePrice(variant.price)
    for (const name of extraNames ?? []) {
      const extra = extras.find((entry) => entry.name === name)
      if (!extra) {
        return { ok: false, message: "Ese extra no está en el mix." }
      }
      amount += parsePrice(extra.price)
    }
    return { ok: true, amount }
  }

  let amount = parsePrice(fallbackPrice)
  for (const name of extraNames ?? []) {
    const extra = extras.find((entry) => entry.name === name)
    if (!extra) {
      return { ok: false, message: "Ese extra no está en el mix." }
    }
    amount += parsePrice(extra.price)
  }
  return { ok: true, amount }
}
