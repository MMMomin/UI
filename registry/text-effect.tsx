"use client"

import * as React from "react"
import { cn } from "@/lib/utils"
import { prefersReducedMotion, springCurve, useFeel } from "@/lib/feel"

type Look = "pop" | "rise" | "drop" | "wave" | "shimmer"

export type TextEffectProps = Omit<React.ComponentProps<"span">, "children"> & {
  children: string
  /** Pop, rise and drop run once. Wave and shimmer go on. */
  effect?: Look
  /** Move letters or whole words. */
  by?: "letter" | "word"
  /** Milliseconds between one piece and the next. */
  gap?: number
  /** Change this to play it again. */
  playKey?: string | number
}

/** Splits by what people see as one letter, so emoji and Chinese stay whole. */
function split(text: string, by: "letter" | "word") {
  if (by === "word") return text.split(/(\s+)/).filter(Boolean)
  return "Segmenter" in Intl ? Array.from(new Intl.Segmenter(undefined, { granularity: "grapheme" }).segment(text), (part) => part.segment) : [...text]
}

const starts: Record<"pop" | "rise" | "drop", Keyframe> = {
  pop: { transform: "scale(.2)" },
  rise: { transform: "translateY(.7em) rotate(6deg)" },
  drop: { transform: "translateY(-.9em) scaleY(1.2)" },
}

/** Text that arrives on springs, the first time it is seen. */
export function TextEffect({ children, effect = "pop", by = "letter", gap = by === "letter" ? 28 : 70, playKey, className, ...props }: TextEffectProps) {
  const el = React.useRef<HTMLSpanElement>(null)
  const { response, bounce, squash } = useFeel()
  const pieces = React.useMemo(() => split(children, by), [children, by])

  React.useLayoutEffect(() => {
    const root = el.current
    if (!root || effect === "shimmer" || prefersReducedMotion()) return
    const parts = [...root.querySelectorAll<HTMLElement>("[data-piece]")]
    let running: Animation[] = []
    if (effect === "wave") {
      running = parts.map((part, i) =>
        part.animate([{ transform: "translateY(0)" }, { transform: "translateY(-.28em)", offset: 0.2, easing: "ease-in-out" }, { transform: "translateY(0)", offset: 0.42 }, { transform: "translateY(0)" }], { duration: 2200, delay: i * gap, iterations: Infinity, easing: "ease-in-out" })
      )
      return () => running.forEach((one) => one.cancel())
    }
    const { duration, easing } = springCurve({ response: response * 1.25, bounce, squash })
    // Waits, out of sight, until it scrolls into view.
    const first = { ...starts[effect], opacity: 0 }
    const hold = parts.map((part) => part.animate([first, first], { duration: 1, fill: "both" }))
    const watch = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return
      watch.disconnect()
      hold.forEach((one) => one.cancel())
      running = parts.flatMap((part, i) => [
        part.animate([starts[effect], { transform: "none" }], { duration, easing, delay: i * gap, fill: "backwards" }),
        part.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 140, delay: i * gap, fill: "backwards" }),
      ])
    }, { threshold: 0.2 })
    watch.observe(root)
    return () => {
      watch.disconnect()
      hold.forEach((one) => one.cancel())
      running.forEach((one) => one.cancel())
    }
  }, [effect, gap, playKey, pieces, response, bounce, squash])

  if (effect === "shimmer")
    return (
      <span
        {...props}
        className={cn("animate-[text-shimmer_2.4s_linear_infinite] bg-[linear-gradient(100deg,var(--muted-foreground)_40%,var(--foreground)_50%,var(--muted-foreground)_60%)] bg-size-[250%_100%] bg-clip-text text-transparent motion-reduce:animate-none motion-reduce:bg-none motion-reduce:text-foreground", className)}
      >
        <style href="text-shimmer" precedence="default">{"@keyframes text-shimmer{from{background-position:130% 0}to{background-position:-30% 0}}"}</style>
        {children}
      </span>
    )
  // Letters stay together in words, so a line never breaks inside one.
  const words: { key: number; space: boolean; pieces: { text: string; i: number }[] }[] = []
  pieces.forEach((text, i) => {
    const space = /^\s+$/.test(text)
    const last = words.at(-1)
    const wide = /[\u3040-\u30ff\u3400-\u9fff\uac00-\ud7af]/.test(text)
    if (last && !space && !last.space && !wide) last.pieces.push({ text, i })
    else words.push({ key: i, space, pieces: [{ text, i }] })
  })
  return (
    <span {...props} ref={el} className={className}>
      <span className="sr-only">{children}</span>
      <span aria-hidden="true">
        {words.map((word) =>
          word.space ? " " : (
            <span key={word.key} className="inline-block whitespace-nowrap">
              {word.pieces.map(({ text, i }) => <span key={i} data-piece="" className="inline-block origin-bottom">{text}</span>)}
            </span>
          )
        )}
      </span>
    </span>
  )
}
