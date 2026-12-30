"use client"

import * as React from "react"
import { cn } from "@/lib/utils"
import { useShape, useSpring, type ShapeName } from "@/lib/feel"

type Item = { id: string }

export type SortableListProps<T extends Item> = Omit<React.ComponentProps<"ul">, "children" | "onChange"> & {
  /** Each needs an id that stays the same. */
  items: T[]
  /** Gets the list in its new order. */
  onItemsChange: (items: T[]) => void
  /** What a row shows, next to its handle. */
  children: (item: T, index: number) => React.ReactNode
  /** The name of an item, for screen readers. */
  itemLabel?: (item: T) => string
  disabled?: boolean
  shape?: ShapeName
  labels?: { handle: (name: string) => string; lifted: (name: string) => string; moved: (name: string, place: number, total: number) => string; dropped: (name: string, place: number) => string; cancelled: string }
}

const words = {
  handle: (name: string) => `Move ${name}`,
  lifted: (name: string) => `${name} picked up. Use the arrow keys to move it, Space to drop it, Escape to cancel.`,
  moved: (name: string, place: number, total: number) => `${name}, position ${place} of ${total}`,
  dropped: (name: string, place: number) => `${name} dropped at position ${place}`,
  cancelled: "Cancelled. Everything is back where it was.",
}

/** Drag a row by its handle, or move it with the keyboard. The others spring out of the way. */
export function SortableList<T extends Item>({ items, onItemsChange, children, itemLabel = (item) => item.id, disabled, shape, labels = words, className, ...props }: SortableListProps<T>) {
  const round = useShape(shape)
  const list = React.useRef<HTMLUListElement>(null)
  const [held, setHeld] = React.useState<{ id: string; by: "pointer" | "keys" } | null>(null)
  const [note, setNote] = React.useState("")
  const before = React.useRef(items)
  const latest = React.useRef(items)
  React.useLayoutEffect(() => {
    latest.current = items
  })

  const place = (id: string, to: number) => {
    const now = latest.current
    const from = now.findIndex((item) => item.id === id)
    if (to < 0 || to >= now.length || to === from) return
    const next = [...now]
    next.splice(to, 0, ...next.splice(from, 1))
    latest.current = next
    onItemsChange(next)
    setNote(labels.moved(itemLabel(now[from]), to + 1, now.length))
  }
  const drop = (cancel = false) => {
    if (!held) return
    if (cancel) {
      latest.current = before.current
      onItemsChange(before.current)
      setNote(labels.cancelled)
    } else {
      const at = latest.current.findIndex((item) => item.id === held.id)
      setNote(labels.dropped(itemLabel(latest.current[at]), at + 1))
    }
    setHeld(null)
  }

  return (
    <>
      <ul {...props} ref={list} className={cn("relative grid w-full gap-2", className)}>
        {items.map((item, index) => (
          <Row
            key={item.id}
            id={item.id}
            index={index}
            list={list}
            corner={round.medium}
            held={held?.id === item.id ? held.by : null}
            disabled={disabled}
            handleLabel={labels.handle(itemLabel(item))}
            onLift={(by) => {
              before.current = latest.current
              setHeld({ id: item.id, by })
              setNote(by === "keys" ? labels.lifted(itemLabel(item)) : "")
            }}
            onPlace={(to) => place(item.id, to)}
            onDrop={drop}
          >
            {children(item, index)}
          </Row>
        ))}
      </ul>
      <span role="status" className="sr-only">{note}</span>
    </>
  )
}

