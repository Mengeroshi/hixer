"use client"

import { useEffect } from "react"
import { useRouter } from "next/navigation"

import { api } from "~/trpc/react"

export function PaymentRedirect({
  transactionId,
}: {
  transactionId: string
}) {
  const router = useRouter()
  const orderQuery = api.checkout.getOrderByTransaction.useQuery({
    peyTransactionId: transactionId,
  })

  useEffect(() => {
    if (orderQuery.data?.id) {
      router.replace(`/operation-success/${orderQuery.data.id}`)
    }
  }, [orderQuery.data?.id, router])

  const forbidden = orderQuery.error?.data?.code === "FORBIDDEN"
  const missing = orderQuery.isSuccess && orderQuery.data === null

  return (
    <div className="bg-secondary-background min-h-dvh text-foreground">
      <div className="relative mx-auto flex h-dvh w-full max-w-[430px] flex-col items-center justify-center bg-surface-5 px-4">
        {orderQuery.isLoading ? (
          <p className="font-heading">Cargando…</p>
        ) : null}
        {forbidden || missing || orderQuery.isError ? (
          <p className="text-center font-heading">
            No se encontró la operación.
          </p>
        ) : null}
      </div>
    </div>
  )
}
