"use client"

import * as React from "react"
import { cn } from "@/lib/utils"
import { useShape, useSpring, type ShapeName } from "@/lib/feel"
import { useField } from "@/lib/field"
import { findAnchor, useOutsidePress, usePopup, type Align } from "@/lib/popup"

const two = (n: number) => String(n).padStart(2, "0")
const ROW = 32

export type TimePickerProps = {
  /** 24-hour time, such as "14:30". An empty string means nothing is picked. */
  value?: string
  defaultValue?: string
  onValueChange?: (time: string) => void
  /** Minutes between two choices. */
  step?: number
  /** AM and PM, or 24 hours. */
  hour12?: boolean
  placeholder?: string
  /** Sent with a form as HH:MM. */
  name?: string
  disabled?: boolean
  align?: Align
  shape?: ShapeName
  className?: string
  id?: string
  "aria-label"?: string
  labels?: { hour: string; minute: string; half: string; am: string; pm: string }
}

const words = { hour: "Hour", minute: "Minute", half: "AM or PM", am: "AM", pm: "PM" }

/** Two or three short lists that open under a field. */
export function TimePicker({
  value,
  defaultValue = "",
  onValueChange,
  step = 5,
  hour12 = true,
  placeholder = "Pick a time",
  name,
  disabled,
  align = "start",
  shape,
  className,
  id,
  labels = words,
  "aria-label": label,
}: TimePickerProps) {
  const own = React.useId()
  const field = useField()
  const round = useShape(shape)
  const [inner, setInner] = React.useState(defaultValue)
  const time = value ?? inner
  const [open, setOpen] = React.useState(false)
  const popup = React.useRef<HTMLDivElement>(null)
  usePopup({ id: own, open, popupRef: popup, align })
  useOutsidePress(own, open, popup, () => setOpen(false))

  const picked = /^\d{1,2}:\d{2}$/.test(time)
  const [h, m] = picked ? time.split(":").map(Number) : [9, 0]
  const set = (hour: number, minute: number) => {
    const next = `${two(hour)}:${two(minute)}`
    if (value === undefined) setInner(next)
    onValueChange?.(next)
  }
  const text = !picked ? "" : hour12 ? `${h % 12 || 12}:${two(m)} ${h < 12 ? labels.am : labels.pm}` : time

  const hours = hour12 ? [12, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11] : Array.from({ length: 24 }, (_, i) => i)
  const minutes = Array.from({ length: Math.ceil(60 / step) }, (_, i) => i * step)
  if (!minutes.includes(m)) minutes.push(m)
  minutes.sort((a, b) => a - b)

  const was = React.useRef(false)
  React.useLayoutEffect(() => {
    if (open && !was.current) popup.current?.querySelector<HTMLElement>('[role="listbox"]')?.focus({ preventScroll: true })
    if (!open && was.current && popup.current?.contains(document.activeElement)) findAnchor(own)?.focus({ preventScroll: true })
    was.current = open
  }, [open, own])

  return (
    <>
      <button
        type="button"
        id={id ?? field.id}
        data-anchor={own}
        disabled={disabled}
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-controls={`${own}-popup`}
        aria-label={label && `${label}, ${text || placeholder}`}
        aria-labelledby={!label && field.labelId ? `${field.labelId} ${own}-text` : undefined}
        aria-describedby={field.describedBy}
        aria-invalid={field.invalid || undefined}
        onClick={() => setOpen(!open)}
        onKeyDown={(e) => {
          if (e.key !== "ArrowDown") return
          e.preventDefault()
          setOpen(true)
        }}
        className={cn(
          "inline-flex h-10 w-full cursor-pointer items-center justify-between gap-3 border border-input bg-background px-3 text-left text-sm tabular-nums outline-none transition-colors hover:border-foreground/40 focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/30 disabled:pointer-events-none disabled:opacity-50",
          round.medium,
          field.invalid && "border-destructive",
          className
        )}
      >
        <span id={`${own}-text`} className={cn(!text && "text-muted-foreground")}>{text || placeholder}</span>
        <svg viewBox="0 0 16 16" className="size-4 shrink-0 text-muted-foreground" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><circle cx="8" cy="8" r="6" /><path d="M8 4.75V8l2.25 1.5" /></svg>
      </button>
      {name && picked && <input type="hidden" name={name} value={`${two(h)}:${two(m)}`} disabled={disabled} />}
      <div
        ref={popup}
        id={`${own}-popup`}
        role="dialog"
        aria-label={label ?? placeholder}
        popover="manual"
        onKeyDown={(e) => {
          if (e.key === "Escape" || e.key === "Enter") {
            e.preventDefault()
            e.stopPropagation()
            if (e.key === "Enter" && !picked) set(h, m)
            setOpen(false)
          }
          if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
            const lists = [...e.currentTarget.querySelectorAll<HTMLElement>('[role="listbox"]')]
            const next = lists[lists.indexOf(document.activeElement as HTMLElement) + (e.key === "ArrowRight" ? 1 : -1)]
            if (next) {
              e.preventDefault()
              next.focus({ preventScroll: true })
            }
          }
        }}
        onBlur={(e) => {
          const next = e.relatedTarget as Node | null
          if (open && next && !e.currentTarget.contains(next) && !findAnchor(own)?.contains(next)) setOpen(false)
        }}
        className={cn("inset-auto m-0 h-auto border border-border bg-background p-2 text-foreground shadow-lg outline-none [&:not(:popover-open)]:hidden", round.card)}
      >
        <div className="flex gap-1">
          <Column label={labels.hour} open={open} corner={round.small} items={hours.map((n) => ({ value: n, label: hour12 ? String(n) : two(n) }))} value={hour12 ? h % 12 || 12 : h}
            onPick={(n) => set(hour12 ? (n % 12) + (h >= 12 ? 12 : 0) : n, m)} chosen={picked} />
          <Column label={labels.minute} open={open} corner={round.small} items={minutes.map((n) => ({ value: n, label: two(n) }))} value={m} onPick={(n) => set(h, n)} chosen={picked} />
          {hour12 && <Column label={labels.half} open={open} corner={round.small} items={[{ value: 0, label: labels.am }, { value: 12, label: labels.pm }]} value={h < 12 ? 0 : 12} onPick={(n) => set((h % 12) + n, m)} chosen={picked} />}
        </div>
      </div>
    </>
  )
}

