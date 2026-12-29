"use client"

import * as React from "react"
import { cn } from "@/lib/utils"
import { useShape, useSpring, type ShapeName } from "@/lib/feel"

const variants = {
  neutral: { box: "border-border bg-muted/50", icon: "text-muted-foreground", path: "M8 7.25v3.5M8 5.1v.05" },
  info: { box: "border-primary/25 bg-primary/8", icon: "text-primary", path: "M8 7.25v3.5M8 5.1v.05" },
  success: { box: "border-emerald-600/30 bg-emerald-600/8", icon: "text-emerald-700 dark:text-emerald-400", path: "M5.25 8.25l1.9 1.9 3.6-3.9" },
  warning: { box: "border-amber-500/40 bg-amber-500/10", icon: "text-amber-700 dark:text-amber-400", path: "M8 5v3.5M8 10.85v.05" },
  danger: { box: "border-destructive/30 bg-destructive/8", icon: "text-red-700 dark:text-red-400", path: "M8 5v3.5M8 10.85v.05" },
}

export type AlertProps = Omit<React.ComponentProps<"div">, "title"> & {
  variant?: keyof typeof variants
  title?: React.ReactNode
  /** Replaces the icon. Pass null for none. */
  icon?: React.ReactNode
  /** Buttons or links, shown under the text. */
  action?: React.ReactNode
  open?: boolean
  defaultOpen?: boolean
  onOpenChange?: (open: boolean) => void
  /** Adds a close button. */
  dismissible?: boolean
  closeLabel?: string
  shape?: ShapeName
}

/** A message that stays on the page, next to what it is about. */
export function Alert({
  variant = "neutral",
  title,
  icon,
  action,
  open,
  defaultOpen = true,
  onOpenChange,
  dismissible = false,
  closeLabel = "Dismiss",
  shape,
  className,
  children,
  ...props
}: AlertProps) {
  const round = useShape(shape)
  const look = variants[variant]
  const [inner, setInner] = React.useState(defaultOpen)
  const shown = open ?? inner
  const row = React.useRef<HTMLDivElement>(null)
  const box = React.useRef<HTMLDivElement>(null)
  const [start] = React.useState(shown)

  const room = useSpring(start ? 1 : 0, (v, velocity) => {
    if (!row.current || !box.current) return
    const resting = velocity === 0
    row.current.style.height = resting && v === 1 ? "auto" : `${Math.max(0, v) * box.current.offsetHeight}px`
    row.current.style.opacity = `${Math.max(0, Math.min(1, v))}`
    // Hidden once closed, so nothing inside can be reached.
    row.current.style.visibility = resting && v === 0 ? "hidden" : "visible"
    box.current.style.scale = resting ? "" : `${0.97 + 0.03 * Math.min(1.5, v)}`
  })
  React.useLayoutEffect(() => {
    if (shown && row.current) row.current.style.visibility = "visible"
    room.to(shown ? 1 : 0, shown ? 1 : 1.6)
  }, [shown, room])

  const close = () => {
    if (open === undefined) setInner(false)
    onOpenChange?.(false)
  }

  return (
    <div ref={row} className={cn("w-full", className)} style={{ height: start ? "auto" : 0, visibility: start ? "visible" : "hidden", overflow: "clip" }}>
      <div
        {...props}
        ref={box}
        role={variant === "danger" || variant === "warning" ? "alert" : "status"}
        className={cn("flex origin-top items-start gap-3 border p-4 text-sm text-foreground", look.box, round.card)}
      >
        {icon !== null && (
          <span className={cn("mt-px grid size-5 shrink-0 place-items-center", look.icon)}>
            {icon ?? (
              <svg viewBox="0 0 16 16" className="size-5" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                {variant === "warning" ? <path d="M8 2.25l6.25 11H1.75z" /> : <circle cx="8" cy="8" r="6.25" />}
                <path d={look.path} />
              </svg>
            )}
          </span>
        )}
        <div className="min-w-0 flex-1">
          {title && <div className="leading-5 font-semibold">{title}</div>}
          {children && <div className={cn("text-muted-foreground", title && "mt-1")}>{children}</div>}
          {action && <div className="mt-3 flex flex-wrap gap-2">{action}</div>}
        </div>
        {dismissible && (
          <button
            type="button"
            aria-label={closeLabel}
            onClick={close}
            className={cn("-m-1.5 grid size-8 shrink-0 cursor-pointer place-items-center text-muted-foreground outline-none transition-colors hover:bg-foreground/8 hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring", round.small)}
          >
            <svg viewBox="0 0 16 16" className="size-4" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" aria-hidden="true">
              <path d="M4 4l8 8M12 4l-8 8" />
            </svg>
          </button>
        )}
      </div>
    </div>
  )
}
