"use client"

import * as React from "react"
import { cn } from "@/lib/utils"
import { useShape, useSpring, type ShapeName } from "@/lib/feel"
import { useField } from "@/lib/field"
import { StatusIcon } from "@/components/ui/status-icon"

const sizes = {
  sm: { track: "h-5 w-[34px]", thumb: 14, travel: 14, grow: 3 },
  md: { track: "h-[26px] w-11", thumb: 20, travel: 18, grow: 5 },
}

export type SwitchProps = Omit<React.ComponentProps<"button">, "onChange"> & {
  checked?: boolean
  defaultChecked?: boolean
  onCheckedChange?: (checked: boolean) => void
  size?: keyof typeof sizes
  /** Corners for this switch only. Set them for all components on FeelProvider. */
  shape?: ShapeName
  /** Shows a spinner in the thumb and ignores clicks until the change is saved. */
  loading?: boolean
  /** Small pictures inside the thumb, for example a sun and a moon. */
  icons?: { on?: React.ReactNode; off?: React.ReactNode }
}

export function Switch({
  checked,
  defaultChecked = false,
  onCheckedChange,
  size = "md",
  shape,
  loading = false,
  icons,
  name,
  value = "on",
  onClick,
  onPointerDown,
  onPointerUp,
  onPointerLeave,
  className,
  ...props
}: SwitchProps) {
  const field = useField()
  const [inner, setInner] = React.useState(defaultChecked)
  const on = checked ?? inner
  const thumb = React.useRef<HTMLSpanElement>(null)
  const { track, thumb: width, travel, grow } = sizes[size]
  const round = useShape(shape)
  const [start] = React.useState(on ? 1 : 0)

  // 0 = off, 1 = on. The faster the thumb travels, the longer it stretches.
  const slide = useSpring(start, (v, velocity, feel) => {
    const stretch = Math.min(0.5, Math.abs(velocity) / 24) * feel.squash
    const wall = 2.5 / travel
    thumb.current?.style.setProperty("--p", `${Math.max(-wall, Math.min(1 + wall, v))}`)
    thumb.current?.style.setProperty("--sx", `${1 + stretch}`)
    thumb.current?.style.setProperty("--sy", `${1 - stretch * 0.3}`)
  })
  React.useEffect(() => slide.to(on ? 1 : 0), [on, slide])

  // While held, the thumb leans toward the other side.
  const lean = useSpring(0, (v) => thumb.current?.style.setProperty("--g", `${Math.max(0, v)}`))

  React.useEffect(() => {
    const form = thumb.current?.closest("form")
    const reset = () => setInner(defaultChecked)
    form?.addEventListener("reset", reset)
    return () => form?.removeEventListener("reset", reset)
  }, [defaultChecked])

  return (
    <>
    {name && <input type="checkbox" hidden readOnly name={name} value={value} checked={on} disabled={props.disabled} />}
    <button
      type="button"
      id={field.id}
      aria-describedby={field.describedBy}
      {...props}
      aria-invalid={props["aria-invalid"] ?? field.invalid}
      role="switch"
      aria-checked={on}
      aria-busy={loading || undefined}
      aria-disabled={loading || props["aria-disabled"]}
      onClick={(e) => {
        if (loading) return
        onClick?.(e)
        if (e.defaultPrevented) return
        if (checked === undefined) setInner(!on)
        onCheckedChange?.(!on)
      }}
      onPointerDown={(e) => { onPointerDown?.(e); if (!loading) lean.to(1, 2) }}
      onPointerUp={(e) => { onPointerUp?.(e); lean.to(0) }}
      onPointerLeave={(e) => { onPointerLeave?.(e); lean.to(0) }}
      className={cn(
        "shrink-0 p-[3px] transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background disabled:pointer-events-none disabled:opacity-50 aria-invalid:inset-ring aria-invalid:inset-ring-destructive aria-invalid:ring-2 aria-invalid:ring-destructive/25",
        loading ? "cursor-progress" : "cursor-pointer",
        track,
        size === "sm" ? round.small : round.medium,
        on ? "bg-primary hover:bg-primary/90" : "bg-input hover:bg-muted-foreground/60",
        className
      )}
    >
      <span
        ref={thumb}
        style={{
          ["--p" as string]: start,
          height: width,
          width: `calc(${width}px + var(--g, 0) * ${grow}px)`,
          transform: `translateX(calc(var(--p) * (${travel}px - var(--g, 0) * ${grow}px))) scale(var(--sx, 1), var(--sy, 1))`,
        }}
        className={cn("grid place-items-center bg-background text-[11px] text-primary shadow-sm", round.knob)}
      >
        {loading ? (
          <StatusIcon status="loading" />
        ) : (
          icons && (
            // Both stay in place and trade sizes as the thumb travels.
            <span aria-hidden="true" className="grid place-items-center [&>span]:col-start-1 [&>span]:row-start-1 [&_svg]:size-[1.1em]">
              <span style={{ scale: "clamp(0, var(--p), 1)", rotate: "calc((var(--p) - 1) * 90deg)" }}>{icons.on}</span>
              <span style={{ scale: "clamp(0, 1 - var(--p), 1)", rotate: "calc(var(--p) * 90deg)" }} className="text-muted-foreground">{icons.off}</span>
            </span>
          )
        )}
      </span>
    </button>
    </>
  )
}