type ColumnProps = { label: string; open: boolean; corner: string; items: { value: number; label: string }[]; value: number; chosen: boolean; onPick: (value: number) => void }

/** One list. The highlight springs from choice to choice. */
function Column({ label, open, corner, items, value, chosen, onPick }: ColumnProps) {
  const id = React.useId()
  const list = React.useRef<HTMLDivElement>(null)
  const pill = React.useRef<HTMLSpanElement>(null)
  const index = Math.max(0, items.findIndex((item) => item.value === value))
  const y = useSpring(index * ROW, (v, velocity, feel) => {
    if (!pill.current) return
    const stretch = Math.min(0.3, Math.abs(velocity) / 5000) * feel.squash
    pill.current.style.transform = `translateY(${v}px) scale(${1 - stretch * 0.4}, ${1 + stretch})`
  }, 0.05)
  React.useEffect(() => y.to(index * ROW), [index, y])
  const smooth = React.useRef(false)
  // After the popup is on screen, because a hidden list can't scroll.
  React.useEffect(() => {
    const box = list.current
    if (!box || !open) {
      smooth.current = false
      return
    }
    box.scrollTo({ top: index * ROW - (box.clientHeight - ROW) / 2, behavior: smooth.current ? "smooth" : "instant" })
    smooth.current = true
  }, [index, open])
  return (
    <div
      ref={list}
      role="listbox"
      tabIndex={0}
      aria-label={label}
      aria-activedescendant={`${id}-${index}`}
      onKeyDown={(e) => {
        const next = { ArrowDown: index + 1, ArrowUp: index - 1, Home: 0, End: items.length - 1 }[e.key]
        if (next === undefined) return
        e.preventDefault()
        onPick(items[(next + items.length) % items.length].value)
      }}
      className={cn("relative h-48 w-14 overflow-y-auto overscroll-contain outline-none [scrollbar-width:none] focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset", corner)}
    >
      <span ref={pill} aria-hidden="true" style={{ height: ROW, transform: `translateY(${index * ROW}px)` }} className={cn("absolute inset-x-0 top-0 transition-opacity", chosen ? "bg-primary" : "bg-muted", corner)} />
      {items.map((item, i) => (
        <div
          key={item.value}
          id={`${id}-${i}`}
          role="option"
          aria-selected={chosen && i === index}
          onClick={() => onPick(item.value)}
          style={{ height: ROW }}
          className={cn("relative grid cursor-pointer place-items-center text-sm tabular-nums transition-colors select-none", i === index && chosen ? "font-semibold text-primary-foreground" : "hover:text-primary")}
        >
          {item.label}
        </div>
      ))}
    </div>
  )
}
