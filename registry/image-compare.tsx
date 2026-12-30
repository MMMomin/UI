"use client"

import * as React from "react"
import { cn } from "@/lib/utils"
import { useShape, useSpring, type ShapeName } from "@/lib/feel"

export type ImageCompareProps = Omit<React.ComponentProps<"div">, "children"> & {
  /** Two pictures of the same size. Anything that fills its box works. */
  before: React.ReactNode
  after: React.ReactNode
  beforeLabel?: string
  afterLabel?: string
  /** Where the line starts, in percent. */
  defaultValue?: number
  orientation?: "horizontal" | "vertical"
  /** Name of the handle, for screen readers. */
  label?: string
  shape?: ShapeName
}

const clamp = (n: number) => Math.max(0, Math.min(100, n))

/** Two pictures on top of each other, with a line to drag between them. */
export function ImageCompare({ before, after, beforeLabel, afterLabel, defaultValue = 50, orientation = "horizontal", label = "Compare", shape, className, ...props }: ImageCompareProps) {
  const round = useShape(shape)
  const box = React.useRef<HTMLDivElement>(null)
  const knob = React.useRef<HTMLSpanElement>(null)
  const [value, setValue] = React.useState(defaultValue)
  const [held, setHeld] = React.useState(false)
  const row = orientation === "horizontal"
  const line = useSpring(defaultValue, (v) => box.current?.style.setProperty("--at", `${clamp(v)}%`), 0.02)
  const grow = useSpring(1, (v) => {
    if (knob.current) knob.current.style.scale = `${v}`
  })
  React.useEffect(() => grow.to(held ? 1.18 : 1), [held, grow])
  const go = (next: number, closely = false) => {
    setValue(clamp(next))
    line.to(clamp(next), closely ? 5 : 1)
  }
  const from = (e: React.PointerEvent) => {
    const r = box.current!.getBoundingClientRect()
    return row ? ((e.clientX - r.left) / r.width) * 100 : ((e.clientY - r.top) / r.height) * 100
  }
  const tag = "pointer-events-none absolute rounded-md bg-black/65 px-2 py-1 text-xs font-semibold text-white"
  const [begins] = React.useState(defaultValue)
  return (
    <div
      {...props}
      ref={box}
      style={{ ...props.style, "--at": `${begins}%` } as React.CSSProperties}
      onPointerDown={(e) => {
        if (e.button !== 0) return
        e.currentTarget.setPointerCapture(e.pointerId)
        setHeld(true)
        go(from(e))
      }}
      onPointerMove={(e) => { if (held) go(from(e), true) }}
      onPointerUp={() => setHeld(false)}
      onPointerCancel={() => setHeld(false)}
      onDragStart={(e) => e.preventDefault()}
      className={cn("relative w-full cursor-pointer overflow-hidden select-none [&_img]:size-full [&_img]:object-cover", row ? "touch-pan-y" : "touch-pan-x", round.card, className)}
    >
      {after}
      {afterLabel && <span className={cn(tag, row ? "top-3 right-3" : "bottom-3 left-3")}>{afterLabel}</span>}
      <div style={{ clipPath: row ? "inset(0 calc(100% - var(--at)) 0 0)" : "inset(0 0 calc(100% - var(--at)) 0)" }} className="absolute inset-0">
        {before}
        {beforeLabel && <span className={cn(tag, "top-3 left-3")}>{beforeLabel}</span>}
      </div>
      <div
        role="slider"
        tabIndex={0}
        aria-label={label}
        aria-orientation={orientation}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={Math.round(value)}
        aria-valuetext={`${Math.round(value)}%`}
        onKeyDown={(e) => {
          const by = e.shiftKey ? 20 : 5
          const next = { ArrowLeft: value - by, ArrowUp: value - by, ArrowRight: value + by, ArrowDown: value + by, Home: 0, End: 100 }[e.key]
          if (next === undefined) return
          e.preventDefault()
          go(next)
        }}
        style={row ? { left: "var(--at)" } : { top: "var(--at)" }}
        className={cn("group/line absolute grid place-items-center outline-none", row ? "inset-y-0 w-0" : "inset-x-0 h-0")}
      >
        <span aria-hidden="true" className={cn("absolute bg-white shadow-[0_0_4px_rgb(0_0_0/.4)]", row ? "inset-y-0 w-0.5" : "inset-x-0 h-0.5")} />
        <span ref={knob} className={cn("absolute grid size-9 place-items-center rounded-full bg-white text-slate-800 shadow-md group-focus-visible/line:ring-3 group-focus-visible/line:ring-ring", !row && "rotate-90")}>
          <svg viewBox="0 0 16 16" className="size-4" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M5.5 4.5L2 8l3.5 3.5M10.5 4.5L14 8l-3.5 3.5" /></svg>
        </span>
      </div>
    </div>
  )
}
