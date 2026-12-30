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
  /** Large is a thick bar with a slim handle inside it. */
  size?: "sm" | "md" | "lg"
  /** A vertical one is 192 pixels tall. Set another height with className. */
  orientation?: "horizontal" | "vertical"
  /** Where the fill starts. For example 0 on a scale from -50 to 50. */
  origin?: number
  /** For a range: the two thumbs stay at least this far apart. */
  minGap?: number
  /** When the bubble with the value shows. "active" is while dragging or using the keyboard. */
  bubble?: "active" | "always" | "never"
  /** An icon or a short text at each end. Inside the bar when it is large. */
  start?: React.ReactNode
  end?: React.ReactNode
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

// Room between the ends of the track and the first and last place of a thumb, and how far the fill reaches past it.
const looks = {
  sm: { track: "h-1.5", side: "w-1.5", pad: 8, past: 0 },
  md: { track: "h-2", side: "w-2", pad: 10, past: 0 },
  lg: { track: "h-10", side: "w-10", pad: 14, past: 9 },
}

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
  orientation = "horizontal",
  origin,
  minGap = 0,
  bubble = "active",
  start,
  end,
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
  const vertical = orientation === "vertical"
  const large = size === "lg"
  const { track, side, pad, past } = looks[size]
  const [inner, setInner] = React.useState(defaultValue)
  const values = value ?? inner
  const rail = React.useRef<HTMLDivElement>(null)
  const [dragging, setDragging] = React.useState(-1)
  const latest = React.useRef(values)
  React.useLayoutEffect(() => {
    latest.current = values
  })

  const part = (v: number) => (v - min) / (max - min || 1)
  const decimals = (String(step).split(".")[1] ?? "").length
  const snap = (v: number) => Number(clamp(min + Math.round((v - min) / step) * step, min, max).toFixed(decimals))
  const low = (all: number[], i: number) => (i > 0 ? all[i - 1] + minGap : min)
  const high = (all: number[], i: number) => (i < all.length - 1 ? all[i + 1] - minGap : max)

  const set = (index: number, raw: number) => {
    const now = latest.current
    const next = clamp(snap(raw), low(now, index), high(now, index))
    if (next === now[index]) return
    const all = now.map((v, i) => (i === index ? next : v))
    latest.current = all
    if (value === undefined) setInner(all)
    onValueChange?.(all)
  }
  const nearest = (target: number) => {
    const now = latest.current
    let index = 0
    now.forEach((v, i) => {
      const closer = Math.abs(v - target) - Math.abs(now[index] - target)
      if (closer < 0 || (closer === 0 && target > v)) index = i
    })
    return index
  }

  const at = (e: React.PointerEvent) => {
    const box = rail.current!.getBoundingClientRect()
    const along = vertical ? (box.bottom - e.clientY) / box.height : (e.clientX - box.left) / box.width
    return min + clamp(along, 0, 1) * (max - min)
  }

  const [first] = React.useState(() => Object.fromEntries(values.map((v, i) => [`--t${i}`, part(v)])))
  // The fill is a full bar that is clipped to the part between two places on the track.
  const place = (v: string | number, extra = 0) => `calc(${pad + extra}px + (100% - ${pad * 2}px) * ${v})`
  const lastThumb = `var(--t${values.length - 1})`
  const from =
    origin !== undefined ? `min(${place("var(--t0)", -past)}, ${place(part(origin))})` : values.length > 1 ? place("var(--t0)", -past) : "0px"
  const to = origin !== undefined ? `max(${place(lastThumb, past)}, ${place(part(origin))})` : place(lastThumb, past)
  const clip = vertical ? `inset(calc(100% - ${to}) 0 ${from} 0)` : `inset(0 calc(100% - ${to}) 0 ${from})`

  const filled = (v: number) =>
    origin !== undefined
      ? v >= Math.min(origin, values[0]) && v <= Math.max(origin, values[0])
      : v <= values[values.length - 1] && (values.length < 2 || v >= values[0])

  // Inside a large bar the ends are drawn twice: once on the track, once on the fill in its own color.
  const ends = (color: string) =>
    (start || end) && (
      <span className={cn("absolute inset-0 flex items-center justify-between text-sm font-semibold tabular-nums", vertical ? "flex-col-reverse py-3" : "px-3", color)}>
        <span>{start}</span>
        <span>{end}</span>
      </span>
    )

  return (
    <div className={cn(vertical ? "inline-flex h-48 flex-row" : "w-full", disabled && "pointer-events-none opacity-50", className)}>
      {name && values.map((v, i) => <input key={i} type="hidden" name={name} value={v} disabled={disabled} />)}
      <div className={cn("flex items-center", vertical && "h-full flex-col-reverse")}>
        {!large && start && <span className={cn("shrink-0 text-muted-foreground", vertical ? "pt-2.5" : "pr-2.5")}>{start}</span>}
        <div
          className="min-h-0 min-w-0 flex-1 cursor-pointer touch-none"
          style={{ padding: large ? 0 : vertical ? `${pad}px 10px` : `10px ${pad}px` }}
          onPointerDown={(e) => {
            if (disabled || e.button !== 0) return
            const target = at(e)
            const index = nearest(target)
            e.preventDefault()
            e.currentTarget.setPointerCapture(e.pointerId)
            rail.current?.querySelectorAll<HTMLElement>('[role="slider"]')[index]?.focus({ preventScroll: true })
            setDragging(index)
            set(index, target)
          }}
          onPointerMove={(e) => {
            if (dragging >= 0) set(dragging, at(e))
          }}
          onPointerUp={() => {
            if (dragging >= 0) onValueCommit?.(latest.current)
            setDragging(-1)
          }}
          onPointerCancel={() => setDragging(-1)}
        >
          <div style={first as object} className={cn("relative", vertical ? ["h-full", side] : track)}>
            <div
              className={cn("absolute overflow-hidden", invalid ? "bg-destructive/25" : large ? "bg-muted" : "bg-input", large ? round.medium : round.knob)}
              style={{ inset: large ? 0 : vertical ? `${-pad}px 0` : `0 ${-pad}px` }}
            >
              {large && ends("text-muted-foreground")}
              <div className={cn("absolute inset-0", invalid ? "bg-destructive" : "bg-primary")} style={{ clipPath: clip }}>
                {large && ends("text-primary-foreground")}
              </div>
            </div>
            <div
              ref={rail}
              className="absolute"
              style={{ inset: large ? (vertical ? `${pad}px 0` : `0 ${pad}px`) : 0 }}
            >
              {marks?.map((mark) => (
                <span
                  key={mark.value}
                  aria-hidden="true"
                  style={{ [vertical ? "bottom" : "left"]: `${part(mark.value) * 100}%` }}
                  className={cn(
                    "absolute size-1 rounded-full transition-colors",
                    vertical ? "left-1/2 -translate-x-1/2 translate-y-1/2" : "top-1/2 -translate-1/2",
                    filled(mark.value) ? "bg-primary-foreground/80" : "bg-muted-foreground/60"
                  )}
                />
              ))}
              {values.map((v, i) => (
                <Thumb
                  key={i}
                  rail={rail}
                  index={i}
                  where={part(v)}
                  dragging={dragging === i}
                  size={size}
                  vertical={vertical}
                  invalid={invalid}
                  corner={round === shapes.rounded ? round.small : round.knob}
                  text={formatValue(v)}
                  bubble={bubble}
                  bubbleCorner={round.small}
                  tabIndex={disabled ? -1 : 0}
                  aria-orientation={orientation}
                  aria-label={labels?.[i]}
                  aria-labelledby={labels?.[i] ? undefined : field.labelId}
                  aria-describedby={field.describedBy}
                  aria-invalid={invalid || undefined}
                  aria-disabled={disabled || undefined}
                  aria-valuemin={low(values, i)}
                  aria-valuemax={high(values, i)}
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
        </div>
        {!large && end && <span className={cn("shrink-0 text-muted-foreground", vertical ? "pb-2.5" : "pl-2.5")}>{end}</span>}
      </div>
      {marks?.some((mark) => mark.label) && (
        <div aria-hidden="true" className={cn("relative text-xs text-muted-foreground", vertical ? "w-12" : "h-5")} style={{ margin: vertical ? `${pad}px 0` : `${large ? 6 : 0}px ${pad}px 0` }}>
          {marks.map((mark) => (
            <span
              key={mark.value}
              onClick={() => {
                if (disabled) return
                set(nearest(mark.value), mark.value)
                onValueCommit?.(latest.current)
              }}
              style={{ [vertical ? "bottom" : "left"]: `${part(mark.value) * 100}%` }}
              className={cn(
                "absolute cursor-pointer whitespace-nowrap transition-colors hover:text-foreground",
                vertical ? "left-1 translate-y-1/2" : "-translate-x-1/2",
                values.includes(mark.value) && "font-semibold text-foreground"
              )}
            >
              {mark.label}
            </span>
          ))}
        </div>
      )}
    </div>
  )
}

function Thumb({
  rail,
  index,
  where,
  dragging,
  size,
  vertical,
  invalid,
  corner,
  text,
  bubble,
  bubbleCorner,
  ...props
}: React.ComponentProps<"span"> & {
  rail: React.RefObject<HTMLDivElement | null>
  index: number
  where: number
  dragging: boolean
  size: "sm" | "md" | "lg"
  vertical: boolean
  invalid?: boolean
  corner: string
  text: string
  bubble: "active" | "always" | "never"
  bubbleCorner: string
}) {
  const face = React.useRef<HTMLSpanElement>(null)
  const halo = React.useRef<HTMLSpanElement>(null)
  const tip = React.useRef<HTMLSpanElement>(null)
  const [focused, setFocused] = React.useState(false)
  const shown = bubble === "always" || (bubble === "active" && (dragging || focused))
  const large = size === "lg"

  // Follows the value closely while dragged, and springs to it after a click or key press.
  const slide = useSpring(where, (v, velocity, feel) => {
    // Set on the track, so the fill can use it too.
    rail.current?.parentElement?.style.setProperty(`--t${index}`, `${clamp(v, 0, 1)}`)
    const stretch = Math.min(0.35, Math.abs(velocity) / 7) * feel.squash
    const [along, across] = [1 + stretch, 1 - stretch * 0.5]
    if (face.current) face.current.style.scale = vertical ? `${across} ${along}` : `${along} ${across}`
    if (tip.current && !vertical) tip.current.style.rotate = `${clamp(-velocity * 7, -16, 16) * feel.squash}deg`
  }, 0.0002)
  React.useEffect(() => slide.to(where, dragging ? 4 : 1), [where, dragging, slide])

  // A soft ring grows around the thumb while it is held.
  const hold = useSpring(0, (v) => {
    if (halo.current) halo.current.style.scale = `${Math.max(0, v)}`
  })
  React.useEffect(() => hold.to(dragging ? 1 : 0, dragging ? 1.4 : 2), [dragging, hold])

  const [begins] = React.useState(shown ? 1 : 0)
  const pop = useSpring(begins, (v) => {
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
      style={{ [vertical ? "bottom" : "left"]: `calc(var(--t${index}) * 100%)` }}
      className={cn(
        "group/thumb absolute z-10 grid place-items-center outline-none focus-visible:z-20",
        vertical ? "left-1/2 -translate-x-1/2 translate-y-1/2" : "top-1/2 -translate-1/2",
        large ? (vertical ? "h-4 w-10" : "h-10 w-4") : size === "sm" ? "size-4" : "size-5"
      )}
    >
      {!large && <span ref={halo} aria-hidden="true" style={{ scale: 0 }} className={cn("absolute -inset-2 rounded-full", invalid ? "bg-destructive/15" : "bg-primary/15")} />}
      <span
        ref={face}
        className={cn(
          "relative block group-focus-visible/thumb:ring-2 group-focus-visible/thumb:ring-ring group-focus-visible/thumb:ring-offset-2 group-focus-visible/thumb:ring-offset-background",
          large
            ? ["rounded-full bg-primary-foreground", vertical ? "h-1 w-5" : "h-5 w-1"]
            : ["size-full border-2 bg-background shadow-sm dark:bg-foreground", invalid ? "border-destructive" : "border-primary", corner]
        )}
      />
      <span
        ref={tip}
        aria-hidden="true"
        style={{ scale: begins, visibility: begins ? "visible" : "hidden" }}
        className={cn(
          "pointer-events-none absolute bg-foreground px-2 py-1 text-xs font-semibold whitespace-nowrap text-background tabular-nums",
          vertical ? "left-full ml-2 origin-left" : "bottom-full mb-2 origin-bottom",
          bubbleCorner
        )}
      >
        {text}
      </span>
    </span>
  )
}
