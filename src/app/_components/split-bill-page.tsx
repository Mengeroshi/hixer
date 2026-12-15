"use client"

import Image from "next/image"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { useEffect, useMemo, useState } from "react"
import { ArrowLeft, Check, Plus } from "lucide-react"

import { CodiQr } from "~/app/_components/codi-qr"
import { ProfileAvatar } from "~/app/_components/profile-avatar"
import {
  RouletteSheet,
  type RoulettePersonInput,
  type RouletteWheelPerson,
} from "~/app/_components/roulette-sheet"
import { formSectionClass } from "~/app/_components/start-shared"
import { Badge } from "~/components/ui/badge"
import { Button } from "~/components/ui/button"
import { Input } from "~/components/ui/input"
import { ToggleGroup, ToggleGroupItem } from "~/components/ui/toggle-group"
import {
  clearStoreCart,
  formatMoney,
  getStoreCart,
  parsePrice,
  subscribeCarts,
  type CartItem,
} from "~/lib/cart"
import { foldSearchText } from "~/lib/search-fold"
import { api } from "~/trpc/react"

const personToggleClass =
  "bg-surface-5! text-foreground shadow-shadow transition-all data-pressed:translate-x-boxShadowX data-pressed:translate-y-boxShadowY data-pressed:bg-surface-2! data-pressed:text-foreground data-pressed:shadow-none aria-pressed:translate-x-boxShadowX aria-pressed:translate-y-boxShadowY aria-pressed:bg-surface-2! aria-pressed:text-foreground aria-pressed:shadow-none"

type PersonMode = "phone" | "username" | "self"

type PersonRow = {
  id: string
  mode: PersonMode
  query: string
  selectedUser: {
    id: string
    username: string | null
    phone: string | null
    name: string | null
    image: string | null
  } | null
  locked: boolean
}

type ShareView = {
  key: string
  label: string
  amount: number
  phone: string
  peyTransactionId: string | null
  codiQrId: string | null
  status: "PENDING" | "PAID" | "ERROR"
  message?: string
}

function orderItemsFromCart(items: CartItem[]) {
  return items.map((item) => ({
    slug: item.slug,
    name: item.name,
    price: item.price,
    quantity: item.quantity,
    image: item.image || undefined,
    variant: item.variant,
    extras: item.extras,
  }))
}

function newRow(partial?: Partial<PersonRow>): PersonRow {
  return {
    id: crypto.randomUUID(),
    mode: "phone",
    query: "",
    selectedUser: null,
    locked: false,
    ...partial,
  }
}

function rowIsValid(row: PersonRow) {
  if (row.mode === "self") {
    return row.locked
  }
  if (row.mode === "username") {
    return Boolean(row.selectedUser?.id)
  }
  const phone = row.query.replace(/\D/g, "")
  if (row.selectedUser?.id) {
    return true
  }
  return phone.length === 10
}

