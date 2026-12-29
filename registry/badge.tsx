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
  shape?: ShapeName
}

export function Badge({ variant = "neutral", size = "md", dot = false, shape, className, children, ...props }: BadgeProps) {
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
      {dot && <span aria-hidden="true" className="size-1.5 rounded-full bg-current" />}
      {children}
    </span>
  )
}
