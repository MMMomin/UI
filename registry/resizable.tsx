"use client"

import * as React from "react"
import { cn } from "@/lib/utils"
import { useSpring } from "@/lib/feel"

export type ResizableProps = Omit<React.ComponentProps<"div">, "children"> & {
  /** One for each panel. */
  children: React.ReactNode
  orientation?: "horizontal" | "vertical"
  /** Percent of the space for each panel. They add up to 100. */
  defaultSizes?: number[]
  /** The least percent for each panel. One number counts for all. */
  minSizes?: number | number[]
  /** Runs when a handle is let go. */
  onSizesChange?: (sizes: number[]) => void
  handleLabel?: (n: number) => string
}

const clamp = (n: number, low: number, high: number) => Math.max(low, Math.min(high, n))

/** Panels with a handle between them. Double-click a handle to spring back to the start. */
export function Resizable({
  children,
  orientation = "horizontal",
  defaultSizes,
  minSizes = 10,
  onSizesChange,
  handleLabel = (n) => `Resize panel ${n}`,
  className,
  ...props
}: ResizableProps) {
  const panels = React.Children.toArray(children)
  const count = panels.length
  const beginning = defaultSizes ?? Array.from({ length: count }, () => 100 / count)
  const [sizes, setSizes] = React.useState(beginning)
  const latest = React.useRef(sizes)
  const root = React.useRef<HTMLDivElement>(null)
  const [active, setActive] = React.useState(-1)
  const row = orientation === "horizontal"
  const least = (i: number) => (typeof minSizes === "number" ? minSizes : (minSizes[i] ?? 0))

  /** Moves one handle. Only the panels on both sides of it change. */
  const move = (i: number, first: number) => {
    const both = latest.current[i] + latest.current[i + 1]
    const next = [...latest.current]
    next[i] = clamp(first, least(i), both - least(i + 1))
    next[i + 1] = both - next[i]
    latest.current = next
    setSizes(next)
  }
  const from = React.useRef({ i: 0, start: 0, end: 0 })
  const glide = useSpring(1, (v) => {
    const { i, start, end } = from.current
    if (v !== 1 || start !== end) move(i, start + (end - start) * v)
  })
  const springTo = (i: number, end: number) => {
    from.current = { i, start: latest.current[i], end }
    glide.jump(0)
    glide.to(1)
  }

  return (
    <div {...props} ref={root} className={cn("flex size-full min-h-0 min-w-0 overflow-hidden", !row && "flex-col", active >= 0 && (row ? "cursor-col-resize" : "cursor-row-resize"), className)}>
      {panels.map((panel, i) => (
        <React.Fragment key={i}>
          <div style={{ flexGrow: sizes[i], flexBasis: 0 }} className={cn("min-h-0 min-w-0 overflow-auto", active >= 0 && "pointer-events-none select-none")}>{panel}</div>
          {i < count - 1 && (
            <Handle
              row={row}
              active={active === i}
              label={handleLabel(i + 1)}
              now={Math.round(sizes[i])}
              min={least(i)}
              max={Math.round(sizes[i] + sizes[i + 1] - least(i + 1))}
              onStart={() => { glide.stop(); setActive(i) }}
              onDrag={(e) => {
                const box = root.current!.getBoundingClientRect()
                const along = row ? (e.clientX - box.left) / box.width : (e.clientY - box.top) / box.height
                move(i, along * 100 - latest.current.slice(0, i).reduce((sum, size) => sum + size, 0))
              }}
              onEnd={() => { setActive(-1); onSizesChange?.(latest.current) }}
              onStep={(by) => { glide.stop(); move(i, latest.current[i] + by); onSizesChange?.(latest.current) }}
              onReset={() => springTo(i, clamp(beginning[i], least(i), latest.current[i] + latest.current[i + 1] - least(i + 1)))}
            />
          )}
        </React.Fragment>
      ))}
    </div>
  )
}

function Handle({ row, active, label, now, min, max, onStart, onDrag, onEnd, onStep, onReset }: {
  row: boolean
  active: boolean
  label: string
  now: number
  min: number
  max: number
  onStart: () => void
  onDrag: (e: React.PointerEvent) => void
  onEnd: () => void
  onStep: (by: number) => void
  onReset: () => void
}) {
  const grip = React.useRef<HTMLSpanElement>(null)
  const swell = useSpring(0, (v) => {
    if (grip.current) grip.current.style.scale = `${1 + v * 0.6} ${1 + v * 0.25}`
  })
  return (
    <div
      role="separator"
      tabIndex={0}
      aria-label={label}
      aria-orientation={row ? "vertical" : "horizontal"}
      aria-valuenow={now}
      aria-valuemin={min}
      aria-valuemax={max}
      onPointerEnter={() => swell.to(1)}
      onPointerLeave={() => { if (!active) swell.to(0) }}
      onPointerDown={(e) => {
        if (e.button !== 0) return
        e.currentTarget.setPointerCapture(e.pointerId)
        swell.to(1)
        onStart()
      }}
      onPointerMove={(e) => { if (active) onDrag(e) }}
      onPointerUp={() => { if (active) onEnd(); swell.to(0) }}
      onPointerCancel={() => { if (active) onEnd(); swell.to(0) }}
      onDoubleClick={onReset}
      onKeyDown={(e) => {
        const size = e.shiftKey ? 10 : 2
        const by = { [row ? "ArrowLeft" : "ArrowUp"]: -size, [row ? "ArrowRight" : "ArrowDown"]: size, Home: -100, End: 100 }[e.key]
        if (e.key === "Enter") onReset()
        else if (by) onStep(by)
        else return
        e.preventDefault()
      }}
      className={cn(
        "group/handle relative z-10 grid shrink-0 touch-none place-items-center bg-border outline-none before:absolute focus-visible:bg-ring",
        row ? "w-px cursor-col-resize before:inset-y-0 before:-inset-x-2.5" : "h-px cursor-row-resize before:inset-x-0 before:-inset-y-2.5",
        active && "bg-primary"
      )}
    >
      <span ref={grip} className={cn("absolute rounded-full transition-colors", row ? "h-8 w-1.5" : "h-1.5 w-8", active ? "bg-primary" : "bg-input group-hover/handle:bg-muted-foreground group-focus-visible/handle:bg-ring")} />
    </div>
  )
}
