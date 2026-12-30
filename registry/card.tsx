"use client"

import * as React from "react"
import { cn } from "@/lib/utils"
import { useShape, useSpring, type ShapeName } from "@/lib/feel"

export type CardProps = React.ComponentProps<"div"> & {
  /** Lifts on hover and sinks when pressed. Use it when the whole card leads somewhere. */
  interactive?: boolean
  shape?: ShapeName
}

export function Card({
  interactive = false,
  shape,
  className,
  onPointerEnter,
  onPointerLeave,
  onPointerDown,
  onPointerUp,
  onFocus,
  onBlur,
  ...props
}: CardProps) {
  const round = useShape(shape)
  const el = React.useRef<HTMLDivElement>(null)
  const lift = useSpring(0, (v) => {
    if (!el.current) return
    el.current.style.translate = v ? `0 ${-3 * v}px` : ""
    el.current.style.setProperty("--lift", `${Math.max(0, Math.min(1, v))}`)
  })
  const press = useSpring(0, (v, _velocity, feel) => {
    if (el.current) el.current.style.scale = v ? `${1 - v * (0.012 + 0.014 * feel.squash)}` : ""
  })
  const motion = interactive && {
    onPointerEnter: (e: React.PointerEvent<HTMLDivElement>) => {
      onPointerEnter?.(e)
      if (e.pointerType === "mouse") lift.to(1)
    },
    onPointerLeave: (e: React.PointerEvent<HTMLDivElement>) => {
      onPointerLeave?.(e)
      lift.to(0)
      press.to(0)
    },
    onPointerDown: (e: React.PointerEvent<HTMLDivElement>) => {
      onPointerDown?.(e)
      press.to(1, 2.2)
    },
    onPointerUp: (e: React.PointerEvent<HTMLDivElement>) => {
      onPointerUp?.(e)
      press.to(0)
    },
    onFocus: (e: React.FocusEvent<HTMLDivElement>) => {
      onFocus?.(e)
      if (e.target.matches(":focus-visible")) lift.to(1)
    },
    onBlur: (e: React.FocusEvent<HTMLDivElement>) => {
      onBlur?.(e)
      lift.to(0)
    },
  }

  return (
    <div
      {...(motion || { onPointerEnter, onPointerLeave, onPointerDown, onPointerUp, onFocus, onBlur })}
      {...props}
      ref={el}
      className={cn(
        "relative flex flex-col border border-border bg-background text-foreground",
        round.panel,
        interactive &&
          "cursor-pointer transition-colors [--lift:0] after:pointer-events-none after:absolute after:inset-0 after:rounded-[inherit] after:opacity-(--lift) after:shadow-lg hover:border-foreground/25 has-[a:focus-visible]:ring-2 has-[a:focus-visible]:ring-ring has-[a:focus-visible]:ring-offset-2 has-[a:focus-visible]:ring-offset-background",
        className
      )}
    />
  )
}

export function CardHeader({ className, ...props }: React.ComponentProps<"div">) {
  return <div {...props} className={cn("flex flex-col gap-1.5 p-5", className)} />
}

/** `level` is its place in the page's outline. It doesn't change how it looks. */
export function CardTitle({ level = 3, className, ...props }: React.ComponentProps<"h3"> & { level?: 2 | 3 | 4 | 5 | 6 }) {
  const Heading = `h${level}` as const
  return <Heading {...props} className={cn("leading-snug font-semibold text-balance", className)} />
}

export function CardDescription({ className, ...props }: React.ComponentProps<"p">) {
  return <p {...props} className={cn("text-sm text-muted-foreground", className)} />
}

export function CardContent({ className, ...props }: React.ComponentProps<"div">) {
  return <div {...props} className={cn("px-5 pb-5", className)} />
}

export function CardFooter({ className, ...props }: React.ComponentProps<"div">) {
  return <div {...props} className={cn("mt-auto flex items-center gap-2 px-5 pb-5", className)} />
}

/** A link that covers its whole card, so the card has one clear target. */
export function CardLink({ className, ...props }: React.ComponentProps<"a">) {
  return <a {...props} className={cn("outline-none after:absolute after:inset-0 after:z-10 after:rounded-[inherit]", className)} />
}
