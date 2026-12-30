"use client"

import * as React from "react"
import { cn } from "@/lib/utils"
import { useShape, useSpring, type ShapeName } from "@/lib/feel"

export type SwipeAction = {
  label: string
  icon?: React.ReactNode
  onSelect: () => void
  tone?: "neutral" | "primary" | "danger"
}

const tones = { neutral: "bg-muted text-foreground", primary: "bg-primary text-primary-foreground", danger: "bg-destructive text-white" }
const WIDTH = 76

export type SwipeActionsProps = Omit<React.ComponentProps<"div">, "onSelect"> & {
  /** Shown from left to right. The last one is at the edge. */
  actions: SwipeAction[]
  /** Swiping most of the way across runs the last action. */
  full?: boolean
  shape?: ShapeName
}

/** Slide a row to the left to uncover its buttons. Tab reaches them too, and opens the row by itself. */
export function SwipeActions({ actions, full = false, shape, className, children, ...props }: SwipeActionsProps) {
  const round = useShape(shape)
  const root = React.useRef<HTMLDivElement>(null)
  const front = React.useRef<HTMLDivElement>(null)
  const tray = React.useRef<HTMLDivElement>(null)
  const drag = React.useRef<{ x: number; y: number; from: number; at: number; time: number; speed: number; sideways: boolean } | null>(null)
  const moved = React.useRef(false)
  const [open, setOpen] = React.useState(false)
  const room = actions.length * WIDTH

  const slide = useSpring(0, (v) => {
    if (front.current) front.current.style.transform = v ? `translateX(${v}px)` : ""
    if (!tray.current) return
    // The buttons share whatever room there is, so they stretch when it is pulled too far.
    tray.current.style.width = `${Math.max(0, -v)}px`
    tray.current.style.visibility = v < -0.5 ? "visible" : ""
  }, 0.05)
  const settle = (next: boolean) => {
    setOpen(next)
    slide.to(next ? -room : 0)
  }
  // A press anywhere else closes it.
  React.useEffect(() => {
    if (!open) return
    const press = (e: PointerEvent) => {
      if (root.current?.contains(e.target as Node)) return
      setOpen(false)
      slide.to(0)
    }
    document.addEventListener("pointerdown", press, true)
    return () => document.removeEventListener("pointerdown", press, true)
  }, [open, slide])

  const run = (action: SwipeAction) => {
    settle(false)
    action.onSelect()
  }
  const finish = () => {
    const now = drag.current
    drag.current = null
    if (!now?.sideways) return
    const width = root.current?.offsetWidth ?? 0
    slide.kick(now.speed * 1000)
    if (full && -slide.value > width * 0.62 && actions.length) run(actions[actions.length - 1])
    else settle(now.speed < -0.35 || (now.speed < 0.35 && -slide.value > room / 2))
  }

  return (
    <div
      {...props}
      ref={root}
      onKeyDown={(e) => {
        props.onKeyDown?.(e)
        if (e.key === "Escape" && open) {
          e.stopPropagation()
          settle(false)
        }
      }}
      onBlur={(e) => {
        props.onBlur?.(e)
        if (open && tray.current?.contains(e.target) && !tray.current.contains(e.relatedTarget as Node | null)) settle(false)
      }}
      className={cn("relative w-full overflow-hidden", round.medium, className)}
    >
      <div ref={tray} style={{ width: 0 }} className="absolute inset-y-0 right-0 flex overflow-hidden">
        {actions.map((action) => (
          <button
            key={action.label}
            type="button"
            onFocus={(e) => { if (e.currentTarget.matches(":focus-visible")) settle(true) }}
            onClick={() => run(action)}
            className={cn("grid min-w-0 flex-1 cursor-pointer content-center justify-items-center gap-1 text-xs font-semibold whitespace-nowrap outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset", tones[action.tone ?? "neutral"])}
          >
            {action.icon}
            {action.label}
          </button>
        ))}
      </div>
      <div
        ref={front}
        onPointerDown={(e) => {
          moved.current = false
          if (e.button !== 0) return
          slide.stop()
          drag.current = { x: e.clientX, y: e.clientY, from: slide.value, at: e.clientX, time: e.timeStamp, speed: 0, sideways: false }
        }}
        onPointerMove={(e) => {
          const now = drag.current
          if (!now) return
          const [dx, dy] = [e.clientX - now.x, e.clientY - now.y]
          if (!now.sideways) {
            if (Math.abs(dx) < 6 || Math.abs(dx) < Math.abs(dy)) return
            now.sideways = moved.current = true
            e.currentTarget.setPointerCapture(e.pointerId)
          }
          const passed = Math.max(1, e.timeStamp - now.time)
          now.speed = now.speed * 0.6 + ((e.clientX - now.at) / passed) * 0.4
          now.at = e.clientX
          now.time = e.timeStamp
          const raw = now.from + dx
          // It gives a little past its ends, less and less.
          const limit = full ? -(root.current?.offsetWidth ?? 0) : -room
          slide.jump(raw > 0 ? raw * 0.18 : raw < limit ? limit + (raw - limit) * 0.25 : raw)
        }}
        onPointerUp={() => {
          if (drag.current && !drag.current.sideways && open) settle(false)
          finish()
          drag.current = null
          if (!moved.current && slide.value !== 0 && !open) slide.to(0)
        }}
        onPointerCancel={finish}
        // The end of a swipe isn't a press on what's inside.
        onClickCapture={(e) => {
          if (!moved.current) return
          e.preventDefault()
          e.stopPropagation()
        }}
        onDragStart={(e) => e.preventDefault()}
        className="relative touch-pan-y bg-background select-none"
      >
        {children}
      </div>
    </div>
  )
}
