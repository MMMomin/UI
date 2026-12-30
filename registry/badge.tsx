"use client"

import * as React from "react"
import { cn } from "@/lib/utils"
import { useShape, useSpring, type ShapeName } from "@/lib/feel"

const variants = {
  neutral: "bg-muted text-foreground",
  primary: "bg-primary text-primary-foreground",
  outline: "border border-border text-foreground",
  success: "bg-emerald-600/12 text-emerald-800 dark:text-emerald-300",
  warning: "bg-amber-500/18 text-amber-800 dark:text-amber-300",
  danger: "bg-destructive/12 text-red-700 dark:text-red-400",
}
const sizes = { sm: "h-5 min-w-5 gap-1 px-1.5 text-[11px]", md: "h-6 min-w-6 gap-1.5 px-2 text-xs" }

export type BadgeProps = React.ComponentProps<"span"> & {
  variant?: keyof typeof variants
  size?: keyof typeof sizes
  /** A small dot before the words, for a status. */
  dot?: boolean
  /** The dot sends out a slow ring, for something that is happening now. */
  live?: boolean
  /** Before the words. */
  icon?: React.ReactNode
  /** Adds a small cross. */
  onRemove?: () => void
  /** Name of the cross, for screen readers. */
  removeLabel?: string
  shape?: ShapeName
}

export function Badge({ variant = "neutral", size = "md", dot = false, live = false, icon, onRemove, removeLabel = "Remove", shape, className, children, ...props }: BadgeProps) {
  const round = useShape(shape)
  const el = React.useRef<HTMLSpanElement>(null)
  const pop = useSpring(1, (v) => {
    if (el.current) el.current.style.scale = v === 1 ? "" : `${v}`
  })
  // When the words or the number change, it pops once.
  const text = typeof children === "string" || typeof children === "number" ? String(children) : null
  const last = React.useRef(text)
  React.useEffect(() => {
    if (text !== null && last.current !== null && last.current !== text) {
      pop.kick(3.2)
      pop.to(1)
    }
    last.current = text
  }, [text, pop])

  return (
    <span
      {...props}
      ref={el}
      className={cn(
        "inline-flex shrink-0 items-center justify-center font-semibold whitespace-nowrap tabular-nums",
        variants[variant],
        sizes[size],
        round.small,
        className
      )}
    >
      {(dot || live) && (
        <span aria-hidden="true" className="relative size-1.5 rounded-full bg-current">
          {live && <span className="absolute inset-0 animate-ping rounded-full bg-current motion-reduce:hidden" />}
        </span>
      )}
      {icon && <span aria-hidden="true" className="grid shrink-0 place-items-center [&>svg]:size-[1.15em]">{icon}</span>}
      {children}
      {onRemove && (
        <button
          type="button"
          aria-label={removeLabel}
          onClick={onRemove}
          className="relative -mr-1 grid size-4 cursor-pointer place-items-center rounded-sm opacity-70 outline-none before:absolute before:-inset-1 hover:bg-current/15 hover:opacity-100 focus-visible:opacity-100 focus-visible:ring-2 focus-visible:ring-ring"
        >
          <svg viewBox="0 0 16 16" className="size-3" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><path d="M4.5 4.5l7 7M11.5 4.5l-7 7" /></svg>
        </button>
      )}
    </span>
  )
}
