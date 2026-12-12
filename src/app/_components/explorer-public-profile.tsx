"use client"

import Image from "next/image"
import Link from "next/link"
import { ArrowLeft } from "lucide-react"

import { AppBottomNav } from "~/app/_components/app-bottom-nav"
import { ProfileAvatar } from "~/app/_components/profile-avatar"
import { formSectionClass } from "~/app/_components/start-shared"
import {
  Empty,
  EmptyHeader,
  EmptyTitle,
} from "~/components/ui/empty"

export type ExplorerPublicProfileData = {
  username: string
  name: string
  image: string | null
  mixes: Array<{
    slug: string
    name: string
    image: string
  }>
}

export function ExplorerPublicProfile({
  profile,
}: {
  profile: ExplorerPublicProfileData
}) {
  const handle = profile.username.startsWith("@")
    ? profile.username
    : `@${profile.username}`

  return (
    <div className="bg-secondary-background min-h-dvh text-foreground">
      <div className="relative mx-auto flex h-dvh w-full max-w-[430px] flex-col bg-surface-3">
        <div className="flex-1 overflow-y-auto pb-28">
          <header className="border-border bg-surface-4 flex items-center gap-3 border-b-2 px-4 py-4">
            <Link
              href="/search"
              aria-label="Volver"
              className="grid size-10 place-items-center rounded-full border-2 border-border bg-surface-5 shadow-shadow"
            >
              <ArrowLeft className="size-4" />
            </Link>
            <p className="font-heading">{handle}</p>
          </header>

          <div className="flex flex-col items-center gap-3 px-4 py-6">
            <ProfileAvatar
              name={profile.username}
              image={profile.image}
              alt={profile.username}
              className="size-24"
              size={96}
            />
            <div className="text-center">
              <p className="font-heading text-lg">{handle}</p>
              {profile.name ? (
                <p className="text-sm text-foreground/70">{profile.name}</p>
              ) : null}
            </div>
          </div>

          <div className="px-4 pb-4">
            {profile.mixes.length === 0 ? (
              <Empty className="bg-surface-5!">
                <EmptyHeader>
                  <EmptyTitle>Aún no hay mixes</EmptyTitle>
                </EmptyHeader>
              </Empty>
            ) : (
              <ul className="grid grid-cols-3 gap-2">
                {profile.mixes.map((mix, index) => (
                  <li key={mix.slug}>
                    <Link
                      href={`/mixes/${mix.slug}`}
                      className={`relative block aspect-square overflow-hidden rounded-xl border-2 border-border shadow-shadow ${formSectionClass(index)}`}
                    >
                      {mix.image ? (
                        <Image
                          src={mix.image}
                          alt={mix.name}
                          fill
                          className="object-cover"
                          sizes="120px"
                        />
                      ) : (
                        <span className="grid h-full place-items-center p-2 text-center text-xs font-heading">
                          {mix.name}
                        </span>
                      )}
                    </Link>
                  </li>
                ))}
              </ul>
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
