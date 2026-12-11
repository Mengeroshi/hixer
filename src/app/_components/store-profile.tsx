"use client"

import Image from "next/image"
import Link from "next/link"
import { useState } from "react"
import { ChevronRight, Plus, UserRound } from "lucide-react"

import { AppBottomNav } from "~/app/_components/app-bottom-nav"
import { ProfileAvatar } from "~/app/_components/profile-avatar"
import { StoreFollowButton } from "~/app/_components/store-follow-button"
import {
  formSectionClass,
  notify,
  useHasMounted,
} from "~/app/_components/start-shared"
import { Badge } from "~/components/ui/badge"
import { Button, buttonVariants } from "~/components/ui/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "~/components/ui/dropdown-menu"
import { Empty, EmptyTitle } from "~/components/ui/empty"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "~/components/ui/tabs"
import { cn } from "~/lib/utils"
import { formatMoney } from "~/lib/cart"
import { kitchenStatusLabel } from "~/lib/kitchen"
import { signOutAction } from "~/server/auth/actions"
import { api } from "~/trpc/react"

type MixTile = {
  slug: string
  name: string
  image: string
  house: boolean
  description: string
}

type StoreInfo = {
  id: string
  slug: string
  name: string
  handle: string
  bio: string
  followers: string
  following: number
  ownerId: string | null
  image?: string | null
  followingStore?: boolean
  /** Owner loyalty points (store screens). Explorer own profile may override. */
  points?: number
}

type ProfileUser = {
  id: string
  name?: string | null
  email?: string | null
  image?: string | null
  username?: string | null
  isStore?: boolean
}

type ProfileTab = "mixes" | "likes" | "history"

type OrderItem = {
  slug: string
  name: string
  price: string
  quantity: number
}

type HistoryRow = {
  id: string
  peyTransactionId: string | null
  status: string
  kitchenStatus: string | null
  estimatedReadyAt: Date | string | null
  amount: number
  description: string
  numRef: string | null
  items: unknown
  paidAt: Date | string | null
  title: string
  subtitle: string
  avatarName: string
}

function asOrderItems(value: unknown): OrderItem[] {
  if (!Array.isArray(value)) {
    return []
  }
  return value.flatMap((entry) => {
    if (!entry || typeof entry !== "object") {
      return []
    }
    const item = entry as Partial<OrderItem>
    if (
      typeof item.slug !== "string" ||
      typeof item.name !== "string" ||
      typeof item.price !== "string" ||
      typeof item.quantity !== "number"
    ) {
      return []
    }
    return [
      {
        slug: item.slug,
        name: item.name,
        price: item.price,
        quantity: item.quantity,
      },
    ]
  })
}

function formatPaidAt(value: Date | string | null) {
  if (!value) {
    return null
  }
  return new Intl.DateTimeFormat("es-MX", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date(value))
}

function EmptyLine({ children }: { children: string }) {
  return (
    <Empty className="mt-3 border-border bg-surface-5!">
      <EmptyTitle>{children}</EmptyTitle>
    </Empty>
  )
}

function MixGrid({ mixes, empty }: { mixes: MixTile[]; empty: string }) {
  if (mixes.length === 0) {
    return <EmptyLine>{empty}</EmptyLine>
  }

  return (
    <ul className="mt-3 grid grid-cols-3 gap-1 overflow-hidden rounded-2xl border-2 border-border bg-surface-5 shadow-shadow">
      {mixes.map((mix) => {
        const tile = mix.image ? (
          <figure className="relative aspect-square overflow-hidden">
            <Image
              src={mix.image}
              alt={mix.name}
              fill
              sizes="(max-width: 768px) 33vw, 200px"
              className="object-cover grayscale-[0.4] sepia-[0.35] saturate-50 contrast-95"
            />
            <span
              aria-hidden
              className="pointer-events-none absolute inset-0 bg-[#f0e2d3]/55 mix-blend-multiply"
            />
            <span
              aria-hidden
              className="pointer-events-none absolute inset-0 bg-[#ecd3f5]/25 mix-blend-soft-light"
            />
            <figcaption className="sr-only">
              {mix.name}
              {mix.house ? ", house" : ""}
            </figcaption>
          </figure>
        ) : (
          <figure className="grid aspect-square place-items-center bg-surface-5 p-2">
            <figcaption className="text-center text-xs font-heading">
              {mix.name}
            </figcaption>
          </figure>
        )

        return (
          <li key={mix.slug}>
            {mix.description ? (
              <Link href={`/mixes/${mix.slug}`} className="block">
                {tile}
              </Link>
            ) : (
              tile
            )}
          </li>
        )
      })}
    </ul>
  )
}

