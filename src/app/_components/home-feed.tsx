import { AppBottomNav } from "~/app/_components/app-bottom-nav"
import { FeedPost } from "~/app/_components/feed-post"
import { HixyBrand } from "~/app/_components/hixy-brand"
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyTitle,
} from "~/components/ui/empty"
import type { MixExtra, MixVariant } from "~/lib/mix-pricing"

export type FeedMix = {
  slug: string
  name: string
  description: string
  available: boolean
  createdAt: Date
  image: string
  media: { type: "image" | "video"; url: string }[]
  price: string
  variants: MixVariant[]
  extras: MixExtra[]
  likeCount: number
  liked: boolean
  followingStore: boolean
  accepted: boolean
  store: {
    slug: string
    name: string
    handle: string
    image: string | null
    ownerId: string | null
  }
  author: {
    username: string | null
    image: string | null
  } | null
}

export function HomeFeed({
  mixes,
  signedIn,
  viewerId,
}: {
  mixes: FeedMix[]
  signedIn: boolean
  viewerId: string | null
}) {
  return (
    <div className="bg-background min-h-dvh text-foreground">
      <div className="relative mx-auto flex h-dvh w-full max-w-[430px] flex-col bg-surface-3">
        <div className="flex-1 overflow-y-auto pb-28">
          <header className="border-border bg-surface-4 sticky top-0 z-10 border-b-2 px-4 py-3">
            <h1 className="flex justify-center">
              <HixyBrand />
            </h1>
          </header>

          {mixes.length === 0 ? (
            <Empty className="mx-4 mt-6 bg-surface-5!">
              <EmptyHeader>
                <EmptyTitle>Aún no hay mixes</EmptyTitle>
                <EmptyDescription>
                  Cuando las tiendas suban productos, aparecen aquí.
                </EmptyDescription>
              </EmptyHeader>
            </Empty>
          ) : (
            <ul className="divide-y-2 divide-border">
              {mixes.map((mix) => (
                <FeedPost
                  key={mix.slug}
                  mix={mix}
                  signedIn={signedIn}
                  viewerId={viewerId}
                />
              ))}
            </ul>
          )}
        </div>

        <div className="relative z-30 mx-4 mb-4">
          <AppBottomNav />
        </div>
      </div>
    </div>
  )
}
