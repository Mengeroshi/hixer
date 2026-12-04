"use client"

import { Blobatar } from "@blobatar/react"
import "blobatar/motion.css"

import { Avatar, AvatarFallback, AvatarImage } from "~/components/ui/avatar"
import { profilePhotoName } from "~/lib/profile-photo"
import { cn } from "~/lib/utils"

export const profileBlobatarTraits: {
  shape: number[]
} = {
  shape: [0.11, 0.35, 0.54, 0.65, 0.745, 0.825, 0.888, 0.933, 0.965, 0.99],
}

export function ProfileBlobatar({
  name,
  size = 80,
}: {
  name: string
  size?: number
}) {
  return (
    <Blobatar
      name={profilePhotoName(name)}
      size={size}
      animate="always"
      background="circle"
      traits={profileBlobatarTraits}
    />
  )
}

export function ProfileAvatar({
  name,
  image,
  alt,
  className,
  size = 80,
}: {
  name: string
  image?: string | null
  alt: string
  className?: string
  size?: number
}) {
  const photo = image?.trim() ? image : null

  if (!photo) {
    return (
      <div
        className={cn(
          "grid size-20 shrink-0 place-items-center overflow-hidden rounded-full border-2 border-border",
          className,
        )}
      >
        <ProfileBlobatar name={name} size={size} />
      </div>
    )
  }

  return (
    <Avatar
      size="lg"
      className={cn(
        "size-20 shrink-0 border-2 border-border outline-border",
        className,
      )}
    >
      <AvatarImage src={photo} alt={alt} />
      <AvatarFallback className="bg-surface-1!">
        <ProfileBlobatar name={name} size={size} />
      </AvatarFallback>
    </Avatar>
  )
}
