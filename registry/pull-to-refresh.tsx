"use client"

import * as React from "react"
import { cn } from "@/lib/utils"
import { useShape, useSpring, type ShapeName } from "@/lib/feel"
import { StatusIcon } from "@/components/ui/status-icon"

const words = { pull: "Pull to refresh", release: "Let go to refresh", busy: "Refreshing", done: "Up to date", failed: "Couldn't refresh", button: "Refresh" }
type Phase = "idle" | "pull" | "release" | "busy" | "done" | "failed"

export type PullToRefreshProps = React.ComponentProps<"div"> & {
  /** Gets the new content. The circle turns until the promise settles. */
  onRefresh: () => unknown
  /** How far the list has to come down, in pixels. */
  threshold?: number
  /** Shows the words under the circle too. */
  showLabel?: boolean
  labels?: Partial<typeof words>
  disabled?: boolean
  shape?: ShapeName
}

/** Is the list at its top? A list taller than the screen is scrolled by the page, so then the page counts too. */
function atTop(from: EventTarget | null, root: Element) {
  const last = root.clientHeight > window.innerHeight ? null : root.parentElement
  for (let node = from as Element | null; node && node !== last; node = node.parentElement) if (node.scrollTop > 0) return false
  return true
}

/** Pull a list down from its top to get what's new. Works by touch and by mouse, and has a button for the keyboard. */
export function PullToRefresh({ onRefresh, threshold = 72, showLabel = false, labels, disabled = false, shape, className, children, ...props }: PullToRefreshProps) {
  const text = { ...words, ...labels }
  const round = useShape(shape)
  const root = React.useRef<HTMLDivElement>(null)
  const body = React.useRef<HTMLDivElement>(null)
  const spot = React.useRef<HTMLDivElement>(null)
  const face = React.useRef<HTMLSpanElement>(null)
  const ring = React.useRef<SVGCircleElement>(null)
  const [phase, setPhase] = React.useState<Phase>("idle")
  const now = React.useRef<Phase>("idle")
  const go = (next: Phase) => {
    if (now.current === next) return
    now.current = next
    setPhase(next)
  }

  const y = useSpring(0, (v) => {
    const down = Math.max(0, v)
    // At rest it carries no transform, so fixed things inside keep working.
    if (body.current) body.current.style.transform = down ? `translateY(${down}px)` : ""
    if (spot.current) {
      spot.current.style.transform = `translateY(${down / 2}px) translateY(-50%) scale(${Math.min(1, down / (threshold * 0.6))})`
      spot.current.style.visibility = down > 0.5 ? "visible" : "hidden"
    }
    if (ring.current) ring.current.style.strokeDashoffset = `${1 - Math.min(1, down / threshold)}`
  }, 0.05)
  const pop = useSpring(1, (v) => {
    if (face.current) face.current.style.transform = v === 1 ? "" : `scale(${v}, ${2 - v})`
  })

  const alive = React.useRef(true)
  React.useEffect(() => {
    alive.current = true
    return () => { alive.current = false }
  }, [])
  const refresh = async () => {
    if (now.current === "busy" || disabled) return
    go("busy")
    y.to(threshold * 0.8)
    // Long enough to be seen, even when the answer is instant.
    const least = new Promise((done) => setTimeout(done, 500))
    let worked = true
    try {
      await onRefresh()
    } catch {
      worked = false
    }
    await least
    if (!alive.current) return
    go(worked ? "done" : "failed")
    setTimeout(() => {
      if (!alive.current || (now.current !== "done" && now.current !== "failed")) return
      go("idle")
      y.to(0)
    }, worked ? 650 : 1400)
  }

  const pull = (distance: number) => {
    // It gives less and less, like something being stretched.
    const far = threshold * 2.4
    y.jump(far * (1 - 1 / ((distance * 0.9) / far + 1)))
    const ready = y.value >= threshold
    if (ready && now.current !== "release") {
      pop.kick(4)
      pop.to(1)
    }
    go(ready ? "release" : "pull")
  }
  const drop = () => {
    if (now.current === "release") return void refresh()
    go("idle")
    y.to(0)
  }
  const latest = React.useRef({ pull, drop })
  React.useEffect(() => {
    latest.current = { pull, drop }
  })

  React.useEffect(() => {
    const el = root.current
    if (!el || disabled) return
    let from: { x: number; y: number; on: boolean } | null = null
    const waiting = () => now.current === "busy" || now.current === "done" || now.current === "failed"
    const begin = (x: number, at: number) => { from = waiting() ? null : { x, y: at, on: false } }
    /** True when this movement belongs to us and not to scrolling. */
    const track = (x: number, at: number, target: EventTarget | null, slack: number) => {
      if (!from) return false
      const [dx, dy] = [x - from.x, at - from.y]
      if (!from.on) {
        if (Math.hypot(dx, dy) <= slack) return false
        if (dy <= 0 || Math.abs(dx) > dy || !atTop(target, el)) {
          from = null
          return false
        }
        from.on = true
        from.y = at
      }
      latest.current.pull(Math.max(0, at - from.y))
      return true
    }
    const end = () => {
      if (from?.on) latest.current.drop()
      const pulled = !!from?.on
      from = null
      return pulled
    }

    // React listens passively, and the page must not scroll while it is pulled.
    const touchStart = (e: TouchEvent) => (e.touches.length === 1 ? begin(e.touches[0].clientX, e.touches[0].clientY) : void end())
    const touchMove = (e: TouchEvent) => {
      if (track(e.touches[0].clientX, e.touches[0].clientY, e.target, 0) && e.cancelable) e.preventDefault()
    }
    const down = (e: PointerEvent) => {
      if (e.pointerType === "touch" || e.button !== 0 || (e.target as Element).closest("input, textarea, select, [contenteditable]")) return
      begin(e.clientX, e.clientY)
    }
    const move = (e: PointerEvent) => {
      if (e.pointerType === "touch" || !track(e.clientX, e.clientY, e.target, 6)) return
      getSelection()?.removeAllRanges()
      e.preventDefault()
    }
    // The end of a pull isn't a press on what's under it.
    const swallow = (e: MouseEvent) => { e.preventDefault(); e.stopPropagation() }
    const up = (e: PointerEvent) => {
      if (e.pointerType === "touch" || !end()) return
      el.addEventListener("click", swallow, { capture: true, once: true })
      setTimeout(() => el.removeEventListener("click", swallow, true))
    }
    el.addEventListener("touchstart", touchStart, { passive: true })
    el.addEventListener("touchmove", touchMove, { passive: false })
    el.addEventListener("touchend", end)
    el.addEventListener("touchcancel", end)
    el.addEventListener("pointerdown", down)
    window.addEventListener("pointermove", move)
    window.addEventListener("pointerup", up)
    window.addEventListener("pointercancel", up)
    return () => {
      el.removeEventListener("touchstart", touchStart)
      el.removeEventListener("touchmove", touchMove)
      el.removeEventListener("touchend", end)
      el.removeEventListener("touchcancel", end)
      el.removeEventListener("pointerdown", down)
      window.removeEventListener("pointermove", move)
      window.removeEventListener("pointerup", up)
      window.removeEventListener("pointercancel", up)
    }
  }, [disabled])

  const said = phase === "busy" || phase === "done" || phase === "failed" ? text[phase] : ""
  return (
    <div {...props} ref={root} aria-busy={phase === "busy" || undefined} className={cn("relative overflow-y-auto overscroll-y-contain", phase !== "idle" && "overflow-x-clip", className)}>
      <span role="status" className="sr-only">{said}</span>
      {!disabled && (
        <button type="button" onClick={() => void refresh()} className={cn("sr-only focus-visible:not-sr-only focus-visible:absolute focus-visible:top-2 focus-visible:left-1/2 focus-visible:z-20 focus-visible:-translate-x-1/2 focus-visible:bg-primary focus-visible:px-3.5 focus-visible:py-1.5 focus-visible:text-sm focus-visible:font-semibold focus-visible:text-primary-foreground focus-visible:shadow-lg focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background focus-visible:outline-none", round.medium, phase !== "idle" && "focus-visible:opacity-0")}>
          {text.button}
        </button>
      )}
      <div ref={spot} aria-hidden="true" style={{ visibility: "hidden" }} className="pointer-events-none absolute inset-x-0 top-0 z-10 flex h-9 items-center justify-center gap-2.5">
        <span ref={face} className={cn("grid size-9 place-items-center rounded-full border border-border bg-background shadow-md", phase === "done" ? "text-[color-mix(in_oklab,var(--primary)_80%,var(--foreground))]" : phase === "failed" ? "text-destructive" : "text-primary")}>
          {phase === "done" || phase === "failed" ? <StatusIcon key={phase} status={phase === "done" ? "success" : "error"} className="size-4" /> : (
            <svg viewBox="0 0 20 20" className={cn("size-5 -rotate-90", phase === "busy" && "animate-spin motion-reduce:animate-pulse")} fill="none" stroke="currentColor" strokeWidth="2.25" strokeLinecap="round">
              <circle cx="10" cy="10" r="7.5" opacity="0.2" />
              {phase === "busy" ? <path d="M10 2.5A7.500 7.500 0 0 1 17.500 10" /> : <circle ref={ring} cx="10" cy="10" r="7.5" pathLength="1" strokeDasharray="1" strokeDashoffset="1" />}
            </svg>
          )}
        </span>
        {showLabel && phase !== "idle" && <span className="text-sm font-medium text-muted-foreground">{text[phase]}</span>}
      </div>
      <div ref={body}>{children}</div>
    </div>
  )
}
