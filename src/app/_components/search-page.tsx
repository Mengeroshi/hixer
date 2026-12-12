"use client"

import Link from "next/link"
import { useEffect, useState } from "react"
import { X } from "lucide-react"

import { AppBottomNav } from "~/app/_components/app-bottom-nav"
import { ProfileAvatar } from "~/app/_components/profile-avatar"
import { formSectionClass } from "~/app/_components/start-shared"
import { Button } from "~/components/ui/button"
import {
  Empty,
  EmptyHeader,
  EmptyTitle,
} from "~/components/ui/empty"
import { Input } from "~/components/ui/input"
import {
  clearRecentSearches,
  listRecentSearches,
  pushRecentSearch,
  removeRecentSearch,
  type RecentSearch,
} from "~/lib/search-recent"
import { api } from "~/trpc/react"

type AccountStore = {
  slug: string
  name: string
  handle: string
  image: string | null
}

type AccountUser = {
  username: string
  name: string
  image: string | null
}

function handleLabel(handle: string) {
  return handle.startsWith("@") ? handle : `@${handle}`
}

export function SearchPage() {
  const [query, setQuery] = useState("")
  const [debounced, setDebounced] = useState("")
  const [recent, setRecent] = useState<RecentSearch[]>([])

  useEffect(() => {
    setRecent(listRecentSearches())
  }, [])

  useEffect(() => {
    const id = window.setTimeout(() => {
      setDebounced(query.trim())
    }, 80)
    return () => window.clearTimeout(id)
  }, [query])

  const suggest = api.search.suggest.useQuery(undefined, {
    enabled: debounced.length === 0,
  })

  const accounts = api.search.accounts.useQuery(
    { query: debounced },
    {
      enabled: debounced.length > 0,
      placeholderData: (previous) => previous,
    },
  )

  function rememberStore(store: AccountStore) {
    setRecent(
      pushRecentSearch({
        kind: "store",
        id: store.slug,
        label: handleLabel(store.handle),
        image: store.image,
        href: `/stores/${store.slug}`,
      }),
    )
  }

  function rememberUser(user: AccountUser) {
    setRecent(
      pushRecentSearch({
        kind: "user",
        id: user.username,
        label: handleLabel(user.username),
        image: user.image,
        href: `/u/${user.username}`,
      }),
    )
  }

  const searching = debounced.length > 0
  const stores = searching
    ? (accounts.data?.stores ?? [])
    : (suggest.data?.stores ?? [])
  const users = searching
    ? (accounts.data?.users ?? [])
    : (suggest.data?.users ?? [])
  const loading = searching ? accounts.isLoading : suggest.isLoading
  const errored = searching ? accounts.isError : suggest.isError
  const noMatches =
    searching && !loading && !errored && stores.length === 0 && users.length === 0

  return (
    <div className="bg-secondary-background min-h-dvh text-foreground">
      <div className="relative mx-auto flex h-dvh w-full max-w-[430px] flex-col bg-surface-3">
        <div className="flex-1 overflow-y-auto pb-28">
          <header className="border-border bg-surface-4 sticky top-0 z-10 border-b-2 px-4 py-4">
            <Input
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Buscar"
              className="bg-surface-5!"
              autoCapitalize="none"
              autoCorrect="off"
              spellCheck={false}
            />
          </header>

          <div className="space-y-6 px-4 py-4">
            {errored ? (
              <p className="text-sm font-heading text-red-700">
                No se pudo buscar.
              </p>
            ) : null}

            {!searching ? (
              <>
                {recent.length > 0 ? (
                  <section className="space-y-3">
                    <div className="flex items-center justify-between gap-3">
                      <h2 className="font-heading">Recientes</h2>
                      <Button
                        type="button"
                        variant="neutral"
                        size="sm"
                        className="bg-surface-5!"
                        onClick={() => setRecent(clearRecentSearches())}
                      >
                        Borrar todo
                      </Button>
                    </div>
                    <ul className="space-y-2">
                      {recent.map((row, index) => (
                        <li key={`${row.kind}-${row.id}`}>
                          <div
                            className={`flex items-center gap-2 rounded-2xl border-2 border-border p-2 shadow-shadow ${formSectionClass(index)}`}
                          >
                            <Link
                              href={row.href}
                              className="flex min-w-0 flex-1 items-center gap-3 px-1 py-1"
                            >
                              <ProfileAvatar
                                name={row.label.replace(/^@/, "")}
                                image={row.image}
                                alt={row.label}
                                className="size-10"
                                size={40}
                              />
                              <span className="min-w-0">
                                <span className="block truncate font-heading">
                                  {row.label}
                                </span>
                              </span>
                            </Link>
                            <Button
                              type="button"
                              size="icon"
                              variant="neutral"
                              className="bg-surface-5! size-9 shrink-0"
                              aria-label="Quitar"
                              onClick={() =>
                                setRecent(
                                  removeRecentSearch(row.kind, row.id),
                                )
                              }
                            >
                              <X className="size-4" />
                            </Button>
                          </div>
                        </li>
                      ))}
                    </ul>
                  </section>
                ) : null}

                <section className="space-y-3">
                  <h2 className="font-heading">Sugeridos</h2>
                  {loading ? (
                    <p className="text-sm text-foreground/70">Cargando…</p>
                  ) : (
                    <AccountLists
                      stores={stores}
                      users={users}
                      onStore={rememberStore}
                      onUser={rememberUser}
                    />
                  )}
                </section>
              </>
            ) : (
              <section className="space-y-3">
                {loading ? (
                  <p className="text-sm text-foreground/70">Cargando…</p>
                ) : null}
                {noMatches ? (
                  <Empty className="bg-surface-5!">
                    <EmptyHeader>
                      <EmptyTitle>Sin resultados</EmptyTitle>
                    </EmptyHeader>
                  </Empty>
                ) : (
                  <AccountLists
                    stores={stores}
                    users={users}
                    onStore={rememberStore}
                    onUser={rememberUser}
                  />
                )}
              </section>
            )}
          </div>
        </div>

        <div className="relative z-30 mx-4 mb-4">
          <AppBottomNav />
        </div>
      </div>
    </div>
  )
}

