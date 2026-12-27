"use client"

import * as React from "react"
import { cn } from "@/lib/utils"
import { shapes, useShape, useSpring, type ShapeName } from "@/lib/feel"
import { useField } from "@/lib/field"

export type SliderProps = {
  /** One number for a single thumb, two for a range. */
  value?: number[]
  defaultValue?: number[]
  onValueChange?: (value: number[]) => void
  /** Runs once, when a drag or key press ends. */
  onValueCommit?: (value: number[]) => void
  min?: number
  max?: number
  step?: number
  marks?: { value: number; label?: string }[]
  /** Text for the bubble and for screen readers. */
  formatValue?: (value: number) => string
  size?: "sm" | "md"
  disabled?: boolean
  /** Sends each value with a form. */
  name?: string
  /** A name for each thumb, for example ["Lowest price", "Highest price"]. */
  labels?: string[]
  shape?: ShapeName
  className?: string
  "aria-invalid"?: boolean
}

const clamp = (value: number, low: number, high: number) => Math.max(low, Math.min(high, value))

export function Slider({
  value,
  defaultValue = [0],
  onValueChange,
  onValueCommit,
  min = 0,
  max = 100,
  step = 1,
  marks,
  formatValue = String,
  size = "md",
  disabled = false,
  name,
  labels,
  shape,
  className,
  "aria-invalid": ownInvalid,
}: SliderProps) {
  const field = useField()
  const round = useShape(shape)
  const invalid = ownInvalid ?? field.invalid
  const [inner, setInner] = React.useState(defaultValue)
  const values = value ?? inner
  const rail = React.useRef<HTMLDivElement>(null)
  const [dragging, setDragging] = React.useState(-1)
  const latest = React.useRef(values)
  React.useLayoutEffect(() => {
    latest.current = values
  })

  const percent = (v: number) => ((v - min) / (max - min || 1)) * 100
  const decimals = (String(step).split(".")[1] ?? "").length
  const snap = (v: number) => Number(clamp(min + Math.round((v - min) / step) * step, min, max).toFixed(decimals))

  const set = (index: number, raw: number) => {
    const now = latest.current
    const next = clamp(snap(raw), now[index - 1] ?? min, now[index + 1] ?? max)
    if (next === now[index]) return
    const all = now.map((v, i) => (i === index ? next : v))
    latest.current = all
    if (value === undefined) setInner(all)
    onValueChange?.(all)
  }

  const at = (x: number) => {
    const box = rail.current!.getBoundingClientRect()
    return min + clamp((x - box.left) / box.width, 0, 1) * (max - min)
  }

  const [start] = React.useState(() =>
    Object.fromEntries(values.map((v, i) => [`--t${i}`, `${percent(v)}%`]))
  )
  const from = values.length > 1 ? "var(--t0)" : "0%"
  const to = `var(--t${values.length - 1})`

  return (
    <div className={cn("w-full", disabled && "pointer-events-none opacity-50", className)}>
      {name && values.map((v, i) => <input key={i} type="hidden" name={name} value={v} disabled={disabled} />)}
      <div
        className="cursor-pointer touch-none px-2.5 py-2.5"
        onPointerDown={(e) => {
          if (disabled || e.button !== 0) return
          const target = at(e.clientX)
          const now = latest.current
          let index = 0
          now.forEach((v, i) => {
            const closer = Math.abs(v - target) - Math.abs(now[index] - target)
            if (closer < 0 || (closer === 0 && target > v)) index = i
          })
          e.preventDefault()
          e.currentTarget.setPointerCapture(e.pointerId)
          rail.current?.querySelectorAll<HTMLElement>('[role="slider"]')[index]?.focus({ preventScroll: true })
          setDragging(index)
          set(index, target)
        }}
        onPointerMove={(e) => {
          if (dragging >= 0) set(dragging, at(e.clientX))
        }}
        onPointerUp={() => {
          if (dragging >= 0) onValueCommit?.(latest.current)
          setDragging(-1)
        }}
        onPointerCancel={() => setDragging(-1)}
      >
        <div ref={rail} style={start as React.CSSProperties} className={cn("relative", size === "sm" ? "h-1.5" : "h-2")}>
          <div className={cn("absolute inset-y-0 -inset-x-1 overflow-hidden", invalid ? "bg-destructive/25" : "bg-input", round.knob)}>
            <div
              className={cn("absolute inset-y-0", invalid ? "bg-destructive" : "bg-primary")}
              style={{ left: from, right: `calc(100% - ${to})` }}
            />
          </div>
          {marks?.map((mark) => (
            <span
              key={mark.value}
              aria-hidden="true"
              style={{ left: `${percent(mark.value)}%` }}
              className="absolute top-1/2 size-1 -translate-1/2 rounded-full bg-background"
            />
          ))}
          {values.map((v, i) => (
            <Thumb
              key={i}
              rail={rail}
              index={i}
              percent={percent(v)}
              dragging={dragging === i}
              size={size}
              corner={round === shapes.rounded ? round.small : round.knob}
              bubble={formatValue(v)}
              bubbleCorner={round.small}
              tabIndex={disabled ? -1 : 0}
              aria-label={labels?.[i]}
              aria-labelledby={labels?.[i] ? undefined : field.labelId}
              aria-describedby={field.describedBy}
              aria-invalid={invalid || undefined}
              aria-disabled={disabled || undefined}
              aria-valuemin={values[i - 1] ?? min}
              aria-valuemax={values[i + 1] ?? max}
              aria-valuenow={v}
              aria-valuetext={formatValue(v)}
              onKeyDown={(e) => {
                const big = (max - min) / 10
                const next = {
                  ArrowRight: v + (e.shiftKey ? big : step),
                  ArrowUp: v + (e.shiftKey ? big : step),
                  ArrowLeft: v - (e.shiftKey ? big : step),
                  ArrowDown: v - (e.shiftKey ? big : step),
                  PageUp: v + big,
                  PageDown: v - big,
                  Home: min,
                  End: max,
                }[e.key]
                if (next === undefined) return
                e.preventDefault()
                set(i, next)
                onValueCommit?.(latest.current)
              }}
            />
          ))}
        </div>
      </div>
      {marks?.some((mark) => mark.label) && (
        <div aria-hidden="true" className="relative mx-2.5 h-5 text-xs text-muted-foreground">
          {marks.map((mark) => (
            <span key={mark.value} style={{ left: `${percent(mark.value)}%` }} className="absolute -translate-x-1/2 whitespace-nowrap">{mark.label}</span>
          ))}
        </div>
      )}
    </div>
  )
}

