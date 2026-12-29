"use client"

import * as React from "react"
import { cn } from "@/lib/utils"
import { useFeel, useShape, useSpring, type ShapeName } from "@/lib/feel"
import { StatusIcon } from "@/components/ui/status-icon"

const variants = {
  primary: "bg-primary text-primary-foreground group-hover/button:bg-primary/90",
  secondary: "bg-muted text-foreground group-hover/button:bg-muted/70",
  outline: "border border-input bg-background text-foreground group-hover/button:border-foreground/40",
  ghost: "text-foreground group-hover/button:bg-muted",
  link: "text-primary underline-offset-4 group-hover/button:underline",
  destructive: "bg-destructive text-white group-hover/button:bg-destructive/90",
}

const sizes = {
  sm: "h-8 px-3 text-xs",
  md: "h-10 px-5 text-sm",
  lg: "h-12 px-7 text-base",
  "icon-sm": "size-8 text-xs",
  icon: "size-10 text-sm",
}

const corners = { sm: "small", md: "medium", lg: "large", "icon-sm": "small", icon: "medium" } as const

const solid = { success: "bg-emerald-700 text-white", error: "bg-destructive text-white" }
const plain = { success: "text-emerald-700 dark:text-emerald-400", error: "text-red-700 dark:text-red-400" }
const spoken = { idle: "", loading: "Loading", success: "Done", error: "Failed" }

export type ButtonProps = React.ComponentProps<"button"> & {
  variant?: keyof typeof variants
  size?: keyof typeof sizes
  /** Corners for this button only. Set them for all components on FeelProvider. */
  shape?: ShapeName
  /** Shows a spinner, check or cross. Loading also ignores clicks. */
  status?: "idle" | "loading" | "success" | "error"
}

export function Button({
  variant = "primary",
  size = "md",
  shape,
  status = "idle",
  className,
  onClick,
  onPointerEnter,
  onPointerDown,
  onPointerUp,
  onPointerLeave,
  onPointerCancel,
  onKeyDown,
  onKeyUp,
  onBlur,
  children,
  ...props
}: ButtonProps) {
  const face = React.useRef<HTMLSpanElement>(null)
  const slot = React.useRef<HTMLSpanElement>(null)
  const label = React.useRef<HTMLSpanElement>(null)
  const text = React.useRef<HTMLSpanElement>(null)
  const { squash } = useFeel()
  const corner = useShape(shape)[corners[size]]
  const iconOnly = size === "icon" || size === "icon-sm"
  const busy = status === "loading"

  // Keep the last icon while its slot closes.
  const [icon, setIcon] = React.useState(status)
  if (status !== "idle" && icon !== status) setIcon(status)

  // 1 = fully pressed, 0 = at rest, a little below 0 = hovered and swelling.
  // Only the face moves, so the hit area stays put.
  const press = useSpring(0, (p, _velocity, feel) => {
    face.current?.style.setProperty("--sx", `${1 - p * (0.03 - 0.07 * feel.squash)}`)
    face.current?.style.setProperty("--sy", `${1 - p * (0.03 + 0.07 * feel.squash)}`)
  })
  const down = () => {
    if (busy) return
    press.kick(6 + 6 * squash) // so a quick tap still shows
    press.to(1, 2.2)
  }

  // Makes room for the icon next to the label, or swaps with it on icon buttons.
  const [start] = React.useState(status === "idle" ? 0 : 1)
  const room = useSpring(start, (v) => {
    const open = Math.max(0, v)
    if (slot.current) {
      slot.current.style.opacity = `${Math.min(1, open)}`
      if (!iconOnly) slot.current.style.width = `${open * 1.6}em`
    }
    if (label.current && iconOnly) label.current.style.scale = `${Math.max(0, 1 - open)}`
  })
  React.useEffect(() => room.to(status === "idle" ? 0 : 1), [status, room])

  // When the label changes, the width springs to fit it.
  const fit = useSpring(0, (v, velocity) => {
    if (label.current) label.current.style.width = velocity ? `${v}px` : ""
  }, 0.05)
  const before = React.useRef({ width: 0, words: "" })
  React.useLayoutEffect(() => {
    const next = text.current?.offsetWidth ?? 0
    const words = text.current?.textContent ?? ""
    const { width: last, words: old } = before.current
    before.current = { width: next, words }
    // Only new words animate. A font that loads late changes the width too.
    if (!last || last === next || words === old || iconOnly || !label.current) return
    if (fit.velocity === 0) {
      fit.jump(last)
      label.current.style.width = `${last}px`
    }
    fit.to(next)
    text.current?.animate([{ opacity: 0 }, { opacity: 1 }], 160)
  })

  const shake = useSpring(0, (v) => face.current?.style.setProperty("--tx", `${v}px`), 0.05)
  React.useEffect(() => {
    if (status !== "error") return
    shake.kick(300)
    shake.to(0)
  }, [status, shake])

  const tint = status === "success" || status === "error" ? status : null
  const filled = variant === "primary" || variant === "destructive"

  return (
    <button
      type="button"
      {...props}
      aria-busy={busy || undefined}
      aria-disabled={busy || props["aria-disabled"]}
      className={cn(
        "group/button inline-flex shrink-0 outline-none has-[>.w-full]:w-full disabled:pointer-events-none disabled:opacity-50",
        busy ? "cursor-progress" : "cursor-pointer"
      )}
      onClick={(e) => {
        if (busy) e.preventDefault()
        else onClick?.(e)
      }}
      onPointerEnter={(e) => {
        onPointerEnter?.(e)
        if (e.pointerType === "mouse" && !busy) press.to(-0.35)
      }}
      onPointerDown={(e) => { onPointerDown?.(e); down() }}
      onPointerUp={(e) => { onPointerUp?.(e); press.to(e.pointerType === "mouse" && !busy ? -0.35 : 0) }}
      onPointerLeave={(e) => { onPointerLeave?.(e); press.to(0) }}
      onPointerCancel={(e) => { onPointerCancel?.(e); press.to(0) }}
      onKeyDown={(e) => {
        onKeyDown?.(e)
        if (!e.repeat && (e.key === " " || e.key === "Enter")) down()
      }}
      onKeyUp={(e) => { onKeyUp?.(e); press.to(0) }}
      onBlur={(e) => { onBlur?.(e); press.to(0) }}
    >
      <span
        ref={face}
        style={{ transform: "translateX(var(--tx, 0)) scale(var(--sx, 1), var(--sy, 1))" }}
        className={cn(
          "relative inline-flex flex-1 items-center justify-center font-semibold whitespace-nowrap transition-colors group-focus-visible/button:ring-2 group-focus-visible/button:ring-ring group-focus-visible/button:ring-offset-2 group-focus-visible/button:ring-offset-background",
          sizes[size],
          corner,
          variants[variant],
          tint && (filled ? solid[tint] : plain[tint]),
          className
        )}
      >
        <span
          ref={slot}
          style={{ opacity: start, width: iconOnly ? undefined : `${start * 1.6}em` }}
          className={cn("flex items-center", iconOnly && "absolute inset-0 justify-center")}
        >
          {icon !== "idle" && <StatusIcon key={icon} status={icon} />}
        </span>
        <span ref={label} style={iconOnly ? { scale: 1 - start } : undefined} className="inline-flex justify-center">
          <span ref={text} className="inline-flex shrink-0 items-center gap-2">{children}</span>
        </span>
        <span className="sr-only" aria-live="polite">{spoken[status]}</span>
      </span>
    </button>
  )
}