export function SplitBillPage({ storeSlug }: { storeSlug: string }) {
  const router = useRouter()
  const [items, setItems] = useState<CartItem[]>([])
  const [hydrated, setHydrated] = useState(false)
  const [rows, setRows] = useState<PersonRow[]>([newRow()])
  const [formError, setFormError] = useState<string | null>(null)
  const [orderId, setOrderId] = useState<string | null>(null)
  const [shares, setShares] = useState<ShareView[]>([])
  const [rouletteOpen, setRouletteOpen] = useState(false)
  const [retryPhone, setRetryPhone] = useState<Record<string, string>>({})
  const [activeQr, setActiveQr] = useState<{
    key: string
    id: string
    imageSrc: string | null
    qrString: string | null
    amount: number
    concept: string
    numRef: string
  } | null>(null)

  const me = api.user.me.useQuery()
  // Warm the `@` people index so suggestions filter locally (no per-keystroke RTT).
  api.user.searchIndex.useQuery(undefined, {
    staleTime: 5 * 60_000,
  })

  useEffect(() => {
    const sync = () => {
      setItems(getStoreCart(storeSlug)?.items ?? [])
      setHydrated(true)
    }
    sync()
    return subscribeCarts(sync)
  }, [storeSlug])

  useEffect(() => {
    if (!hydrated) return
    // Roulette success navigates to operation-success; do not bounce to /cart
    // while that sheet is open (roulette orderId lives inside the sheet).
    if (items.length === 0 && !orderId && !rouletteOpen) {
      router.replace("/cart")
    }
  }, [hydrated, items.length, orderId, rouletteOpen, router])

  const subtotal = items.reduce(
    (total, item) => total + parsePrice(item.price) * item.quantity,
    0,
  )
  const validRows = rows.filter(rowIsValid)
  const hasSelf = rows.some((row) => row.mode === "self" && row.locked)
  const canPay = validRows.length >= 2 && validRows.length <= 4 && hasSelf

  const createSplit = api.checkout.createSplit.useMutation({
    onSuccess: (data) => {
      setFormError(null)
      setOrderId(data.orderId)
      setShares(
        data.shares.map((share) => ({
          key: share.key,
          label: share.label,
          amount: share.amount,
          phone: share.phone,
          peyTransactionId: share.peyTransactionId,
          codiQrId: null,
          status: share.status,
          message: share.message,
        })),
      )
    },
    onError: (error) => {
      setFormError(error.message)
    },
  })

  const splitStatus = api.checkout.getSplitStatus.useQuery(
    { orderId: orderId! },
    {
      enabled: Boolean(orderId),
      refetchInterval: orderId ? 5_000 : false,
    },
  )

  useEffect(() => {
    if (!splitStatus.data) return
    setShares(splitStatus.data.shares)
    if (splitStatus.data.status === "PAID" && orderId) {
      clearStoreCart(storeSlug)
      router.push(`/operation-success/${orderId}`)
    }
  }, [splitStatus.data, router, storeSlug, orderId])

  const retryShare = api.checkout.retrySplitShare.useMutation({
    onSuccess: (data) => {
      setShares((prev) =>
        prev.map((share) =>
          share.key === data.key
            ? {
                ...share,
                status: data.status,
                peyTransactionId: data.peyTransactionId,
                codiQrId: data.codiQrId ?? null,
                message: "message" in data ? data.message : undefined,
              }
            : share,
        ),
      )
      if ("qr" in data && data.qr) {
        setActiveQr({
          key: data.key,
          id: data.qr.id,
          imageSrc: data.qr.imageSrc,
          qrString: data.qr.qrString,
          amount: data.qr.amount,
          concept: data.qr.concept,
          numRef: data.qr.numRef,
        })
      }
      void splitStatus.refetch()
    },
    onError: (error) => {
      setFormError(error.message)
    },
  })

  function setRow(id: string, patch: Partial<PersonRow>) {
    setRows((prev) =>
      prev.map((row) => (row.id === id ? { ...row, ...patch } : row)),
    )
  }

  function addSelfRow() {
    if (hasSelf) return
    const phone = me.data?.phone?.replace(/\D/g, "").slice(0, 10) ?? ""
    if (phone.length !== 10) {
      setFormError("Agrega tu teléfono en el perfil.")
      return
    }
    const firstEmpty = rows.find((row) => !rowIsValid(row))
    if (firstEmpty) {
      setRow(firstEmpty.id, {
        mode: "self",
        query: phone,
        selectedUser: null,
        locked: true,
      })
      return
    }
    if (rows.length >= 4) return
    setRows((prev) => [
      ...prev,
      newRow({
        mode: "self",
        query: phone,
        locked: true,
      }),
    ])
  }

  function peopleFromRows(): {
    people: RoulettePersonInput[]
    wheelPeople: RouletteWheelPerson[]
  } {
    const people: RoulettePersonInput[] = []
    const wheelPeople: RouletteWheelPerson[] = []
    for (const row of validRows) {
      if (row.mode === "self") {
        people.push({ kind: "self" })
        wheelPeople.push({
          key: "self",
          label: me.data?.username
            ? `@${me.data.username}`
            : (me.data?.name ?? "Yo"),
        })
        continue
      }
      if (row.mode === "username" || row.selectedUser?.id) {
        const user = row.selectedUser!
        people.push({ kind: "user", userId: user.id })
        wheelPeople.push({
          key: user.id,
          label: user.username
            ? `@${user.username}`
            : (user.name ?? user.phone ?? "User"),
        })
        continue
      }
      const phone = row.query.replace(/\D/g, "").slice(0, 10)
      people.push({ kind: "phone", phone })
      wheelPeople.push({ key: `phone:${phone}`, label: phone })
    }
    return { people, wheelPeople }
  }

  function submitSplit() {
    if (!canPay || subtotal <= 0) return
    setFormError(null)
    const { people } = peopleFromRows()
    createSplit.mutate({
      storeSlug,
      amount: subtotal,
      items: orderItemsFromCart(items),
      people,
    })
  }

  const roulettePeople = peopleFromRows()

  if (!hydrated) {
    return (
      <div className="bg-background min-h-dvh text-foreground">
        <div className="mx-auto flex h-dvh w-full max-w-[430px] items-center justify-center bg-surface-3">
          <p className="text-sm text-foreground/70">Cargando…</p>
        </div>
      </div>
    )
  }

  return (
    <div className="bg-background min-h-dvh text-foreground">
      <div className="relative mx-auto flex h-dvh w-full max-w-[430px] flex-col bg-surface-3">
        <header className="border-border flex items-center gap-3 border-b-2 bg-surface-4 px-4 py-4">
          <Link
            href="/cart"
            aria-label="Back"
            className="grid size-10 place-items-center rounded-full border-2 border-border bg-surface-5 shadow-shadow"
          >
            <ArrowLeft className="size-4" />
          </Link>
          <div className="min-w-0">
            <p className="text-sm font-heading">Dividir la cuenta</p>
            <p className="truncate text-xs text-foreground/70">
              {formatMoney(subtotal)}
            </p>
          </div>
        </header>

        <div className="min-h-0 flex-1 overflow-y-auto px-4 py-4 pb-28">
          {!orderId ? (
            <div className="space-y-4">
              <div>
                <h1 className="text-2xl font-heading">Dividir la cuenta</h1>
                <p className="mt-1 text-sm text-foreground/70">
                  Selecciona con quién dividir la cuenta (mín. 2, máx. 4
                  personas)
                </p>
              </div>

              {formError ? (
                <p className="text-sm text-red-700">{formError}</p>
              ) : null}

              <ul className="space-y-3">
                {rows.map((row, index) => (
                  <PersonRowEditor
                    key={row.id}
                    row={row}
                    index={index}
                    surfaceClass={formSectionClass(index)}
                    showSelf={index === 0 && (!hasSelf || row.mode === "self")}
                    selfProfile={{
                      username: me.data?.username ?? "",
                      image: me.data?.image ?? null,
                    }}
                    onChange={(patch) => setRow(row.id, patch)}
                    onRemove={
                      rows.length > 1
                        ? () =>
                            setRows((prev) =>
                              prev.filter((entry) => entry.id !== row.id),
                            )
                        : undefined
                    }
                    onPickSelf={() => {
                      const phone =
                        me.data?.phone?.replace(/\D/g, "").slice(0, 10) ?? ""
                      if (phone.length !== 10) {
                        setFormError("Agrega tu teléfono en el perfil.")
                        return
                      }
                      setRow(row.id, {
                        mode: "self",
                        query: phone,
                        selectedUser: null,
                        locked: true,
                      })
                    }}
                  />
                ))}
              </ul>

              {rows.length < 4 && validRows.length === rows.length ? (
                <Button
                  type="button"
                  variant="neutral"
                  className="bg-surface-4! w-full"
                  onClick={() => setRows((prev) => [...prev, newRow()])}
                >
                  <Plus className="size-4" />
                  Agregar persona
                </Button>
              ) : null}

              {!hasSelf ? (
                <Button
                  type="button"
                  variant="neutral"
                  className="bg-surface-5! w-full"
                  onClick={addSelfRow}
                >
                  Incluirme (Yo)
                </Button>
              ) : null}
            </div>
          ) : orderId ? (
            <div className="space-y-4">
              <div>
                <h1 className="text-2xl font-heading">Pagos de la cuenta</h1>
                <p className="mt-1 text-sm text-foreground/70">
                  Esperando que cada persona pague su parte
                </p>
              </div>

              {formError ? (
                <p className="text-sm text-red-700">{formError}</p>
              ) : null}

              <ul className="space-y-3">
                {shares.map((share, index) => (
                  <li
                    key={share.key}
                    className={`rounded-2xl border-2 border-border p-4 shadow-shadow ${formSectionClass(index)}`}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p className="flex items-center gap-2 text-sm font-heading">
                          {share.label}
                          {share.status === "PAID" ? (
                            <Check
                              className="size-4 text-emerald-700"
                              aria-label="Pagado"
                            />
                          ) : null}
                        </p>
                        <p className="text-xs text-foreground/70">
                          {formatMoney(share.amount)}
                        </p>
                      </div>
                      <Badge
                        className={
                          share.status === "PAID"
                            ? "bg-emerald-200!"
                            : share.status === "ERROR"
                              ? "bg-red-200!"
                              : "bg-amber-200!"
                        }
                      >
                        {share.status === "PAID"
                          ? "Exitosa"
                          : share.status === "ERROR"
                            ? "Error"
                            : "Pendiente"}
                      </Badge>
                    </div>

                    {share.message ? (
                      <p className="mt-2 text-xs text-red-700">{share.message}</p>
                    ) : null}

                    {share.status === "ERROR" ||
                    (share.status === "PENDING" && !share.peyTransactionId && !share.codiQrId) ? (
                      <div className="mt-3 space-y-2">
                        <Button
                          type="button"
                          variant="neutral"
                          className="bg-surface-4! w-full"
                          disabled={retryShare.isPending}
                          onClick={() =>
                            retryShare.mutate({
                              orderId,
                              key: share.key,
                              method: "qr",
                            })
                          }
                        >
                          Pagar con código QR
                        </Button>
                        <div className="flex gap-2">
                          <Input
                            inputMode="numeric"
                            placeholder="Teléfono"
                            value={retryPhone[share.key] ?? share.phone}
                            onChange={(event) =>
                              setRetryPhone((prev) => ({
                                ...prev,
                                [share.key]: event.target.value
                                  .replace(/\D/g, "")
                                  .slice(0, 10),
                              }))
                            }
                            className="bg-surface-5! h-11"
                          />
                          <Button
                            type="button"
                            className="shrink-0"
                            disabled={
                              retryShare.isPending ||
                              (retryPhone[share.key] ?? share.phone).length !==
                                10
                            }
                            onClick={() =>
                              retryShare.mutate({
                                orderId,
                                key: share.key,
                                method: "push",
                                phone:
                                  retryPhone[share.key] ?? share.phone,
                              })
                            }
                          >
                            Enviar notificación push
                          </Button>
                        </div>
                      </div>
                    ) : null}

                    {activeQr?.key === share.key ? (
                      <div className="mt-3 flex flex-col items-center gap-2">
                        {activeQr.qrString ? (
                          <CodiQr
                            data={activeQr.qrString}
                            label={`CoDi QR for ${activeQr.concept}`}
                          />
                        ) : activeQr.imageSrc ? (
                          <Image
                            src={activeQr.imageSrc}
                            alt={`CoDi QR for ${activeQr.concept}`}
                            width={224}
                            height={224}
                            unoptimized
                            className="size-56 rounded-2xl border-2 border-border bg-white p-2 shadow-shadow"
                          />
                        ) : null}
                        <p className="text-xs text-foreground/70">
                          ref {activeQr.numRef}
                        </p>
                      </div>
                    ) : null}
                  </li>
                ))}
              </ul>
            </div>
          ) : null}
        </div>

        {!orderId ? (
          <div className="border-border absolute inset-x-0 bottom-0 z-20 border-t-2 bg-surface-2 px-4 py-3">
            <div className="flex gap-2">
              <Button
                type="button"
                variant="neutral"
                className="bg-surface-1! h-12 flex-1"
                disabled={!canPay || createSplit.isPending || subtotal <= 0}
                onClick={() => setRouletteOpen(true)}
              >
                La Ruleta
              </Button>
              <Button
                type="button"
                className="h-12 flex-1"
                disabled={!canPay || createSplit.isPending || subtotal <= 0}
                onClick={submitSplit}
              >
                {createSplit.isPending ? "Creando pagos…" : "Proceder al pago"}
              </Button>
            </div>
          </div>
        ) : null}
      </div>

      <RouletteSheet
        open={rouletteOpen}
        onOpenChange={setRouletteOpen}
        storeSlug={storeSlug}
        amount={subtotal}
        items={orderItemsFromCart(items)}
        people={roulettePeople.people}
        wheelPeople={roulettePeople.wheelPeople}
      />
    </div>
  )
}