function HistoryList({ rows }: { rows: HistoryRow[] }) {
  return (
    <ul className="space-y-3">
      {rows.map((order) => {
        const items = asOrderItems(order.items)
        const href = `/operation-success/${order.id}`
        const paidLabel = formatPaidAt(order.paidAt)
        const kitchenLabel = order.kitchenStatus
          ? kitchenStatusLabel(order.kitchenStatus)
          : null
        const previewItems = items.slice(0, 3)
        const extraCount = Math.max(0, items.length - previewItems.length)
        const when =
          paidLabel ??
          (order.numRef ? `Ref ${order.numRef}` : null)

        return (
          <li key={order.id}>
            <Link
              href={href}
              className="block overflow-hidden rounded-2xl border-2 border-border bg-secondary-background shadow-shadow transition-transform hover:translate-x-boxShadowX hover:translate-y-boxShadowY hover:shadow-none"
            >
              <div className="flex items-center gap-3 border-b-2 border-border bg-surface-4! px-3 py-3">
                <ProfileAvatar
                  name={order.avatarName}
                  alt={order.title}
                  size={40}
                  className="size-10!"
                />
                <div className="min-w-0 flex-1">
                  <p className="truncate font-heading">{order.title}</p>
                  {order.subtitle ? (
                    <p className="mt-0.5 truncate text-xs text-foreground/70">
                      {order.subtitle}
                    </p>
                  ) : null}
                  {when ? (
                    <p className="mt-0.5 truncate text-xs text-foreground/70">
                      {when}
                    </p>
                  ) : null}
                </div>
                <div className="flex shrink-0 items-center gap-2">
                  <span className="rounded-xl border-2 border-border bg-surface-2! px-2.5 py-1 text-sm font-heading shadow-shadow">
                    {formatMoney(order.amount)}
                  </span>
                  <span className="inline-flex size-8 items-center justify-center rounded-base border-2 border-border bg-surface-2! shadow-shadow">
                    <ChevronRight className="size-4" aria-hidden />
                  </span>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-1.5 border-b-2 border-border bg-surface-1! px-3 py-2">
                {kitchenLabel ? (
                  <Badge
                    variant="neutral"
                    className="bg-surface-3! text-foreground shadow-shadow"
                  >
                    {kitchenLabel}
                  </Badge>
                ) : null}
                <Badge
                  variant="neutral"
                  className="bg-surface-5! text-foreground uppercase shadow-shadow"
                >
                  {order.status}
                </Badge>
              </div>

              <div className="bg-surface-5! px-3 py-3">
                {previewItems.length > 0 ? (
                  <ul className="flex flex-wrap gap-1.5">
                    {previewItems.map((item, itemIndex) => (
                      <li
                        key={`${item.slug}-${itemIndex}`}
                        className={cn(
                          "inline-flex max-w-full items-center gap-1 rounded-lg border-2 border-border px-2 py-1 text-xs font-heading shadow-shadow",
                          formSectionClass(itemIndex),
                        )}
                      >
                        <span className="truncate">{item.name}</span>
                        <span className="shrink-0 text-foreground/70">
                          ×{item.quantity}
                        </span>
                      </li>
                    ))}
                    {extraCount > 0 ? (
                      <li className="inline-flex rounded-lg border-2 border-border bg-surface-4! px-2 py-1 text-xs font-heading shadow-shadow">
                        +{extraCount}
                      </li>
                    ) : null}
                  </ul>
                ) : (
                  <p className="rounded-xl border-2 border-border bg-surface-4! px-3 py-2 text-sm">
                    {order.description || "Order"}
                  </p>
                )}
              </div>
            </Link>
          </li>
        )
      })}
    </ul>
  )
}

const tabTriggerClass =
  "h-11 flex-1 rounded-xl border-2 border-border bg-surface-5 text-foreground shadow-shadow transition-all data-active:translate-x-boxShadowX data-active:translate-y-boxShadowY data-active:border-border data-active:bg-surface-2! data-active:text-foreground data-active:shadow-none"

