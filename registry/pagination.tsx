"use client"

import * as React from "react"
import { cn } from "@/lib/utils"
import { useShape, useSpring, type ShapeName } from "@/lib/feel"

// A little narrower on phones, so a full row fits.
const sizes = { sm: "h-8 min-w-7 px-1 text-xs sm:min-w-8 sm:px-2", md: "h-10 min-w-8 px-1 text-sm sm:min-w-10 sm:px-3" }
const range = (from: number, to: number) => Array.from({ length: Math.max(0, to - from + 1) }, (_, i) => from + i)

/** Page numbers with gaps. The list keeps the same length, so the arrows don't move. */
function pagesFor(count: number, page: number, siblings: number): (number | "start" | "end")[] {
  if (count <= siblings * 2 + 5) return range(1, count)
  const left = Math.max(page - siblings, 1)
  const right = Math.min(page + siblings, count)
  const gapLeft = left > 2
  const gapRight = right < count - 1
  if (!gapLeft) return [...range(1, 3 + siblings * 2), "end", count]
  if (!gapRight) return [1, "start", ...range(count - 2 - siblings * 2, count)]
  return [1, "start", ...range(left, right), "end", count]
}

export type PaginationProps = Omit<React.ComponentProps<"nav">, "onChange"> & {
  /** The current page, starting at 1. */
  page?: number
  defaultPage?: number
  /** How many pages there are. */
  count: number
  onPageChange?: (page: number) => void
  /** Pages shown on each side of the current one. */
  siblings?: number
  /** Makes each number a real link, so pages can open in a new tab. */
  href?: (page: number) => string
  size?: keyof typeof sizes
  shape?: ShapeName
  labels?: { previous: string; next: string; page: (page: number) => string }
}

export function Pagination({
  page,
  defaultPage = 1,
  count,
  onPageChange,
  siblings = 1,
  href,
  size = "md",
  shape,
  labels = { previous: "Previous page", next: "Next page", page: (n) => `Page ${n}` },
  className,
  ...props
}: PaginationProps) {
  const round = useShape(shape)
  const [inner, setInner] = React.useState(defaultPage)
  const current = Math.max(1, Math.min(Math.max(1, count), page ?? inner))
  const list = React.useRef<HTMLUListElement>(null)
  const bar = React.useRef<HTMLSpanElement>(null)
  const placed = React.useRef(false)

  // The two edges are separate springs, so the highlight stretches toward the new page.
  const left = useSpring(0, (v) => bar.current?.style.setProperty("--left", `${Math.max(0, v)}px`), 0.05)
  const right = useSpring(0, (v) => bar.current?.style.setProperty("--right", `${Math.min(list.current?.offsetWidth ?? v, v)}px`), 0.05)
  React.useLayoutEffect(() => {
    const measure = () => {
      const item = list.current?.querySelector<HTMLElement>('[aria-current="page"]')
      return item ? ([item.offsetLeft, item.offsetLeft + item.offsetWidth] as const) : null
    }
    const edges = measure()
    if (!edges) return
    if (placed.current) {
      const forward = edges[0] > left.target
      left.to(edges[0], forward ? 1.4 : 2.6)
      right.to(edges[1], forward ? 2.6 : 1.4)
    } else {
      left.jump(edges[0])
      right.jump(edges[1])
      placed.current = true
    }
    // Fonts loading or the row wrapping can move the buttons.
    const watch = new ResizeObserver(() => {
      const now = measure()
      if (!now || (now[0] === left.target && now[1] === right.target)) return
      left.jump(now[0])
      right.jump(now[1])
    })
    if (list.current) watch.observe(list.current)
    return () => watch.disconnect()
  }, [current, count, siblings, size, left, right])

  const pages = pagesFor(count, current, siblings)
  const go = (next: number) => {
    if (next === current || next < 1 || next > count) return
    if (page === undefined) setInner(next)
    onPageChange?.(next)
  }
  const item = cn(
    "relative inline-grid cursor-pointer place-items-center font-medium text-muted-foreground tabular-nums outline-none transition-colors select-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring aria-[current=page]:text-[color-mix(in_oklab,var(--primary)_75%,var(--foreground))] aria-disabled:pointer-events-none aria-disabled:opacity-40",
    sizes[size],
    round.small
  )
  const arrow = (to: number, label: string, path: string) => {
    const off = to < 1 || to > count
    const icon = (
      <svg viewBox="0 0 16 16" className="size-4" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d={path} />
      </svg>
    )
    return (
      <li>
        {href && !off ? (
          <a href={href(to)} aria-label={label} onClick={() => go(to)} className={item}>{icon}</a>
        ) : (
          <button type="button" aria-label={label} aria-disabled={off || undefined} onClick={() => go(to)} className={item}>{icon}</button>
        )}
      </li>
    )
  }

  return (
    <nav aria-label="Pagination" {...props} className={cn("max-w-full", className)}>
      <ul ref={list} className="relative flex items-center gap-0.5 sm:gap-1">
        <span
          ref={bar}
          aria-hidden="true"
          className={cn("pointer-events-none absolute top-0 left-0 h-full w-[max(8px,calc(var(--right)-var(--left)))] translate-x-(--left) bg-primary/12", round.small)}
        />
        {arrow(current - 1, labels.previous, "M10 3.5L5.5 8l4.5 4.5")}
        {pages.map((n) =>
          typeof n === "string" ? (
            <li key={n} aria-hidden="true" className={cn("grid place-items-center text-muted-foreground", sizes[size])}>…</li>
          ) : (
            // On phones, a row with gaps keeps only the pages next to the current one.
            <li key={n} className={cn(pages.length < count && n !== 1 && n !== count && Math.abs(n - current) > 1 && "max-sm:hidden")}>
              {href ? (
                <a href={href(n)} aria-label={labels.page(n)} aria-current={n === current ? "page" : undefined} onClick={() => go(n)} className={item}>{n}</a>
              ) : (
                <button type="button" aria-label={labels.page(n)} aria-current={n === current ? "page" : undefined} onClick={() => go(n)} className={item}>{n}</button>
              )}
            </li>
          )
        )}
        {arrow(current + 1, labels.next, "M6 3.5L10.5 8 6 12.5")}
      </ul>
    </nav>
  )
}
