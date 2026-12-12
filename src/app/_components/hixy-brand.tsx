import Image from "next/image"

import { cn } from "~/lib/utils"

export function HixyBrand({
  className,
  imageClassName,
  textClassName,
}: {
  className?: string
  imageClassName?: string
  textClassName?: string
}) {
  return (
    <span className={cn("inline-flex items-center gap-2", className)}>
      <Image
        src="/hixy-logo.png"
        alt=""
        width={900}
        height={909}
        priority
        className={cn("h-12 w-auto", imageClassName)}
      />
      <span
        className={cn(
          "font-heading text-xl tracking-tight",
          textClassName,
        )}
      >
        Hixy
      </span>
    </span>
  )
}