export function StoreProfile({
  store,
  mixes,
  user,
  own = false,
  points,
}: {
  store: StoreInfo
  mixes: MixTile[]
  user: ProfileUser | null
  own?: boolean
  /** Explorer `/profile` points; otherwise use `store.points` (owner). */
  points?: number
}) {
  const mounted = useHasMounted()
  const [tab, setTab] = useState<ProfileTab>("mixes")
  const [followers, setFollowers] = useState(store.followers)
  const [followingStore, setFollowingStore] = useState(
    store.followingStore === true,
  )
  const canManage = Boolean(user?.id && store.ownerId === user.id)
  const sales = user?.isStore === true
  const likesQuery = api.mix.liked.useQuery(undefined, {
    enabled: mounted && own && tab === "likes",
  })
  const ordersQuery = api.checkout.myOrders.useQuery(undefined, {
    enabled: mounted && own && tab === "history" && !sales,
  })
  const salesQuery = api.checkout.mySales.useQuery(undefined, {
    enabled: mounted && own && tab === "history" && sales,
  })
  const historyQuery = sales ? salesQuery : ordersQuery

  const username = user?.username?.replace(/^@/, "").trim()
  const explorerOwn = Boolean(own && user?.isStore !== true)
  // Explorer /profile shows the person. Store screens show only the store
  // owner photo — never the visitor's image as a fallback.
  const photo = explorerOwn ? (user?.image ?? null) : (store.image ?? null)
  const title =
    explorerOwn && username ? `@${username}` : store.handle
  const avatarName =
    explorerOwn && username ? username : store.handle
  const pointsValue = points ?? store.points ?? 0
  const stats = [
    { label: "Mixes", value: String(mixes.length) },
    { label: "Followers", value: followers },
    { label: "Following", value: String(store.following) },
    { label: "Points", value: String(pointsValue) },
  ]

  async function shareProfile() {
    const url = `${window.location.origin}/stores/${store.slug}`
    if (navigator.share) {
      try {
        await navigator.share({ title: store.name, url })
      } catch {
        // The share sheet was cancelled.
      }
      return
    }
    try {
      await navigator.clipboard.writeText(url)
    } catch {
      notify("error", "Could not share profile")
    }
  }

  const historyRows: HistoryRow[] = sales
    ? (salesQuery.data ?? []).map((order) => ({
        id: order.id,
        peyTransactionId: order.peyTransactionId,
        status: order.status,
        kitchenStatus: order.kitchenStatus,
        estimatedReadyAt: order.estimatedReadyAt,
        amount: order.amount,
        description: order.description,
        numRef: order.numRef,
        items: order.items,
        paidAt: order.paidAt,
        title: order.buyerName,
        subtitle: "",
        avatarName: order.buyerName,
      }))
    : (ordersQuery.data ?? []).map((order) => ({
        id: order.id,
        peyTransactionId: order.peyTransactionId,
        status: order.status,
        kitchenStatus: order.kitchenStatus,
        estimatedReadyAt: order.estimatedReadyAt,
        amount: order.amount,
        description: order.description,
        numRef: order.numRef,
        items: order.items,
        paidAt: order.paidAt,
        title: order.storeName,
        subtitle: order.storeHandle,
        avatarName: order.storeHandle.replace(/^@/, "").trim() || order.storeName,
      }))

  return (
    <div className="bg-secondary-background min-h-dvh text-foreground">
      <div className="relative mx-auto flex h-dvh w-full max-w-[430px] flex-col bg-surface-3">
        <div className="flex-1 overflow-y-auto px-4 pb-28">
          <header className="border-border bg-surface-4 -mx-4 grid grid-cols-[1fr_auto_1fr] items-center border-b-2 px-4 py-4">
            <div>
              {canManage ? (
                <Link
                  href="/mixes/new"
                  aria-label="New mix"
                  className={buttonVariants({
                    size: "icon",
                    variant: "neutral",
                    className: "bg-surface-2!",
                  })}
                >
                  <Plus />
                </Link>
              ) : null}
            </div>
            <h1 className="text-base font-heading">{title}</h1>
            <div className="flex justify-end">
              {user ? (
                <>
                  <form id="profile-sign-out" action={signOutAction} />
                  <DropdownMenu>
                    <DropdownMenuTrigger
                      aria-label="Menu"
                      className={buttonVariants({
                        size: "icon",
                        variant: "neutral",
                        className: "bg-surface-5!",
                      })}
                    >
                      <UserRound />
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end" className="bg-surface-5!">
                      <DropdownMenuItem
                        className="data-highlighted:bg-surface-1! hover:bg-surface-1!"
                        onClick={() => {
                          const form = document.getElementById(
                            "profile-sign-out",
                          )
                          if (form instanceof HTMLFormElement) {
                            form.requestSubmit()
                          }
                        }}
                      >
                        Sign out
                      </DropdownMenuItem>
                    </DropdownMenuContent>
                  </DropdownMenu>
                </>
              ) : (
                <Link
                  href="/login"
                  aria-label="Sign in"
                  className={buttonVariants({
                    size: "icon",
                    variant: "neutral",
                    className: "bg-surface-5!",
                  })}
                >
                  <UserRound />
                </Link>
              )}
            </div>
          </header>

          <section className="mt-4 flex items-center gap-4">
            <ProfileAvatar
              name={avatarName}
              image={photo}
              alt={store.name}
            />
            <dl className="grid flex-1 grid-cols-4 rounded-xl border-2 border-border bg-surface-5 py-2 text-center">
              {stats.map((stat) => (
                <div key={stat.label}>
                  <dd className="text-sm font-heading">{stat.value}</dd>
                  <dt className="text-xs">{stat.label}</dt>
                </div>
              ))}
            </dl>
          </section>

          <div className="mt-4">
            <p className="font-heading">{store.name}</p>
            <p className="text-sm">{store.bio}</p>
          </div>

          <div className="mt-4 flex gap-2">
            {canManage ? (
              <Link
                href="/edit-profile"
                className={buttonVariants({
                  variant: "noShadow",
                  className: "h-11 flex-1 rounded-xl bg-surface-5! text-foreground",
                })}
              >
                Edit profile
              </Link>
            ) : (
              <StoreFollowButton
                storeSlug={store.slug}
                following={followingStore}
                signedIn={Boolean(user)}
                callbackUrl={`/stores/${store.slug}`}
                size="default"
                className="h-11 flex-1 rounded-xl text-foreground"
                onChange={(next) => {
                  setFollowingStore(next.following)
                  setFollowers(String(next.storeFollowers))
                }}
              />
            )}
            <Button
              type="button"
              variant="noShadow"
              className="h-11 flex-1 rounded-xl bg-surface-1! text-foreground"
              onClick={() => void shareProfile()}
            >
              Share profile
            </Button>
          </div>

          {own ? (
            <Tabs
              value={tab}
              onValueChange={(value: string) => {
                if (value === "mixes" || value === "likes" || value === "history") {
                  setTab(value)
                }
              }}
              className="mt-4"
            >
              <TabsList className="grid h-auto w-full grid-cols-3 gap-2 border-0 bg-transparent p-0">
                <TabsTrigger value="mixes" className={tabTriggerClass}>
                  Mixes
                </TabsTrigger>
                <TabsTrigger value="likes" className={tabTriggerClass}>
                  Likes
                </TabsTrigger>
                <TabsTrigger value="history" className={tabTriggerClass}>
                  Historial
                </TabsTrigger>
              </TabsList>

              <TabsContent value="mixes">
                <MixGrid mixes={mixes} empty="No mixes yet" />
              </TabsContent>

              <TabsContent value="likes">
                {likesQuery.isError ? (
                  <div className="mt-3 rounded-2xl border-2 border-border bg-surface-5 p-6 text-center shadow-shadow">
                    <p className="font-heading">Could not load likes</p>
                    <p className="mt-2 text-sm">{likesQuery.error.message}</p>
                  </div>
                ) : null}
                {likesQuery.data ? (
                  <MixGrid mixes={likesQuery.data} empty="No likes yet" />
                ) : null}
              </TabsContent>

              <TabsContent value="history">
                <h2 className="mt-3 font-heading">
                  {sales ? "Ventas realizadas" : "Compras realizadas"}
                </h2>
                {historyQuery.isLoading ? (
                  <p className="mt-3 text-center font-heading">
                    {sales ? "Loading sales…" : "Loading orders…"}
                  </p>
                ) : null}
                {historyQuery.isError ? (
                  <div className="mt-3 rounded-2xl border-2 border-border bg-surface-5 p-6 text-center shadow-shadow">
                    <p className="font-heading">
                      {sales ? "Could not load sales" : "Could not load orders"}
                    </p>
                    <p className="mt-2 text-sm">{historyQuery.error.message}</p>
                  </div>
                ) : null}
                {historyQuery.data?.length === 0 ? (
                  <EmptyLine>{sales ? "No sales yet" : "No orders yet"}</EmptyLine>
                ) : null}
                {historyQuery.data && historyQuery.data.length > 0 ? (
                  <div className="mt-3">
                    <HistoryList rows={historyRows} />
                  </div>
                ) : null}
              </TabsContent>
            </Tabs>
          ) : (
            <MixGrid mixes={mixes} empty="No mixes yet" />
          )}
        </div>

        <div className="relative z-30 mx-4 mb-4">
          <AppBottomNav />
        </div>
      </div>
    </div>
  )
}