function Thumb({
  rail,
  index,
  percent,
  dragging,
  size,
  corner,
  bubble,
  bubbleCorner,
  ...props
}: React.ComponentProps<"span"> & {
  rail: React.RefObject<HTMLDivElement | null>
  index: number
  percent: number
  dragging: boolean
  size: "sm" | "md"
  corner: string
  bubble: string
  bubbleCorner: string
}) {
  const face = React.useRef<HTMLSpanElement>(null)
  const tip = React.useRef<HTMLSpanElement>(null)
  const [focused, setFocused] = React.useState(false)
  const shown = dragging || focused

  // Follows the value closely while dragged, and springs to it after a click or key press.
  const slide = useSpring(percent, (v, velocity, feel) => {
    rail.current?.style.setProperty(`--t${index}`, `${clamp(v, 0, 100)}%`)
    const stretch = Math.min(0.35, Math.abs(velocity) / 700) * feel.squash
    if (face.current) face.current.style.scale = `${1 + stretch} ${1 - stretch * 0.5}`
    if (tip.current) tip.current.style.rotate = `${clamp(-velocity / 14, -16, 16) * feel.squash}deg`
  }, 0.02)
  React.useEffect(() => slide.to(percent, dragging ? 4 : 1), [percent, dragging, slide])

  const pop = useSpring(0, (v) => {
    if (!tip.current) return
    tip.current.style.scale = `${Math.max(0, v)}`
    tip.current.style.visibility = v > 0.02 ? "visible" : "hidden"
  })
  React.useEffect(() => pop.to(shown ? 1 : 0, shown ? 1 : 2.5), [shown, pop])

  return (
    <span
      {...props}
      role="slider"
      onFocus={(e) => setFocused(e.currentTarget.matches(":focus-visible"))}
      onBlur={() => setFocused(false)}
      style={{ left: `var(--t${index})` }}
      className={cn(
        "group/thumb absolute top-1/2 z-10 -translate-1/2 outline-none focus-visible:z-20",
        size === "sm" ? "size-4" : "size-5"
      )}
    >
      <span
        ref={face}
        className={cn(
          "block size-full border border-input bg-background shadow-sm group-hover/thumb:border-foreground/40 group-focus-visible/thumb:ring-2 group-focus-visible/thumb:ring-ring group-focus-visible/thumb:ring-offset-2 group-focus-visible/thumb:ring-offset-background dark:bg-foreground",
          corner
        )}
      />
      <span
        ref={tip}
        aria-hidden="true"
        style={{ scale: 0, visibility: "hidden" }}
        className={cn("absolute bottom-full left-1/2 mb-2 origin-bottom -translate-x-1/2 bg-foreground px-2 py-1 text-xs font-semibold whitespace-nowrap text-background tabular-nums", bubbleCorner)}
      >
        {bubble}
      </span>
    </span>
  )
}
