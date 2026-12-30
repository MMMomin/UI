"use client"

import * as React from "react"
import { cn } from "@/lib/utils"
import { useShape, type ShapeName } from "@/lib/feel"
import { usePopup, type Align, type Side } from "@/lib/popup"
import { slot } from "@/lib/slot"

// Moving from one tooltip straight to the next skips the wait.
const recent = { open: 0, closedAt: -Infinity }

export type TooltipProps = Omit<React.HTMLAttributes<HTMLElement>, "content" | "children"> & {
  /** A few words, or words with a shortcut. No links or buttons. */
  content: React.ReactNode
  side?: Side
  align?: Align
  /** Milliseconds of hovering before it shows. Keyboard focus shows it at once. */
  delay?: number
  /** Keeps it closed, for example while the words are already on screen. */
  disabled?: boolean
  shape?: ShapeName
  /** One element that can take focus. It can be a DropdownMenuTrigger or a DialogTrigger. */
  children: React.ReactElement
}

export function Tooltip({
  content,
  side = "top",
  align = "center",
  delay = 400,
  disabled = false,
  shape,
  className,
  children,
  ...outer
}: TooltipProps) {
  const id = React.useId()
  const round = useShape(shape)
  const popup = React.useRef<HTMLDivElement>(null)
  const [open, setOpen] = React.useState(false)
  const [wish, setWish] = React.useState({ open: false, wait: 0 })
  const shown = open && !disabled
  usePopup({ id, open: shown, popupRef: popup, side, align, gap: 9 })

  const change = (next: boolean, wait: number) => setWish({ open: next, wait })
  React.useEffect(() => {
    const timer = setTimeout(() => setOpen(wish.open), wish.wait)
    return () => clearTimeout(timer)
  }, [wish])

  // The cleanup also runs when an open tooltip leaves the page, so later ones wait as usual.
  React.useEffect(() => {
    if (!shown) return
    recent.open++
    return () => {
      recent.open--
      recent.closedAt = performance.now()
    }
  }, [shown])

  const trigger = {
    "data-anchor": id,
    "aria-describedby": shown ? `${id}-tip` : undefined,
    onPointerEnter: (e: React.PointerEvent) => {
      if (e.pointerType === "touch") return
      change(true, recent.open || performance.now() - recent.closedAt < 300 ? 0 : delay)
    },
    // The short wait lets the pointer cross onto the tooltip itself.
    onPointerLeave: () => change(false, 80),
    onPointerDown: () => change(false, 0),
    onFocus: (e: React.FocusEvent<HTMLElement>) => {
      if (e.currentTarget.matches(":focus-visible")) change(true, 0)
    },
    onBlur: () => change(false, 0),
    onKeyDown: (e: React.KeyboardEvent) => {
      if (e.key !== "Escape" || !shown) return
      e.stopPropagation()
      e.preventDefault()
      change(false, 0)
    },
  }

  return (
    <>
      {slot(children, trigger, outer)}
      <div
        ref={popup}
        id={`${id}-tip`}
        role="tooltip"
        popover="manual"
        onPointerEnter={() => change(true, 0)}
        onPointerLeave={() => change(false, 80)}
        className={cn(
          "group/tip inset-auto m-0 h-auto [&:not(:popover-open)]:hidden max-w-64 overflow-visible border-0 bg-foreground px-2.5 py-1.5 text-[13px] font-medium text-background shadow-md",
          round.small === "rounded-full" ? "rounded-[16px]" : round.small,
          className
        )}
      >
        <span
          aria-hidden="true"
          className="absolute size-2 -translate-1/2 rotate-45 bg-foreground group-data-[side=bottom]/tip:top-0 group-data-[side=bottom]/tip:left-(--anchor-x) group-data-[side=left]/tip:top-(--anchor-y) group-data-[side=left]/tip:left-full group-data-[side=right]/tip:top-(--anchor-y) group-data-[side=right]/tip:left-0 group-data-[side=top]/tip:top-full group-data-[side=top]/tip:left-(--anchor-x)"
        />
        <span className="relative">{content}</span>
      </div>
    </>
  )
}
