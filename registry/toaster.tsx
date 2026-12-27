"use client"

import * as React from "react"
import { cn } from "@/lib/utils"
import { prefersReducedMotion, useFeel, useShape, useSpring } from "@/lib/feel"
import { StatusIcon } from "@/components/ui/status-icon"
import { dismissToast, getToasts, removeToast, subscribeToToasts, type ToastItem } from "@/lib/toast"

const none: ToastItem[] = []

const places = {
  "bottom-right": "right-4 bottom-4 flex-col",
  "bottom-center": "bottom-4 left-1/2 -translate-x-1/2 flex-col",
  "top-right": "top-4 right-4 flex-col-reverse",
  "top-center": "top-4 left-1/2 -translate-x-1/2 flex-col-reverse",
}

const tints = {
  loading: "",
  success: "text-emerald-400 dark:text-emerald-700",
  error: "text-red-400 dark:text-red-700",
  warning: "text-amber-300 dark:text-amber-700",
  info: "text-sky-300 dark:text-sky-700",
}

export function Toaster({
  position = "bottom-right",
  className,
  closeLabel = "Dismiss",
}: {
  position?: keyof typeof places
  className?: string
  closeLabel?: string
}) {
  const items = React.useSyncExternalStore(subscribeToToasts, getToasts, () => none)
  const order = items.map((item) => item.id).join()
  return (
    <ol
      aria-live="polite"
      className={cn(
        "pointer-events-none fixed z-50 flex w-[min(360px,calc(100vw-2rem))] gap-2",
        places[position],
        className
      )}
    >
      {items.map((item) => (
        <Toast key={item.id} item={item} order={order} top={position.startsWith("top")} closeLabel={closeLabel} />
      ))}
    </ol>
  )
}

function Toast({
  item,
  order,
  top,
  closeLabel,
}: {
  item: ToastItem
  order: string
  top: boolean
  closeLabel: string
}) {
  const { id, message, description, action, type, duration, leaving } = item
  const el = React.useRef<HTMLLIElement>(null)
  const { squash } = useFeel()
  const round = useShape()
  const [held, setHeld] = React.useState(false)

  const x = useSpring(0, (v) => {
    el.current?.style.setProperty("--x", `${v}px`)
    el.current?.style.setProperty("opacity", `${1 - Math.min(0.9, Math.abs(v) / 240)}`)
  }, 0.05)
  const y = useSpring(0, (v) => el.current?.style.setProperty("--y", `${v}px`), 0.05)
  const scale = useSpring(1, (v) => el.current?.style.setProperty("--s", `${v}`), 0.0005)

  // When the stack changes, start from the old spot and spring to the new one.
  const spot = React.useRef<number>(null)
  React.useLayoutEffect(() => {
    const node = el.current
    if (!node?.parentElement) return
    const now = node.offsetTop - (top ? 0 : node.parentElement.offsetHeight) // from the edge the stack sits on
    if (spot.current === null) {
      if (!prefersReducedMotion()) {
        y.jump(top ? -30 : 30)
        scale.jump(0.86 - 0.12 * squash)
        y.to(0)
        scale.to(1)
        node.animate([{ opacity: 0 }, { opacity: 1 }], 130)
      }
    } else if (spot.current !== now) {
      y.nudge(spot.current - now)
      y.to(0)
    }
    spot.current = now
    // squash only shapes the entrance
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [order, message, description])

  React.useEffect(() => {
    if (type !== "error") return
    x.kick(260)
    x.to(0)
  }, [type, x])

  React.useEffect(() => {
    const node = el.current
    if (!leaving || !node) return
    x.to(leaving * (node.offsetWidth + 60))
    const fade = node.animate([{ opacity: getComputedStyle(node).opacity }, { opacity: 0 }], {
      duration: prefersReducedMotion() ? 0 : 190,
      fill: "forwards",
    })
    fade.onfinish = () => removeToast(id)
  }, [leaving, id, x])

  React.useEffect(() => {
    if (held || leaving || duration === Infinity) return
    const timer = setTimeout(() => dismissToast(id), duration)
    return () => clearTimeout(timer)
  }, [held, leaving, id, duration, type])

  // Drag it, flick it away, or let go early and it springs back.
  const drag = React.useRef<{ from: number; base: number; at: number; time: number; speed: number }>(null)
  const release = () => {
    const d = drag.current
    if (!d) return
    drag.current = null
    const flicked = Math.abs(d.speed) > 650
    x.kick(d.speed)
    if (flicked || Math.abs(x.value) > 90) dismissToast(id, (flicked ? d.speed : x.value) < 0 ? -1 : 1)
    else x.to(0)
  }

  return (
    <li
      ref={el}
      onPointerEnter={() => setHeld(true)}
      onPointerLeave={() => setHeld(false)}
      onFocus={() => setHeld(true)}
      onBlur={() => setHeld(false)}
      onPointerDown={(e) => {
        if (leaving || (e.target as HTMLElement).closest("button")) return
        e.currentTarget.setPointerCapture(e.pointerId)
        x.stop()
        drag.current = { from: e.clientX, base: x.value, at: e.clientX, time: e.timeStamp, speed: 0 }
      }}
      onPointerMove={(e) => {
        const d = drag.current
        if (!d) return
        const seconds = Math.max(1, e.timeStamp - d.time) / 1000
        d.speed = 0.7 * ((e.clientX - d.at) / seconds) + 0.3 * d.speed
        d.at = e.clientX
        d.time = e.timeStamp
        x.jump(d.base + e.clientX - d.from)
      }}
      onPointerUp={release}
      onPointerCancel={release}
      style={{ transform: "translate(var(--x, 0), var(--y, 0)) scale(var(--s, 1))" }}
      className={cn("pointer-events-auto flex cursor-grab touch-pan-y items-center gap-3 bg-foreground py-2.5 pr-2 pl-4 text-sm text-background shadow-lg select-none active:cursor-grabbing", round.card)}
    >
      {type !== "default" && <StatusIcon key={type} status={type} className={cn("size-4", tints[type])} />}
      <span className="min-w-0 flex-1">
        <span className="block font-medium">{message}</span>
        {description && <span className="block text-[13px] opacity-75">{description}</span>}
      </span>
      {action && (
        <button
          type="button"
          onClick={() => { action.onClick(); dismissToast(id) }}
          className={cn("shrink-0 cursor-pointer bg-background/15 px-2.5 py-1 text-[13px] font-semibold outline-none hover:bg-background/25 focus-visible:ring-2 focus-visible:ring-ring", round.small)}
        >
          {action.label}
        </button>
      )}
      <button
        type="button"
        aria-label={closeLabel}
        onClick={() => dismissToast(id)}
        className={cn("grid size-7 shrink-0 cursor-pointer place-items-center opacity-70 outline-none hover:opacity-100 focus-visible:ring-2 focus-visible:ring-ring", round.small)}
      >
        <svg width="12" height="12" viewBox="0 0 12 12" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" aria-hidden="true">
          <path d="M2 2l8 8M10 2l-8 8" />
        </svg>
      </button>
    </li>
  )
}
