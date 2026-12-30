"use client"

import * as React from "react"
import { cn } from "@/lib/utils"
import { useShape, type ShapeName } from "@/lib/feel"
import { usePopup, type Align, type Side } from "@/lib/popup"
import { slot } from "@/lib/slot"

export type HoverCardProps = Omit<React.HTMLAttributes<HTMLElement>, "content" | "children"> & {
  /** Anything, links included. Keep it extra: touch screens don't show it. */
  content: React.ReactNode
  side?: Side
  align?: Align
  /** Milliseconds of hovering before it shows. */
  delay?: number
  shape?: ShapeName
  /** One element that can take focus, usually a link. */
  children: React.ReactElement
}

/** A preview of what a link leads to. */
export function HoverCard({ content, side = "bottom", align = "center", delay = 500, shape, className, children, ...outer }: HoverCardProps) {
  const id = React.useId()
  const round = useShape(shape)
  const popup = React.useRef<HTMLDivElement>(null)
  const [open, setOpen] = React.useState(false)
  const [wish, setWish] = React.useState({ open: false, wait: 0 })
  usePopup({ id, open, popupRef: popup, side, align, gap: 8 })

  const change = (next: boolean, wait: number) => setWish({ open: next, wait })
  React.useEffect(() => {
    const timer = setTimeout(() => setOpen(wish.open), wish.wait)
    return () => clearTimeout(timer)
  }, [wish])

  const escape = (e: React.KeyboardEvent) => {
    if (e.key !== "Escape" || !open) return
    e.preventDefault()
    e.stopPropagation()
    change(false, 0)
  }
  const hover = {
    onPointerEnter: (e: React.PointerEvent) => {
      if (e.pointerType !== "touch") change(true, open ? 0 : delay)
    },
    // Long enough to cross the gap onto the card.
    onPointerLeave: () => change(false, 200),
    onBlur: () => change(false, 100),
    onKeyDown: escape,
  }
  const trigger = {
    "data-anchor": id,
    ...hover,
    onFocus: (e: React.FocusEvent<HTMLElement>) => {
      if (e.currentTarget.matches(":focus-visible")) change(true, 0)
    },
  }

  return (
    <>
      {slot(children, trigger, outer)}
      <div
        ref={popup}
        popover="manual"
        {...hover}
        onFocus={() => change(true, 0)}
        className={cn(
          "inset-auto m-0 h-auto [&:not(:popover-open)]:hidden w-72 max-w-[calc(100vw-1rem)] overflow-visible border border-border bg-background p-4 text-left text-sm text-foreground shadow-lg",
          round.card,
          className
        )}
      >
        {content}
      </div>
    </>
  )
}
