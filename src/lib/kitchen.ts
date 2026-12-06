export const KITCHEN_STATUSES = ["RECEIVED", "PREPARING", "READY"] as const

export type KitchenStatus = (typeof KITCHEN_STATUSES)[number]

export function isKitchenStatus(value: unknown): value is KitchenStatus {
  return (
    typeof value === "string" &&
    (KITCHEN_STATUSES as readonly string[]).includes(value)
  )
}

export function kitchenStatusLabel(status: string | null | undefined) {
  switch (status) {
    case "RECEIVED":
      return "orden recibida"
    case "PREPARING":
      return "en preparación"
    case "READY":
      return "Listo"
    default:
      return "orden recibida"
  }
}

export function kitchenPulseClass(status: string | null | undefined) {
  if (status === "READY") {
    return "animate-pulse bg-emerald-300!"
  }
  if (status === "PREPARING") {
    return "animate-pulse bg-amber-300!"
  }
  return "bg-surface-2!"
}

export function formatReadyCountdown(
  estimatedReadyAt: Date | string | null | undefined,
  now = Date.now(),
) {
  if (!estimatedReadyAt) {
    return "Sin tiempo"
  }
  const target = new Date(estimatedReadyAt).getTime()
  if (Number.isNaN(target)) {
    return "Sin tiempo"
  }
  const diffMs = target - now
  if (diffMs <= 0) {
    return "Listo"
  }
  const totalSeconds = Math.ceil(diffMs / 1000)
  const minutes = Math.floor(totalSeconds / 60)
  const seconds = totalSeconds % 60
  if (minutes >= 60) {
    const hours = Math.floor(minutes / 60)
    const rem = minutes % 60
    return `${hours}h ${rem}m`
  }
  return `${minutes}:${String(seconds).padStart(2, "0")}`
}
