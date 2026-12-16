"use client";

import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import { Play } from "lucide-react";

import styles from "~/app/_components/landing.module.css";
import { buttonVariants } from "~/components/ui/button";
import { cn } from "~/lib/utils";

const VIDEO_ID = "Q4xr0RRvc-I";

/** A poster until someone presses play, so YouTube loads nothing before that. */
export function VideoDemo({ poster }: { poster: string }) {
  const [playing, setPlaying] = useState(false);
  const frameRef = useRef<HTMLDivElement>(null);
  const playerRef = useRef<HTMLIFrameElement>(null);

  useEffect(() => {
    const frame = frameRef.current;
    if (!playing || !frame) return;
    playerRef.current?.focus({ preventScroll: true });
    // Both sides of the page stay mounted. Hiding this one has to stop the sound.
    const observer = new ResizeObserver(() => {
      if (frame.offsetWidth === 0) setPlaying(false);
    });
    observer.observe(frame);
    return () => observer.disconnect();
  }, [playing]);

  return (
    <div
      ref={frameRef}
      className="border-border shadow-shadow bg-foreground relative aspect-[9/16] w-full max-w-88 overflow-hidden rounded-2xl border-2 has-focus-visible:ring-2 has-focus-visible:ring-black has-focus-visible:ring-offset-2"
    >
      {playing ? (
        <iframe
          ref={playerRef}
          src={`https://www.youtube-nocookie.com/embed/${VIDEO_ID}?autoplay=1&playsinline=1&rel=0`}
          title="Video de Hixy"
          allow="autoplay; encrypted-media; picture-in-picture; fullscreen"
          referrerPolicy="strict-origin-when-cross-origin"
          className="absolute inset-0 size-full"
        />
      ) : (
        <button
          type="button"
          onClick={() => setPlaying(true)}
          className={cn(
            "group absolute inset-0 cursor-pointer outline-hidden",
            styles.press,
          )}
        >
          <Image
            src={poster}
            alt=""
            fill
            sizes="(max-width: 420px) 90vw, 352px"
            className="object-cover"
          />
          <span
            className={cn(
              buttonVariants({ size: "lg" }),
              "bg-surface-2! group-hover:translate-x-boxShadowX group-hover:translate-y-boxShadowY absolute bottom-5 left-5 h-14 px-5 text-lg font-bold group-hover:shadow-none",
            )}
          >
            <Play aria-hidden className="size-5! fill-current" />
            Ver video
            <span className="font-medium tabular-nums">2:57</span>
          </span>
        </button>
      )}
    </div>
  );
}
