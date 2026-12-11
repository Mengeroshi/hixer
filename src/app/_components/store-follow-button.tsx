"use client"

import Link from "next/link"
import { useState } from "react"

import { notify, useHasMounted } from "~/app/_components/start-shared"
import { Button, buttonVariants } from "~/components/ui/button"
import { cn } from "~/lib/utils"
import { api } from "~/trpc/react"

export type FollowChange = {
  following: boolean
  storeFollowers: number
  viewerFollowing: number
}

export function StoreFollowButton({
  storeSlug,
  following,
  signedIn,
  callbackUrl,
  className,
  size = "sm",
  onChange,
}: {
  storeSlug: string
  following: boolean
  signedIn: boolean
  callbackUrl: string
  className?: string
  size?: "sm" | "default"
  onChange?: (next: FollowChange) => void
}) {
  const mounted = useHasMounted()
  const [isFollowing, setIsFollowing] = useState(following)
  const follow = api.store.follow.useMutation()
  const unfollow = api.store.unfollow.useMutation()
  const pending = follow.isPending || unfollow.isPending

  if (!signedIn) {
    return (
      <Link
        href={`/login?callbackUrl=${encodeURIComponent(callbackUrl)}`}
        className={cn(
          buttonVariants({ size, variant: "noShadow" }),
          "bg-surface-2! text-foreground",
          className,
        )}
      >
        Seguir
      </Link>
    )
  }

  if (!mounted) {
    return (
      <Button
        size={size}
        variant="noShadow"
        className={cn(
          isFollowing
            ? "bg-surface-1! text-foreground"
            : "bg-surface-2! text-foreground",
          className,
        )}
        disabled
        aria-pressed={isFollowing}
      >
        {isFollowing ? "Siguiendo" : "Seguir"}
      </Button>
    )
  }

  async function onToggle() {
    try {
      const result = isFollowing
        ? await unfollow.mutateAsync({ storeSlug })
        : await follow.mutateAsync({ storeSlug })
      setIsFollowing(result.following)
      onChange?.(result)
    } catch (error) {
      notify(
        "error",
        error instanceof Error ? error.message : "No se pudo actualizar",
      )
    }
  }

  return (
    <Button
      type="button"
      size={size}
      variant="noShadow"
      className={cn(
        isFollowing
          ? "bg-surface-1! text-foreground"
          : "bg-surface-2! text-foreground",
        className,
      )}
      disabled={pending}
      aria-pressed={isFollowing}
      onClick={() => void onToggle()}
    >
      {isFollowing ? "Siguiendo" : "Seguir"}
    </Button>
  )
}
