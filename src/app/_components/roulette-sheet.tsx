"use client"

import dynamic from "next/dynamic"
import { useEffect, useMemo, useRef, useState } from "react"
import { useRouter } from "next/navigation"

import { Badge } from "~/components/ui/badge"
import { Button } from "~/components/ui/button"
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "~/components/ui/sheet"
import { formatMoney } from "~/lib/cart"
import { api } from "~/trpc/react"

const Wheel = dynamic(
  () => import("react-custom-roulette").then((mod) => mod.Wheel),
  {
    ssr: false,
    loading: () => (
      <div className="grid size-[280px] place-items-center rounded-full border-2 border-border bg-surface-4 text-sm text-foreground/70">
        Cargando…
      </div>
    ),
  },
)

export type RoulettePersonInput =
  | { kind: "self" }
  | { kind: "user"; userId: string }
  | { kind: "phone"; phone: string }

export type RouletteWheelPerson = {
  key: string
  label: string
}

type SpinPhase =
  | "idle"
  | "spinning"
  | "ready"
  | "charging"
  | "waiting"
  | "failed"

function readCssColor(name: string) {
  return getComputedStyle(document.documentElement)
    .getPropertyValue(name)
    .trim()
}

function readPaletteWheelColors() {
  return [
    readCssColor("--surface-1"),
    readCssColor("--surface-2"),
    readCssColor("--surface-3"),
    readCssColor("--surface-4"),
    readCssColor("--surface-5"),
  ].filter(Boolean)
}

function pointerSrc(fill: string, stroke: string) {
  return (
    "data:image/svg+xml," +
    encodeURIComponent(
      `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 40 40" width="40" height="40">
        <path d="M8 6 L34 20 L8 34 Z" fill="${fill}" stroke="${stroke}" stroke-width="2" stroke-linejoin="round"/>
      </svg>`,
    )
  )
}

function formatWheelLabel(label: string, maxChars: number) {
  const trimmed = label.trim()
  if (!trimmed) return "?"
  if (trimmed.length <= maxChars) return trimmed
  if (trimmed.startsWith("@")) {
    return `${trimmed.slice(0, maxChars - 1)}…`
  }
  if (/^\d{10}$/.test(trimmed)) {
    return `${trimmed.slice(0, 3)}…${trimmed.slice(-3)}`
  }
  return `${trimmed.slice(0, maxChars - 1)}…`
}

type CartLine = {
  slug: string
  name: string
  price: string
  quantity: number
  image?: string
  variant?: string
  extras?: string[]
}