function Row({ id, index, list, corner, held, disabled, handleLabel, onLift, onPlace, onDrop, children }: {
  id: string
  index: number
  list: React.RefObject<HTMLUListElement | null>
  corner: string
  held: "pointer" | "keys" | null
  disabled?: boolean
  handleLabel: string
  onLift: (by: "pointer" | "keys") => void
  onPlace: (to: number) => void
  onDrop: (cancel?: boolean) => void
  children: React.ReactNode
}) {
  const el = React.useRef<HTMLLIElement>(null)
  const handle = React.useRef<HTMLButtonElement>(null)
  const drag = React.useRef<{ grip: number; y: number } | null>(null)
  const top = React.useRef<number | null>(null)
  const lift = useSpring(0, (v) => {
    if (!el.current) return
    el.current.style.scale = v ? `${1 + v * 0.03}` : ""
    el.current.style.boxShadow = v > 0.01 ? `0 ${v * 10}px ${v * 24}px -8px rgb(0 0 0 / ${0.28 * Math.min(1, v)})` : ""
  })
  const y = useSpring(0, (v, velocity, feel) => {
    if (!el.current) return
    el.current.style.translate = v ? `0 ${v}px` : ""
    el.current.style.rotate = drag.current ? `${Math.max(-2, Math.min(2, velocity / 700)) * feel.squash}deg` : ""
  }, 0.05)
  React.useEffect(() => lift.to(held ? 1 : 0), [held, lift])

  /** Keeps the row under the finger, wherever its place in the list is now. */
  const follow = () => {
    if (!drag.current || !el.current || !list.current) return
    y.jump(drag.current.y - drag.current.grip - (list.current.getBoundingClientRect().top + el.current.offsetTop))
  }
  // When its place changes, a row starts from where it was and springs to where it belongs.
  React.useLayoutEffect(() => {
    const now = el.current?.offsetTop ?? 0
    const was = top.current
    top.current = now
    if (was === null || was === now) return
    if (drag.current) follow()
    else {
      y.nudge(was - now)
      y.to(0)
    }
    if (held === "keys") handle.current?.focus({ preventScroll: true })
  })

  const move = (e: React.PointerEvent) => {
    if (!drag.current || !el.current || !list.current) return
    drag.current.y = e.clientY
    follow()
    // Change places once its middle passes the middle of a neighbor.
    const box = list.current.getBoundingClientRect()
    const middle = drag.current.y - drag.current.grip - box.top + el.current.offsetHeight / 2
    const rows = [...list.current.children] as HTMLElement[]
    const to = rows.findIndex((row, i) => (i < index ? middle < row.offsetTop + row.offsetHeight / 2 : i > index && middle > row.offsetTop + row.offsetHeight / 2 && !(rows[i + 1] && middle > rows[i + 1].offsetTop + rows[i + 1].offsetHeight / 2)))
    if (to >= 0) onPlace(to)
  }
  const release = () => {
    if (!drag.current) return
    drag.current = null
    y.to(0)
    onDrop()
  }
  return (
    <li
      ref={el}
      data-id={id}
      className={cn("relative flex items-center gap-2 border border-border bg-background py-2 pr-3 pl-1.5 text-sm", corner, held ? "z-10 border-primary/50" : "")}
    >
      <button
        ref={handle}
        type="button"
        disabled={disabled}
        aria-label={handleLabel}
        aria-pressed={held === "keys"}
        onPointerDown={(e) => {
          if (e.button !== 0 || held || !el.current) return
          e.currentTarget.setPointerCapture(e.pointerId)
          drag.current = { grip: e.clientY - el.current.getBoundingClientRect().top, y: e.clientY }
          onLift("pointer")
        }}
        onPointerMove={move}
        onPointerUp={release}
        onPointerCancel={release}
        onKeyDown={(e) => {
          if (e.key === " " || e.key === "Enter") {
            e.preventDefault()
            if (held) onDrop()
            else onLift("keys")
          } else if (held === "keys" && (e.key === "ArrowDown" || e.key === "ArrowUp")) {
            e.preventDefault()
            onPlace(index + (e.key === "ArrowDown" ? 1 : -1))
          } else if (held && e.key === "Escape") {
            e.preventDefault()
            e.stopPropagation()
            onDrop(true)
          }
        }}
        onBlur={() => {
          // Moving the row in the page can blur it for a moment.
          if (held === "keys") requestAnimationFrame(() => { if (document.activeElement !== handle.current) onDrop() })
        }}
        className={cn("grid h-8 w-7 shrink-0 cursor-grab touch-none place-items-center rounded-md text-muted-foreground outline-none hover:bg-muted hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring active:cursor-grabbing disabled:pointer-events-none disabled:opacity-40", held === "keys" && "bg-primary text-primary-foreground hover:bg-primary hover:text-primary-foreground")}
      >
        <svg viewBox="0 0 16 16" className="size-4" fill="currentColor" aria-hidden="true"><circle cx="6" cy="4" r="1.2" /><circle cx="10" cy="4" r="1.2" /><circle cx="6" cy="8" r="1.2" /><circle cx="10" cy="8" r="1.2" /><circle cx="6" cy="12" r="1.2" /><circle cx="10" cy="12" r="1.2" /></svg>
      </button>
      <div className="min-w-0 flex-1">{children}</div>
    </li>
  )
}
