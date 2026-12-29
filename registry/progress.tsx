"use client"

import * as React from "react"
import { cn } from "@/lib/utils"
import { prefersReducedMotion, useShape, useSpring, type ShapeName } from "@/lib/feel"

const heights = { sm: "h-1.5", md: "h-2.5", lg: "h-4" }
const part = (value: number | null | undefined, max: number) =>
  value === null || value === undefined ? null : Math.max(0, Math.min(1, value / max))

export type ProgressProps = Omit<React.ComponentProps<"div">, "children"> & {
  /** How far along. Leave it out, or pass null, when the amount isn't known. */
  value?: number | null
  max?: number
  size?: keyof typeof heights
  shape?: ShapeName
}

/** A bar that springs to its new value. Give it a name with aria-label or aria-labelledby. */
export function Progress({ value, max = 100, size = "md", shape, className, ...props }: ProgressProps) {
  const round = useShape(shape)
  const bar = React.useRef<HTMLDivElement>(null)
  const done = part(value, max)
  const fill = useSpring(done ?? 0, (v) => {
    // A little overshoot is fine. The track clips it.
    if (bar.current) bar.current.style.translate = `${(Math.max(0, Math.min(1.03, v)) - 1) * 100}%`
  })

  React.useEffect(() => {
    const el = bar.current
    if (done !== null || !el) return fill.to(done ?? 0)
    if (prefersReducedMotion()) {
      el.style.translate = "0"
      el.style.opacity = "0.4"
      return () => { el.style.opacity = "" }
    }
    // Not known yet: a short piece keeps crossing the track.
    const run = el.animate(
      [{ translate: "-100%", scale: "0.4 1" }, { translate: "100%", scale: "0.4 1" }],
      { duration: 1200, iterations: Infinity, easing: "ease-in-out" }
    )
    return () => {
      run.cancel()
      fill.jump(0)
    }
  }, [done, fill])

  return (
    <div
      {...props}
      role="progressbar"
      aria-valuemin={0}
      aria-valuemax={max}
      aria-valuenow={done === null ? undefined : (value ?? undefined)}
      className={cn("relative w-full overflow-hidden bg-muted", heights[size], round.small, className)}
    >
      <div
        ref={bar}
        style={{ translate: `${((done ?? 0) - 1) * 100}%` }}
        className={cn("size-full origin-left bg-primary", round.small)}
      />
    </div>
  )
}

export type ProgressCircleProps = React.ComponentProps<"div"> & {
  value?: number | null
  max?: number
  /** Width and height in pixels. */
  size?: number
  thickness?: number
}

/** The same as a ring. Anything inside it sits in the middle, for example the number. */
export function ProgressCircle({ value, max = 100, size = 48, thickness = 5, className, children, ...props }: ProgressCircleProps) {
  const ring = React.useRef<SVGCircleElement>(null)
  const svg = React.useRef<SVGSVGElement>(null)
  const done = part(value, max)
  const radius = (size - thickness) / 2
  const length = 2 * Math.PI * radius
  const draw = (v: number) => `${length * (1 - Math.max(0, Math.min(1, v)))}`
  const fill = useSpring(done ?? 0.25, (v) => {
    if (ring.current) ring.current.style.strokeDashoffset = draw(v)
  })

  React.useEffect(() => {
    if (done !== null) return fill.to(done)
    fill.to(0.25)
    if (prefersReducedMotion() || !svg.current) return
    const run = svg.current.animate([{ rotate: "-90deg" }, { rotate: "270deg" }], { duration: 900, iterations: Infinity })
    return () => run.cancel()
  }, [done, fill])

  return (
    <div
      {...props}
      role="progressbar"
      aria-valuemin={0}
      aria-valuemax={max}
      aria-valuenow={done === null ? undefined : (value ?? undefined)}
      style={{ width: size, height: size, ...props.style }}
      className={cn("relative inline-grid shrink-0 place-items-center text-xs font-semibold tabular-nums", className)}
    >
      <svg ref={svg} viewBox={`0 0 ${size} ${size}`} className="absolute inset-0 -rotate-90" fill="none" strokeWidth={thickness} aria-hidden="true">
        <circle cx={size / 2} cy={size / 2} r={radius} className="stroke-muted" />
        <circle
          ref={ring}
          cx={size / 2}
          cy={size / 2}
          r={radius}
          strokeLinecap="round"
          strokeDasharray={length}
          style={{ strokeDashoffset: draw(done ?? 0.25) }}
          className="stroke-primary"
        />
      </svg>
      {children !== undefined && <span className="relative">{children}</span>}
    </div>
  )
}