function PersonRowEditor({
  row,
  index,
  surfaceClass,
  showSelf,
  selfProfile,
  onChange,
  onRemove,
  onPickSelf,
}: {
  row: PersonRow
  index: number
  surfaceClass: string
  showSelf: boolean
  selfProfile: { username: string; image: string | null }
  onChange: (patch: Partial<PersonRow>) => void
  onRemove?: () => void
  onPickSelf: () => void
}) {
  const searchMode = row.mode === "username" ? "username" : "phone"
  const peopleIndex = api.user.searchIndex.useQuery(undefined, {
    staleTime: 5 * 60_000,
    enabled: searchMode === "username" && !row.locked,
  })
  const debouncedPhone = useDebouncedValue(row.query, 60)
  const phoneSearch = api.user.search.useQuery(
    {
      mode: "phone",
      query: debouncedPhone.replace(/\D/g, ""),
    },
    {
      enabled:
        searchMode === "phone" &&
        !row.locked &&
        debouncedPhone.replace(/\D/g, "").length >= 3,
      staleTime: 60_000,
    },
  )

  const suggestions = useMemo(() => {
    if (searchMode === "phone") {
      return phoneSearch.data ?? []
    }

    const raw = row.query.replace(/^@/, "").trim()
    if (!raw) return []
    const folded = foldSearchText(raw)
    const people = peopleIndex.data ?? []

    return people
      .map((person) => {
        const username = person.username ?? ""
        const nameFolded = foldSearchText(person.name ?? "")
        const handleFolded = foldSearchText(person.handle ?? "")
        const storeFolded = foldSearchText(person.storeName ?? "")
        let rank = 99
        if (username === folded) rank = 0
        else if (username.startsWith(folded)) rank = 1
        else if (username.includes(folded)) rank = 2
        else if (nameFolded.includes(folded)) rank = 3
        else if (handleFolded.includes(folded) || storeFolded.includes(folded))
          rank = 4
        else return null
        return { person, rank }
      })
      .filter((entry): entry is NonNullable<typeof entry> => entry !== null)
      .sort(
        (a, b) =>
          a.rank - b.rank ||
          (a.person.username ?? "").localeCompare(b.person.username ?? ""),
      )
      .slice(0, 8)
      .map(({ person }) => ({
        id: person.id,
        username: person.username,
        phone: person.phone,
        name: person.name,
        image: person.image,
      }))
  }, [searchMode, row.query, peopleIndex.data, phoneSearch.data])

  const phoneOnly =
    row.mode === "phone" &&
    !row.selectedUser &&
    row.query.replace(/\D/g, "").length === 10
  const isAdded =
    (row.mode === "self" && row.locked) ||
    Boolean(row.selectedUser) ||
    phoneOnly

  if (isAdded) {
    const label =
      row.mode === "self"
        ? "Yo"
        : row.selectedUser?.username
          ? `@${row.selectedUser.username}`
          : (row.selectedUser?.name ?? row.query)
    const subtitle =
      row.mode === "self"
        ? row.query
        : (row.selectedUser?.phone ?? (phoneOnly ? row.query : null))
    const avatarName =
      row.selectedUser?.username ??
      row.selectedUser?.phone ??
      row.query ??
      "user"

    return (
      <li
        className={`rounded-2xl border-2 border-border p-3 shadow-shadow ${surfaceClass}`}
      >
        <div className="flex items-center gap-3">
          <ProfileAvatar
            name={
              row.mode === "self"
                ? selfProfile.username || row.query || "yo"
                : avatarName
            }
            image={
              row.mode === "self"
                ? selfProfile.image
                : row.selectedUser?.image
            }
            alt=""
            size={40}
            className="size-10"
          />
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-heading">{label}</p>
            {subtitle ? (
              <p className="truncate text-xs text-foreground/70">{subtitle}</p>
            ) : null}
          </div>
          <Button
            type="button"
            size="icon-sm"
            variant="neutral"
            className="bg-surface-4!"
            aria-label="Quitar persona"
            onClick={() => {
              if (onRemove) {
                onRemove()
                return
              }
              onChange({
                query: "",
                selectedUser: null,
                locked: false,
                mode: row.mode === "username" ? "username" : "phone",
              })
            }}
          >
            ×
          </Button>
        </div>
      </li>
    )
  }

  return (
    <li
      className={`space-y-2 rounded-2xl border-2 border-border p-3 shadow-shadow ${surfaceClass}`}
    >
      <div className="flex items-center justify-between gap-2">
        <p className="text-xs text-foreground/70">Persona {index + 1}</p>
        {onRemove ? (
          <Button
            type="button"
            size="icon-sm"
            variant="neutral"
            className="bg-surface-4!"
            onClick={onRemove}
          >
            ×
          </Button>
        ) : null}
      </div>

      <div className="flex flex-wrap gap-2">
        <ToggleGroup
          value={[row.mode === "username" ? "username" : "phone"]}
          onValueChange={(next) => {
            const value = next[0]
            if (value !== "phone" && value !== "username") return
            onChange({
              mode: value,
              query: "",
              selectedUser: null,
              locked: false,
            })
          }}
          className="min-w-0 flex-1"
        >
          <ToggleGroupItem
            value="phone"
            className={`flex-1 text-xs ${personToggleClass}`}
          >
            Tel
          </ToggleGroupItem>
          <ToggleGroupItem
            value="username"
            className={`flex-1 text-xs ${personToggleClass}`}
          >
            @
          </ToggleGroupItem>
        </ToggleGroup>
        {showSelf ? (
          <Button
            type="button"
            size="sm"
            variant="neutral"
            className="bg-surface-1!"
            onClick={onPickSelf}
          >
            Yo
          </Button>
        ) : null}
      </div>

      <div className="relative">
        <Input
          value={row.query}
          onChange={(event) => {
            const raw = event.target.value
            onChange({
              query:
                row.mode === "phone"
                  ? raw.replace(/\D/g, "").slice(0, 10)
                  : raw.replace(/^@/, "").slice(0, 40),
              selectedUser: null,
            })
          }}
          placeholder={
            row.mode === "username" ? "@user, nombre o tienda" : "5512345678"
          }
          inputMode={row.mode === "phone" ? "numeric" : "text"}
          className="bg-surface-5! h-11 font-heading"
        />
        {suggestions.length > 0 ? (
          <ul className="absolute inset-x-0 top-full z-10 mt-1 max-h-48 overflow-y-auto rounded-xl border-2 border-border bg-surface-5 shadow-shadow">
            {suggestions.map((user, suggestionIndex) => (
              <li key={user.id}>
                <button
                  type="button"
                  className={`flex w-full items-center gap-3 px-3 py-2 text-left ${formSectionClass(suggestionIndex)}`}
                  onClick={() =>
                    onChange({
                      selectedUser: user,
                      query:
                        row.mode === "username"
                          ? (user.username ?? "")
                          : (user.phone ?? ""),
                      mode: row.mode === "username" ? "username" : "phone",
                      locked: true,
                    })
                  }
                >
                  <ProfileAvatar
                    name={user.username ?? user.phone ?? "user"}
                    image={user.image}
                    alt=""
                    size={32}
                    className="size-8"
                  />
                  <span className="min-w-0">
                    <span className="block truncate text-sm font-heading">
                      {user.username
                        ? `@${user.username}`
                        : (user.name ?? user.phone)}
                    </span>
                    {user.name || user.phone ? (
                      <span className="block truncate text-xs text-foreground/70">
                        {[user.name, user.phone].filter(Boolean).join(" · ")}
                      </span>
                    ) : null}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        ) : null}
      </div>
    </li>
  )
}

function useDebouncedValue<T>(value: T, delayMs: number) {
  const [debounced, setDebounced] = useState(value)
  useEffect(() => {
    const timer = window.setTimeout(() => setDebounced(value), delayMs)
    return () => window.clearTimeout(timer)
  }, [value, delayMs])
  return debounced
}
