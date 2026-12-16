"use client";

import {
  createElement,
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type ReactNode,
} from "react";

/** Marks its element the first time it scrolls into view. The motion itself is in landing.module.css. */
export function Reveal({
  as,
  className,
  style,
  threshold = 0.6,
  children,
}: {
  as: "h2" | "p" | "li" | "div";
  className?: string;
  style?: CSSProperties;
  /** Share of the element that has to be on screen. */
  threshold?: number;
  children: ReactNode;
}) {
  const ref = useRef<HTMLElement>(null);
  const [seen, setSeen] = useState(false);

  useEffect(() => {
    const element = ref.current;
    if (!element) return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry?.isIntersecting) return;
        setSeen(true);
        observer.disconnect();
      },
      { threshold, rootMargin: "0px 0px -12% 0px" },
    );
    observer.observe(element);
    return () => observer.disconnect();
  }, [threshold]);

  return createElement(
    as,
    { ref, className, style, "data-seen": seen },
    children,
  );
}
