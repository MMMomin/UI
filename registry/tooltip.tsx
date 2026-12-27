"use client"

import * as React from "react"
import { cn } from "@/lib/utils"
import { useShape, type ShapeName } from "@/lib/feel"
import { usePopup, type Align, type Side } from "@/lib/popup"

type Handlers = Pick<
  React.DOMAttributes<HTMLElement>,
  "onPointerEnter" | "onPointerLeave" | "onPointerDown" | "onFocus" | "onBlur" | "onKeyDown"
> & { "aria-describedby"?: string }

// Moving from one tooltip straight to the next skips the wait. Infinity means one is open now.
const recent = { shownAt: -Infinity }

export function Tooltip({
  content,
  side = "top",
  align = "center",
  delay = 400,
  shape,
  className,
  children,
}: {
  /** A few words, or words with a shortcut. No links or buttons. */
  content: React.ReactNode
  side?: Side
  align?: Align
  /** Milliseconds of hovering before it shows. Keyboard focus shows it at once. */
  delay?: number
  shape?: ShapeName
  className?: string
  /** One element that can take focus. */
  children: React.ReactElement<Handlers>
}) {
  const id = React.useId()
  const round = useShape(shape)
  const popup = React.useRef<HTMLDivElement>(null)
  const [open, setOpen] = React.useState(false)
  const [wish, setWish] = React.useState({ open: false, wait: 0 })
  usePopup({ id, open, popupRef: popup, side, align, gap: 9 })

  const change = (next: boolean, wait: number) => setWish({ open: next, wait })
  React.useEffect(() => {
    const timer = setTimeout(() => {
      if (wish.open) recent.shownAt = Infinity
      else if (open) recent.shownAt = performance.now()
      setOpen(wish.open)
    }, wish.wait)
    return () => clearTimeout(timer)
  }, [wish, open])

  const theirs = children.props
  const trigger: Handlers & { "data-anchor": string } = {
    "data-anchor": id,
    "aria-describedby": [theirs["aria-describedby"], open && `${id}-tip`].filter(Boolean).join(" ") || undefined,
    onPointerEnter: (e) => {
      theirs.onPointerEnter?.(e)
      if (e.pointerType !== "touch") change(true, performance.now() - recent.shownAt < 300 ? 0 : delay)
    },
    // The short wait lets the pointer cross onto the tooltip itself.
    onPointerLeave: (e) => { theirs.onPointerLeave?.(e); change(false, 80) },
    onPointerDown: (e) => { theirs.onPointerDown?.(e); change(false, 0) },
    onFocus: (e) => { theirs.onFocus?.(e); if (e.currentTarget.matches(":focus-visible")) change(true, 0) },
    onBlur: (e) => { theirs.onBlur?.(e); change(false, 0) },
    onKeyDown: (e) => {
      theirs.onKeyDown?.(e)
      if (e.key !== "Escape" || !open) return
      e.stopPropagation()
      e.preventDefault()
      change(false, 0)
    },
  }

  return (
    <>
      {React.cloneElement(children, trigger)}
      <div
        ref={popup}
        id={`${id}-tip`}
        role="tooltip"
        popover="manual"
        onPointerEnter={() => change(true, 0)}
        onPointerLeave={() => change(false, 80)}
        className={cn(
          "group/tip inset-auto m-0 max-w-64 overflow-visible border-0 bg-foreground px-2.5 py-1.5 text-[13px] font-medium text-background shadow-md",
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