function AccountLists({
  stores,
  users,
  onStore,
  onUser,
}: {
  stores: AccountStore[]
  users: AccountUser[]
  onStore: (store: AccountStore) => void
  onUser: (user: AccountUser) => void
}) {
  let index = 0
  return (
    <ul className="space-y-2">
      {stores.map((store) => {
        const surface = formSectionClass(index)
        index += 1
        return (
          <li key={`store-${store.slug}`}>
            <Link
              href={`/stores/${store.slug}`}
              onClick={() => onStore(store)}
              className={`flex items-center gap-3 rounded-2xl border-2 border-border p-3 shadow-shadow ${surface}`}
            >
              <ProfileAvatar
                name={store.handle}
                image={store.image}
                alt={store.name}
                className="size-10"
                size={40}
              />
              <span className="min-w-0">
                <span className="block truncate font-heading">
                  {handleLabel(store.handle)}
                </span>
                <span className="block truncate text-xs text-foreground/70">
                  {store.name}
                </span>
              </span>
            </Link>
          </li>
        )
      })}
      {users.map((user) => {
        const surface = formSectionClass(index)
        index += 1
        return (
          <li key={`user-${user.username}`}>
            <Link
              href={`/u/${user.username}`}
              onClick={() => onUser(user)}
              className={`flex items-center gap-3 rounded-2xl border-2 border-border p-3 shadow-shadow ${surface}`}
            >
              <ProfileAvatar
                name={user.username}
                image={user.image}
                alt={user.username}
                className="size-10"
                size={40}
              />
              <span className="min-w-0">
                <span className="block truncate font-heading">
                  {handleLabel(user.username)}
                </span>
                {user.name ? (
                  <span className="block truncate text-xs text-foreground/70">
                    {user.name}
                  </span>
                ) : null}
              </span>
            </Link>
          </li>
        )
      })}
    </ul>
  )
}
