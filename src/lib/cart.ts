const CART_KEY = "hixy:carts:v1"
const ACTIVE_KEY = "hixy:carts:active"
const CART_EVENT = "hixy:carts"

export type CartItem = {
  slug: string
  name: string
  price: string
  image: string
  quantity: number
  variant?: string
  extras?: string[]
}

export type StoreCart = {
  storeSlug: string
  storeName: string
  storeHandle: string
  items: CartItem[]
}

export type CartsState = Record<string, StoreCart>

type CartBackend = {
  read: () => CartsState
  write: (carts: CartsState) => void
}

function cloneCarts(carts: CartsState): CartsState {
  return JSON.parse(JSON.stringify(carts)) as CartsState
}

function readGuestCarts(): CartsState {
  if (typeof window === "undefined") {
    return {}
  }

  try {
    const raw = localStorage.getItem(CART_KEY)
    if (!raw) {
      return {}
    }
    const parsed = JSON.parse(raw) as CartsState
    return parsed && typeof parsed === "object" ? parsed : {}
  } catch {
    return {}
  }
}

function writeGuestCarts(carts: CartsState) {
  try {
    localStorage.setItem(CART_KEY, JSON.stringify(carts))
    window.dispatchEvent(new Event(CART_EVENT))
  } catch {
    // ignore quota / private mode
  }
}

function clearGuestCarts() {
  try {
    localStorage.removeItem(CART_KEY)
    window.dispatchEvent(new Event(CART_EVENT))
  } catch {
    // ignore
  }
}

const guestBackend: CartBackend = {
  read: readGuestCarts,
  write: writeGuestCarts,
}

let backend: CartBackend = guestBackend
let accountMemory: CartsState = {}
let persistAccount: ((carts: CartsState) => void) | null = null
let persistTimer: ReturnType<typeof setTimeout> | null = null

function accountBackend(): CartBackend {
  return {
    read: () => cloneCarts(accountMemory),
    write: (carts) => {
      accountMemory = cloneCarts(carts)
      window.dispatchEvent(new Event(CART_EVENT))
      if (!persistAccount) {
        return
      }
      if (persistTimer) {
        clearTimeout(persistTimer)
      }
      const snapshot = cloneCarts(carts)
      persistTimer = setTimeout(() => {
        persistAccount?.(snapshot)
      }, 300)
    },
  }
}

/** Guest cart stays in localStorage under `hixy:carts:v1`. */
export function activateGuestCartBackend() {
  if (persistTimer) {
    clearTimeout(persistTimer)
    persistTimer = null
  }
  persistAccount = null
  accountMemory = {}
  backend = guestBackend
  if (typeof window !== "undefined") {
    window.dispatchEvent(new Event(CART_EVENT))
  }
}

/** Account cart lives in memory and is persisted via `onPersist`. */
export function activateAccountCartBackend(
  carts: CartsState,
  onPersist: (carts: CartsState) => void,
) {
  if (persistTimer) {
    clearTimeout(persistTimer)
    persistTimer = null
  }
  accountMemory = cloneCarts(carts)
  persistAccount = onPersist
  backend = accountBackend()
  if (typeof window !== "undefined") {
    window.dispatchEvent(new Event(CART_EVENT))
  }
}

export function peekGuestCarts(): CartsState {
  return readGuestCarts()
}

export function wipeGuestCarts() {
  clearGuestCarts()
}

export function mergeCartStates(
  account: CartsState,
  guest: CartsState,
): CartsState {
  const result = cloneCarts(account)
  for (const [storeSlug, guestCart] of Object.entries(guest)) {
    if (guestCart.items.length === 0) {
      continue
    }
    const existing = result[storeSlug]
    if (!existing) {
      result[storeSlug] = {
        storeSlug: guestCart.storeSlug,
        storeName: guestCart.storeName,
        storeHandle: guestCart.storeHandle,
        items: guestCart.items.map((item) => ({
          ...item,
          extras: item.extras?.length ? [...item.extras] : undefined,
        })),
      }
      continue
    }
    for (const item of guestCart.items) {
      const match = existing.items.find((entry) => sameCartLine(entry, item))
      if (match) {
        match.quantity = Math.min(99, match.quantity + item.quantity)
      } else {
        existing.items.push({
          ...item,
          extras: item.extras?.length ? [...item.extras] : undefined,
        })
      }
    }
    existing.storeName = guestCart.storeName || existing.storeName
    existing.storeHandle = guestCart.storeHandle || existing.storeHandle
  }
  return result
}

export function cartsHaveItems(carts: CartsState) {
  return Object.values(carts).some((cart) => cart.items.length > 0)
}

function readCarts(): CartsState {
  return backend.read()
}

function writeCarts(carts: CartsState) {
  backend.write(carts)
}

