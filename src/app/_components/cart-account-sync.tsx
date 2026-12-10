"use client"

import { useEffect, useRef } from "react"

import { useHasMounted } from "~/app/_components/start-shared"
import {
  activateAccountCartBackend,
  activateGuestCartBackend,
  cartsHaveItems,
  peekGuestCarts,
  wipeGuestCarts,
  type CartsState,
} from "~/lib/cart"
import { api } from "~/trpc/react"

export function CartAccountSync({ signedIn }: { signedIn: boolean }) {
  const mounted = useHasMounted()
  const hydrated = useRef(false)
  const replace = api.cart.replace.useMutation()
  const mergeGuest = api.cart.mergeGuest.useMutation()
  const persistRef = useRef<(carts: CartsState) => void>(() => undefined)
  persistRef.current = (carts) => {
    replace.mutate({ carts })
  }

  const accountCart = api.cart.get.useQuery(undefined, {
    enabled: mounted && signedIn,
    retry: false,
  })

  useEffect(() => {
    if (!signedIn) {
      hydrated.current = false
      activateGuestCartBackend()
    }
  }, [signedIn])

  useEffect(() => {
    if (!signedIn || !accountCart.isSuccess || hydrated.current) {
      return
    }
    hydrated.current = true

    const persist = (carts: CartsState) => {
      persistRef.current(carts)
    }

    const guest = peekGuestCarts()
    if (cartsHaveItems(guest)) {
      mergeGuest.mutate(
        { carts: guest },
        {
          onSuccess: (data) => {
            wipeGuestCarts()
            activateAccountCartBackend(data.carts, persist)
          },
          onError: () => {
            activateAccountCartBackend(accountCart.data?.carts ?? {}, persist)
          },
        },
      )
      return
    }

    activateAccountCartBackend(accountCart.data?.carts ?? {}, persist)
    // eslint-disable-next-line react-hooks/exhaustive-deps -- hydrate once per signed-in session
  }, [signedIn, accountCart.isSuccess, accountCart.data])

  return null
}