export function RouletteSheet({
  open,
  onOpenChange,
  storeSlug,
  amount,
  items,
  people,
  wheelPeople,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  storeSlug: string
  amount: number
  items: CartLine[]
  people: RoulettePersonInput[]
  wheelPeople: RouletteWheelPerson[]
}) {
  const router = useRouter()
  const [phase, setPhase] = useState<SpinPhase>("idle")
  const [orderId, setOrderId] = useState<string | null>(null)
  const [winnerKey, setWinnerKey] = useState<string | null>(null)
  const [winnerLabel, setWinnerLabel] = useState<string | null>(null)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)
  const [secondsLeft, setSecondsLeft] = useState(60)
  const [mustSpin, setMustSpin] = useState(false)
  const [prizeNumber, setPrizeNumber] = useState(0)
  const [surfaceColors, setSurfaceColors] = useState<string[]>([])
  const [inkColor, setInkColor] = useState("")
  const [borderColor, setBorderColor] = useState("")

  const prizeRef = useRef(0)
  const spinOrderIdRef = useRef<string | null>(null)

  useEffect(() => {
    setSurfaceColors(readPaletteWheelColors())
    setInkColor(
      readCssColor("--foreground") || readCssColor("--color-foreground"),
    )
    setBorderColor(
      readCssColor("--border") || readCssColor("--color-border"),
    )
  }, [open])

  const wheelData = useMemo(() => {
    const maxChars =
      wheelPeople.length <= 2 ? 16 : wheelPeople.length === 3 ? 12 : 10
    return wheelPeople.map((person, index) => ({
      option: formatWheelLabel(person.label, maxChars),
      style: {
        backgroundColor:
          surfaceColors[index % Math.max(surfaceColors.length, 1)] ??
          surfaceColors[0],
        textColor: inkColor || undefined,
        fontSize: wheelPeople.length <= 2 ? 20 : 17,
      },
    }))
  }, [wheelPeople, surfaceColors, inkColor])

  // surface-2 = primary action accent for the pointer tip
  const pointerFill = surfaceColors[1] ?? surfaceColors[0] ?? ""
  const palettePointerSrc =
    pointerFill && borderColor
      ? pointerSrc(pointerFill, borderColor)
      : ""

  const createSpin = api.checkout.createRouletteSpin.useMutation({
    onSuccess: (data) => {
      setOrderId(data.orderId)
      setWinnerKey(data.winnerKey)
      setWinnerLabel(data.label)
      if (data.status === "ERROR") {
        setErrorMessage(data.message ?? "Este número no está en Banxico.")
        setPhase("failed")
        return
      }
      setPhase("waiting")
      setSecondsLeft(60)
    },
    onError: (error) => {
      setErrorMessage(error.message)
      setPhase("failed")
    },
  })

  const paidNavRef = useRef(false)
  const status = api.checkout.getRouletteStatus.useQuery(
    { orderId: orderId! },
    {
      enabled: Boolean(orderId) && phase === "waiting" && !paidNavRef.current,
      refetchInterval:
        phase === "waiting" && !paidNavRef.current ? 2_000 : false,
    },
  )

  useEffect(() => {
    if (!status.data || phase !== "waiting" || paidNavRef.current) return
    // Paid → ticket page. Do not clear the cart here: the split page redirects
    // to /cart when items are empty and its orderId is still null (roulette
    // keeps its own id). operation-success clears the cart once PAID loads.
    if (status.data.status === "PAID" && orderId) {
      paidNavRef.current = true
      const id = orderId
      router.replace(`/operation-success/${id}`)
      onOpenChange(false)
      return
    }
    setSecondsLeft(status.data.secondsLeft)
    if (
      status.data.status === "ERROR" ||
      (status.data.status === "PENDING" && status.data.secondsLeft === 0)
    ) {
      setErrorMessage(
        status.data.status === "ERROR"
          ? (status.data.message ?? "Este número no está en Banxico.")
          : null,
      )
      setPhase("failed")
    }
  }, [status.data, phase, router, onOpenChange, orderId])

  useEffect(() => {
    if (!open) {
      // Keep paidNavRef so a close-from-PAID does not re-arm waiting polls.
      if (!paidNavRef.current) {
        setPhase("idle")
        setOrderId(null)
        setWinnerKey(null)
        setWinnerLabel(null)
        setErrorMessage(null)
        setSecondsLeft(60)
        setMustSpin(false)
        setPrizeNumber(0)
        prizeRef.current = 0
        spinOrderIdRef.current = null
      }
      return
    }
    paidNavRef.current = false
  }, [open])

  function spin(existingOrderId: string | null) {
    if (people.length < 2 || amount <= 0 || mustSpin || createSpin.isPending) {
      return
    }
    if (wheelPeople.length < 2) return

    const next = Math.floor(Math.random() * wheelPeople.length)
    prizeRef.current = next
    spinOrderIdRef.current = existingOrderId
    setPrizeNumber(next)
    setPhase("spinning")
    setErrorMessage(null)
    setWinnerLabel(null)
    setWinnerKey(null)
    setMustSpin(true)
  }

  function handleStopSpinning() {
    setMustSpin(false)
    const winner = wheelPeople[prizeRef.current]
    if (!winner) {
      setPhase("failed")
      setErrorMessage("No se pudo girar de nuevo.")
      return
    }

    setWinnerKey(winner.key)
    setWinnerLabel(winner.label)
    setPhase("ready")
  }

  function sendPush() {
    const key = winnerKey ?? wheelPeople[prizeRef.current]?.key
    if (!key || createSpin.isPending) return
    setPhase("charging")
    setErrorMessage(null)
    createSpin.mutate({
      storeSlug,
      amount,
      items,
      people,
      orderId: spinOrderIdRef.current,
      winnerKey: key,
    })
  }

  const showTimer = phase === "waiting"
  const showActions = phase === "failed"
  const busy =
    mustSpin ||
    phase === "spinning" ||
    phase === "charging" ||
    createSpin.isPending
  const canSpinUi = !busy && wheelData.length >= 2

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent
        side="bottom"
        className="mx-auto max-h-[90dvh] max-w-[430px] overflow-y-auto rounded-t-2xl border-x-2 bg-surface-3 shadow-shadow"
      >
        <SheetHeader>
          <div className="flex items-center gap-2">
            <SheetTitle>La Ruleta</SheetTitle>
            {phase === "waiting" || phase === "charging" ? (
              <Badge className="bg-surface-2!">Pendiente</Badge>
            ) : null}
            {phase === "failed" ? (
              <Badge className="bg-surface-1!">Error</Badge>
            ) : null}
          </div>
          <SheetDescription className="text-left text-sm text-foreground/70">
            Participan todos pero solo uno paga la cuenta
          </SheetDescription>
          <p className="text-lg font-heading text-foreground">
            {formatMoney(amount / 1000)}
          </p>
        </SheetHeader>

        <div className="flex flex-col items-center gap-4 px-4 pb-6">
          <div className="w-full rounded-2xl border-2 border-border bg-surface-5 p-4 shadow-shadow">
            <div className="mx-auto flex w-[280px] justify-center [&>div]:h-[280px]! [&>div]:w-[280px]! [&>div]:max-h-[280px]! [&>div]:max-w-[280px]!">
              {wheelData.length >= 2 && palettePointerSrc ? (
                <Wheel
                  mustStartSpinning={mustSpin}
                  prizeNumber={prizeNumber}
                  data={wheelData}
                  onStopSpinning={handleStopSpinning}
                  backgroundColors={surfaceColors}
                  textColors={[inkColor]}
                  outerBorderColor={borderColor}
                  outerBorderWidth={5}
                  radiusLineColor={borderColor}
                  radiusLineWidth={3}
                  innerBorderColor={borderColor}
                  innerBorderWidth={2}
                  innerRadius={4}
                  fontFamily="Helvetica"
                  fontSize={18}
                  fontWeight={700}
                  textDistance={55}
                  perpendicularText
                  spinDuration={0.18}
                  disableInitialAnimation
                  pointerProps={{
                    src: palettePointerSrc,
                    style: {
                      filter: "drop-shadow(2px 2px 0 var(--border))",
                    },
                  }}
                />
              ) : (
                <div className="grid size-[280px] place-items-center rounded-full border-2 border-border bg-surface-4 text-sm text-foreground/70">
                  {wheelData.length < 2 ? "Agrega personas" : "Cargando…"}
                </div>
              )}
            </div>
          </div>

          {winnerLabel ? (
            <p className="rounded-xl border-2 border-border bg-surface-2 px-3 py-2 text-center text-sm font-heading shadow-shadow">
              Paga {winnerLabel}
              {winnerKey === "self" ? " (tú)" : ""}
            </p>
          ) : null}

          {phase === "charging" ? (
            <p className="text-sm text-foreground/70">Enviando notificación…</p>
          ) : null}

          {showTimer ? (
            <p className="rounded-xl border-2 border-border bg-surface-4 px-3 py-2 text-sm text-foreground shadow-shadow">
              {secondsLeft > 0
                ? `Esperando pago · ${secondsLeft}s`
                : "Tiempo agotado"}
            </p>
          ) : null}

          {errorMessage ? (
            <p className="text-center text-sm text-red-700">{errorMessage}</p>
          ) : null}

          {phase === "idle" || phase === "spinning" ? (
            <Button
              type="button"
              className="bg-surface-2! h-12 w-full"
              disabled={!canSpinUi}
              onClick={() => spin(null)}
            >
              {busy ? "Girando…" : "Gira"}
            </Button>
          ) : null}

          {phase === "ready" ? (
            <div className="grid w-full gap-2">
              <Button
                type="button"
                className="bg-surface-2! h-12 w-full"
                disabled={createSpin.isPending}
                onClick={sendPush}
              >
                Enviar notificación push
              </Button>
              <Button
                type="button"
                variant="neutral"
                className="bg-surface-4! h-11 w-full"
                disabled={busy}
                onClick={() => spin(spinOrderIdRef.current)}
              >
                Volver a girar
              </Button>
            </div>
          ) : null}

          {showActions ? (
            <div className="grid w-full gap-2">
              <Button
                type="button"
                className="bg-surface-2! h-11 w-full"
                disabled={createSpin.isPending}
                onClick={sendPush}
              >
                Enviar notificación push
              </Button>
              <Button
                type="button"
                variant="neutral"
                className="bg-surface-1! h-11 w-full"
                disabled={!canSpinUi}
                onClick={() => spin(orderId)}
              >
                {busy ? "Girando…" : "Volver a girar"}
              </Button>
              <Button
                type="button"
                variant="neutral"
                className="bg-surface-4! h-11 w-full"
                onClick={() => onOpenChange(false)}
              >
                Regresar
              </Button>
            </div>
          ) : null}
        </div>
      </SheetContent>
    </Sheet>
  )
}
