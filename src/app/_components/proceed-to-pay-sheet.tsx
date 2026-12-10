"use client"

import Image from "next/image"
import { useRouter } from "next/navigation"
import { useEffect, useRef, useState } from "react"
import { QrCode, Smartphone, Users } from "lucide-react"

import { CodiQr } from "~/app/_components/codi-qr"
import { Badge } from "~/components/ui/badge"
import { Button } from "~/components/ui/button"
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "~/components/ui/sheet"
import {
  formatMoney,
  getStoreCart,
  parsePrice,
  subscribeCarts,
  type CartItem,
} from "~/lib/cart"
import { api } from "~/trpc/react"

type PayStep = "choose" | "qr" | "push"
type PayBadge = "PENDING" | "PAID" | "REJECTED" | null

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

function badgeLabel(status: PayBadge) {
  if (status === "PENDING") return "Pendiente"
  if (status === "PAID") return "Exitosa"
  if (status === "REJECTED") return "Rechazada"
  return null
}

export function ProceedToPaySheet({
  open,
  onOpenChange,
  storeSlug,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  storeSlug: string
}) {
  const router = useRouter()
  const [step, setStep] = useState<PayStep>("choose")
  const [checkoutError, setCheckoutError] = useState<string | null>(null)
  const [phoneNumber, setPhoneNumber] = useState("")
  const [payBadge, setPayBadge] = useState<PayBadge>(null)
  const [pendingOrderId, setPendingOrderId] = useState<string | null>(null)
  const pendingOrderIdRef = useRef<string | null>(null)
  pendingOrderIdRef.current = pendingOrderId
  const [qr, setQr] = useState<{
    id: string
    imageSrc: string | null
    qrString: string | null
    amount: number
    concept: string
    numRef: string
    storeName: string
    payoutName: string
    orderId: string
  } | null>(null)
  const [push, setPush] = useState<{
    transactionId: string
    amount: number
    phoneNumber: string
    numRef: string
    storeName: string
    payoutName: string
    codiId: string
    orderId: string
  } | null>(null)

  const [items, setItems] = useState<CartItem[]>([])

  const me = api.user.me.useQuery(undefined, {
    enabled: open,
    retry: false,
  })

  useEffect(() => {
    const sync = () => {
      setItems(getStoreCart(storeSlug)?.items ?? [])
    }
    sync()
    return subscribeCarts(sync)
  }, [storeSlug])

  useEffect(() => {
    if (!open) {
      return
    }
    const phone = me.data?.phone?.replace(/\D/g, "").slice(0, 10) ?? ""
    if (phone && phoneNumber === "") {
      setPhoneNumber(phone)
    }
  }, [open, me.data?.phone, phoneNumber])

  const subtotal = items.reduce(
    (total, item) => total + parsePrice(item.price) * item.quantity,
    0,
  )
  const orderItems = orderItemsFromCart(items)
  const orderItemsRef = useRef(orderItems)
  orderItemsRef.current = orderItems

  const createQr = api.checkout.createQr.useMutation({
    onSuccess: (data) => {
      setQr(data)
      setPush(null)
      setCheckoutError(null)
      setPendingOrderId(data.orderId)
      setPayBadge("PENDING")
      setStep("qr")
    },
    onError: (error) => {
      setCheckoutError(error.message)
      setQr(null)
    },
  })

  const createPush = api.checkout.createPush.useMutation({
    onSuccess: (data) => {
      setPush(data)
      setQr(null)
      setCheckoutError(null)
      setPendingOrderId(data.orderId)
      setPayBadge("PENDING")
      setStep("push")
    },
    onError: (error) => {
      setCheckoutError(error.message)
      setPush(null)
    },
  })

  const rejectPending = api.checkout.rejectPending.useMutation({
    onSuccess: () => {
      setPayBadge("REJECTED")
    },
    onError: (error) => {
      setCheckoutError(error.message || "No se pudo cancelar el pago.")
    },
  })

  const getTransaction = api.checkout.getTransaction.useMutation({
    onSuccess: (data) => {
      setCheckoutError(null)

      const raw =
        data.raw && typeof data.raw === "object" && !Array.isArray(data.raw)
          ? (data.raw as { status?: unknown; data?: unknown })
          : null
      const nested =
        raw?.data && typeof raw.data === "object" && !Array.isArray(raw.data)
          ? (raw.data as { status?: unknown })
          : null
      const status =
        data.order?.status ??
        (typeof raw?.status === "string" ? raw.status : null) ??
        (typeof nested?.status === "string" ? nested.status : null) ??
        ""
      const successOrderId = data.order?.id ?? pendingOrderIdRef.current

      if (status === "PAID" && successOrderId) {
        setPayBadge("PAID")
        setPendingOrderId(null)
        router.push(`/operation-success/${successOrderId}`)
      }
    },
    onError: (error) => {
      if (/not found|404/i.test(error.message)) {
        return
      }
      setCheckoutError(error.message)
    },
  })

  const getCodiQrTransactions = api.checkout.getCodiQrTransactions.useMutation({
    onSuccess: (data) => {
      setCheckoutError(null)
      const itemsList = Array.isArray(
        (data.raw as { items?: unknown } | null)?.items,
      )
        ? ((data.raw as { items: Array<{ id?: string }> }).items ?? [])
        : []
      const paidId = itemsList.find((item) => typeof item.id === "string")?.id
      if (paidId) {
        getTransaction.mutate({
          id: paidId,
          storeSlug,
          items: orderItemsRef.current,
        })
      }
    },
    onError: (error) => {
      setCheckoutError(error.message)
    },
  })

  const statusBusy =
    getTransaction.isPending || getCodiQrTransactions.isPending
  const statusBusyRef = useRef(statusBusy)
  statusBusyRef.current = statusBusy
  const pollQrRef = useRef(getCodiQrTransactions.mutate)
  pollQrRef.current = getCodiQrTransactions.mutate
  const pollPushRef = useRef(getTransaction.mutate)
  pollPushRef.current = getTransaction.mutate

  const busy =
    createQr.isPending ||
    createPush.isPending ||
    rejectPending.isPending ||
    statusBusy

  useEffect(() => {
    if (!open) {
      return
    }
    const pollMs = 3000

    if (step === "qr" && qr?.id) {
      const qrId = qr.id
      const tick = () => {
        if (statusBusyRef.current) return
        setCheckoutError(null)
        pollQrRef.current({ id: qrId })
      }
      tick()
      const timer = window.setInterval(tick, pollMs)
      return () => window.clearInterval(timer)
    }

    if (step === "push" && push?.transactionId) {
      const transactionId = push.transactionId
      const tick = () => {
        if (statusBusyRef.current) return
        setCheckoutError(null)
        pollPushRef.current({
          id: transactionId,
          storeSlug,
          items: orderItemsRef.current,
        })
      }
      tick()
      const timer = window.setInterval(tick, pollMs)
      return () => window.clearInterval(timer)
    }
  }, [open, step, qr?.id, push?.transactionId, storeSlug])

  function resetLocalPay() {
    setStep("choose")
    setCheckoutError(null)
    setQr(null)
    setPush(null)
    setPendingOrderId(null)
  }

  function handleOpenChange(next: boolean) {
    if (!next && pendingOrderId && payBadge === "PENDING") {
      const orderId = pendingOrderId
      rejectPending.mutate(
        { orderId },
        {
          onSettled: () => {
            resetLocalPay()
            onOpenChange(false)
          },
        },
      )
      return
    }
    if (!next) {
      resetLocalPay()
      if (payBadge !== "PAID") {
        setPayBadge(null)
      }
    } else {
      setPayBadge(null)
      const phone = me.data?.phone?.replace(/\D/g, "").slice(0, 10) ?? ""
      setPhoneNumber(phone)
      resetLocalPay()
    }
    onOpenChange(next)
  }

  function payWithQr() {
    if (subtotal <= 0 || items.length === 0) return
    setCheckoutError(null)
    setQr(null)
    setPush(null)
    createQr.mutate({ storeSlug, amount: subtotal, items: orderItems })
  }

  function payWithPush() {
    if (subtotal <= 0 || items.length === 0 || phoneNumber.length !== 10) {
      return
    }
    setCheckoutError(null)
    setPush(null)
    createPush.mutate({
      storeSlug,
      amount: subtotal,
      items: orderItems,
      phoneNumber,
    })
  }

  const label = badgeLabel(payBadge)

  return (
    <Sheet open={open} onOpenChange={handleOpenChange}>
      <SheetContent
        side="bottom"
        className="mx-auto max-h-[90dvh] max-w-[430px] overflow-y-auto rounded-t-2xl border-x-2 shadow-shadow"
      >
        <SheetHeader>
          <div className="flex items-center gap-2">
            <SheetTitle>Proceder al Pago</SheetTitle>
            {label ? (
              <Badge
                className={
                  payBadge === "PENDING"
                    ? "bg-amber-200!"
                    : payBadge === "PAID"
                      ? "bg-emerald-200!"
                      : "bg-surface-1!"
                }
              >
                {label}
              </Badge>
            ) : null}
          </div>
          <SheetDescription className="text-left text-lg font-heading text-foreground">
            {formatMoney(subtotal)}
          </SheetDescription>
        </SheetHeader>

        {checkoutError ? (
          <p className="px-4 text-sm text-red-700">{checkoutError}</p>
        ) : null}

        {step === "choose" ? (
          <div className="grid gap-3 px-4 pb-4">
            <button
              type="button"
              disabled={busy || subtotal <= 0}
              onClick={payWithQr}
              className="flex items-center gap-3 rounded-2xl border-2 border-border bg-surface-5 px-4 py-3 text-left shadow-shadow disabled:opacity-50"
            >
              <span className="grid size-10 place-items-center rounded-full border-2 border-border bg-main">
                <QrCode className="size-5" />
              </span>
              <span>
                <span className="block text-sm font-heading">
                  {createQr.isPending ? "Creando QR…" : "Pagar con QR"}
                </span>
                <span className="block text-xs text-foreground/70">
                  Muestra un código CoDi para escanear
                </span>
              </span>
            </button>

            <button
              type="button"
              disabled={busy || phoneNumber.length !== 10 || subtotal <= 0}
              onClick={payWithPush}
              className="flex items-center gap-3 rounded-2xl border-2 border-border bg-surface-5 px-4 py-3 text-left shadow-shadow disabled:opacity-50"
            >
              <span className="grid size-10 place-items-center rounded-full border-2 border-border bg-surface-3">
                <Smartphone className="size-5" />
              </span>
              <span>
                <span className="block text-sm font-heading">
                  {createPush.isPending
                    ? "Enviando…"
                    : "Pagar con notificación push"}
                </span>
                <span className="block text-xs text-foreground/70">
                  {phoneNumber.length === 10
                    ? `Se enviará a ${phoneNumber}`
                    : me.isLoading
                      ? "Cargando teléfono…"
                      : "Agrega un teléfono en tu perfil"}
                </span>
              </span>
            </button>

            <button
              type="button"
              disabled={busy || subtotal <= 0 || !storeSlug}
              onClick={() => {
                router.push(`/split/${storeSlug}`)
              }}
              className="flex items-center gap-3 rounded-2xl border-2 border-border bg-surface-5 px-4 py-3 text-left shadow-shadow disabled:opacity-50"
            >
              <span className="grid size-10 place-items-center rounded-full border-2 border-border bg-surface-2">
                <Users className="size-5" />
              </span>
              <span>
                <span className="block text-sm font-heading">
                  Dividir la cuenta
                </span>
                <span className="block text-xs text-foreground/70">
                  Reparte el total entre 2 a 4 personas
                </span>
              </span>
            </button>
          </div>
        ) : null}

        {step === "qr" && qr ? (
          <div className="flex flex-col items-center gap-3 px-4 pb-4">
            {qr.qrString ? (
              <CodiQr
                data={qr.qrString}
                label={`CoDi QR for ${qr.concept}`}
              />
            ) : qr.imageSrc ? (
              <Image
                src={qr.imageSrc}
                alt={`CoDi QR for ${qr.concept}`}
                width={224}
                height={224}
                unoptimized
                className="size-56 rounded-2xl border-2 border-border bg-white p-2 shadow-shadow"
              />
            ) : (
              <p className="rounded-2xl border-2 border-border bg-surface-5 p-4 text-center text-xs break-all">
                QR creado, pero no hubo payload.
              </p>
            )}
            <p className="text-center text-sm font-heading">
              {formatMoney(qr.amount)}
            </p>
            <p className="text-center text-xs text-foreground/70">
              {qr.payoutName} · ref {qr.numRef}
            </p>
            <p className="text-center text-sm text-foreground/70">
              {statusBusy ? "Revisando pago…" : "Esperando pago…"}
            </p>
            <Button
              type="button"
              variant="neutral"
              className="bg-surface-4! w-full"
              onClick={() => {
                setCheckoutError(null)
                setStep("choose")
              }}
            >
              Volver
            </Button>
          </div>
        ) : null}

        {step === "push" && push ? (
          <div className="grid gap-3 px-4 pb-4 text-center">
            <p className="text-sm font-heading">
              Push enviada a {push.phoneNumber}
            </p>
            <p className="text-lg font-heading">{formatMoney(push.amount)}</p>
            <p className="text-xs text-foreground/70">
              {push.payoutName} · ref {push.numRef}
            </p>
            <p className="text-xs text-foreground/70">
              Folio CoDi {push.codiId}
            </p>
            <p className="text-sm text-foreground/70">
              {statusBusy ? "Revisando pago…" : "Esperando pago…"}
            </p>
            <Button
              type="button"
              variant="neutral"
              className="bg-surface-4! w-full"
              onClick={() => {
                setCheckoutError(null)
                setStep("choose")
              }}
            >
              Volver
            </Button>
          </div>
        ) : null}
      </SheetContent>
    </Sheet>
  )
}