function setActiveStoreSlug(storeSlug: string | null) {
  try {
    if (storeSlug) {
      localStorage.setItem(ACTIVE_KEY, storeSlug)
    } else {
      localStorage.removeItem(ACTIVE_KEY)
    }
  } catch {
    // ignore
  }
}

function readActiveStoreSlug(): string | null {
  if (typeof window === "undefined") {
    return null
  }
  try {
    return localStorage.getItem(ACTIVE_KEY)
  } catch {
    return null
  }
}

function firstNonEmptyStoreSlug(carts: CartsState): string | null {
  for (const [slug, cart] of Object.entries(carts)) {
    if (cart.items.length > 0) {
      return slug
    }
  }
  return null
}

function sortedExtras(extras: string[] | undefined) {
  return [...(extras ?? [])].sort()
}

export function sameCartLine(
  a: Pick<CartItem, "slug" | "variant" | "extras">,
  b: Pick<CartItem, "slug" | "variant" | "extras">,
) {
  if (a.slug !== b.slug) {
    return false
  }
  const aHas = Boolean(a.variant) || (a.extras?.length ?? 0) > 0
  const bHas = Boolean(b.variant) || (b.extras?.length ?? 0) > 0
  if (!aHas && !bHas) {
    return true
  }
  if ((a.variant ?? "") !== (b.variant ?? "")) {
    return false
  }
  return sortedExtras(a.extras).join("\0") === sortedExtras(b.extras).join("\0")
}

export function cartLineKey(
  item: Pick<CartItem, "slug" | "variant" | "extras">,
) {
  return `${item.slug}\0${item.variant ?? ""}\0${sortedExtras(item.extras).join("\0")}`
}

export function getStoreCart(storeSlug: string): StoreCart | null {
  return readCarts()[storeSlug] ?? null
}

export function getStoreItemCount(storeSlug: string): number {
  const cart = getStoreCart(storeSlug)
  if (!cart) {
    return 0
  }
  return cart.items.reduce((total, item) => total + item.quantity, 0)
}

export function getActiveStoreCart(): StoreCart | null {
  const carts = readCarts()
  const active = readActiveStoreSlug()
  if (active && carts[active]?.items.length) {
    return carts[active] ?? null
  }

  const fallback = firstNonEmptyStoreSlug(carts)
  if (!fallback) {
    return null
  }
  setActiveStoreSlug(fallback)
  return carts[fallback] ?? null
}

export function listStoreCarts(): StoreCart[] {
  return Object.values(readCarts()).filter((cart) => cart.items.length > 0)
}

export function addToStoreCart(
  store: { slug: string; name: string; handle: string },
  item: Omit<CartItem, "quantity">,
  quantity: number,
) {
  const carts = readCarts()
  const existing = carts[store.slug] ?? {
    storeSlug: store.slug,
    storeName: store.name,
    storeHandle: store.handle,
    items: [],
  }

  const match = existing.items.find((entry) => sameCartLine(entry, item))
  if (match) {
    match.quantity += quantity
  } else {
    existing.items.push({
      ...item,
      extras: item.extras?.length ? [...item.extras] : undefined,
      quantity,
    })
  }

  carts[store.slug] = existing
  setActiveStoreSlug(store.slug)
  writeCarts(carts)
  return existing
}

export function clearStoreCart(storeSlug: string) {
  const carts = readCarts()
  if (!carts[storeSlug]) {
    return
  }
  delete carts[storeSlug]
  const nextActive = firstNonEmptyStoreSlug(carts)
  setActiveStoreSlug(nextActive)
  writeCarts(carts)
}

export function setStoreCartItemQuantity(
  storeSlug: string,
  line: Pick<CartItem, "slug" | "variant" | "extras">,
  quantity: number,
) {
  const carts = readCarts()
  const cart = carts[storeSlug]
  if (!cart) {
    return null
  }

  if (quantity <= 0) {
    cart.items = cart.items.filter((item) => !sameCartLine(item, line))
  } else {
    const item = cart.items.find((entry) => sameCartLine(entry, line))
    if (item) {
      item.quantity = quantity
    }
  }

  if (cart.items.length === 0) {
    delete carts[storeSlug]
    const nextActive = firstNonEmptyStoreSlug(carts)
    setActiveStoreSlug(nextActive)
    writeCarts(carts)
    return null
  }

  carts[storeSlug] = cart
  setActiveStoreSlug(storeSlug)
  writeCarts(carts)
  return cart
}

export function parsePrice(price: string): number {
  const match = /(\d+(?:\.\d+)?)/.exec(price.replace(/,/g, ""))
  return match ? Number(match[1]) : 0
}

export function formatMoney(amount: number): string {
  return `$${amount.toFixed(2)}`
}

export function subscribeCarts(onChange: () => void) {
  const handler = () => onChange()
  window.addEventListener(CART_EVENT, handler)
  window.addEventListener("storage", handler)
  return () => {
    window.removeEventListener(CART_EVENT, handler)
    window.removeEventListener("storage", handler)
  }
}
