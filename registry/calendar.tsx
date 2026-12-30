"use client"

import * as React from "react"
import { cn } from "@/lib/utils"
import { prefersReducedMotion, useShape, useSpring, type ShapeName } from "@/lib/feel"

export type DateRange = { from: Date | null; to: Date | null }

export type CalendarOptions = {
  min?: Date
  max?: Date
  /** Return true for days that can't be chosen. */
  isDisabled?: (date: Date) => boolean
  /** Language for month and day names, for example "en-GB" or "zh-CN". */
  locale?: string
  /** 0 is Sunday, 1 is Monday. */
  weekStartsOn?: 0 | 1 | 2 | 3 | 4 | 5 | 6
  shape?: ShapeName
}

export type CalendarProps = CalendarOptions & {
  className?: string
  /** Moves focus to the chosen day when it appears. */
  autoFocus?: boolean
} & (
    | { mode?: "single"; value?: Date | null; defaultValue?: Date | null; onValueChange?: (value: Date) => void }
    | { mode: "range"; value?: DateRange; defaultValue?: DateRange; onValueChange?: (value: DateRange) => void }
  )

const CELL = 36
const noChange = () => () => {}
const noon = (y: number, m: number, d: number) => new Date(y, m, d)
const day = (d: Date) => noon(d.getFullYear(), d.getMonth(), d.getDate())
const addDays = (d: Date, n: number) => noon(d.getFullYear(), d.getMonth(), d.getDate() + n)
const addMonths = (d: Date, n: number) => {
  const last = noon(d.getFullYear(), d.getMonth() + n + 1, 0).getDate()
  return noon(d.getFullYear(), d.getMonth() + n, Math.min(d.getDate(), last))
}
const sameDay = (a?: Date | null, b?: Date | null) => !!a && !!b && +day(a) === +day(b)
const monthIndex = (d: Date) => d.getFullYear() * 12 + d.getMonth()
const stamp = (d: Date) => `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`

const Chevron = ({ back }: { back?: boolean }) => (
  <svg viewBox="0 0 16 16" className="size-4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d={back ? "M10 4L6 8l4 4" : "M6 4l4 4-4 4"} />
  </svg>
)

export function Calendar(props: CalendarProps) {
  const { min, max, isDisabled, locale = "en-US", weekStartsOn = 0, shape, className, autoFocus } = props
  const round = useShape(shape)
  const range = props.mode === "range"
  const [inner, setInner] = React.useState<Date | DateRange | null>(props.defaultValue ?? null)
  const value = props.value === undefined ? inner : props.value
  const from = range ? ((value as DateRange | null)?.from ?? null) : (value as Date | null)
  const to = range ? ((value as DateRange | null)?.to ?? null) : null

  // Empty on the server, so the page it sends matches what the browser draws first.
  const today = React.useSyncExternalStore(noChange, () => stamp(new Date()), () => "")
  const inside = (d: Date) => (min && d < day(min) ? day(min) : max && d > day(max) ? day(max) : d)
  const [cursor, setCursor] = React.useState(() => inside(day(from ?? new Date())))
  const [direction, setDirection] = React.useState(0)
  // The heading zooms out: from days to months, and from months to years.
  const [view, setView] = React.useState<"days" | "months" | "years">("days")
  const [hover, setHover] = React.useState<Date | null>(null)

  // When the value is changed from outside, show its month.
  const chosen = from ? stamp(from) : ""
  const [seen, setSeen] = React.useState(chosen)
  if (chosen !== seen) {
    setSeen(chosen)
    if (from && !sameDay(from, cursor)) {
      setDirection(Math.sign(monthIndex(from) - monthIndex(cursor)))
      setCursor(day(from))
    }
  }

  const off = (d: Date) => (!!min && d < day(min)) || (!!max && d > day(max)) || !!isDisabled?.(d)
  const decade = Math.floor(cursor.getFullYear() / 12) * 12
  // One step is a month, a year, or a page of twelve years.
  const canGo = (n: number) => {
    if (view === "years") return n < 0 ? !min || decade - 1 >= min.getFullYear() : !max || decade + 12 <= max.getFullYear()
    if (view === "months") {
      const year = cursor.getFullYear() + n
      return n < 0 ? !min || year >= min.getFullYear() : !max || year <= max.getFullYear()
    }
    const target = monthIndex(cursor) + n
    return (!min || target >= monthIndex(min) || n > 0) && (!max || target <= monthIndex(max) || n < 0)
  }
  const go = (next: Date) => {
    setDirection(Math.sign(monthIndex(next) - monthIndex(cursor)))
    setCursor(next)
  }

  const pick = (d: Date) => {
    if (off(d)) return
    go(d)
    if (props.mode === "range") {
      const next = !from || to || d < from ? { from: d, to: null } : { from, to: d }
      if (props.value === undefined) setInner(next)
      props.onValueChange?.(next)
    } else {
      if (props.value === undefined) setInner(d)
      props.onValueChange?.(d)
    }
  }

  // After a key moves the day, focus follows it, also into the next month.
  const root = React.useRef<HTMLDivElement>(null)
  const follow = React.useRef(!!autoFocus)
  React.useEffect(() => {
    if (!follow.current) return
    follow.current = false
    root.current?.querySelector<HTMLElement>(`[data-day="${stamp(cursor)}"]`)?.focus({ preventScroll: true })
  }, [cursor])

  const onKeyDown = (e: React.KeyboardEvent) => {
    const column = (cursor.getDay() - weekStartsOn + 7) % 7
    const next = {
      ArrowLeft: addDays(cursor, -1),
      ArrowRight: addDays(cursor, 1),
      ArrowUp: addDays(cursor, -7),
      ArrowDown: addDays(cursor, 7),
      Home: addDays(cursor, -column),
      End: addDays(cursor, 6 - column),
      PageUp: addMonths(cursor, e.shiftKey ? -12 : -1),
      PageDown: addMonths(cursor, e.shiftKey ? 12 : 1),
    }[e.key]
    if (!next) return
    e.preventDefault()
    const target = inside(next)
    if (sameDay(target, cursor)) return
    follow.current = true
    go(target)
  }

  const year = cursor.getFullYear()
  const first = noon(year, cursor.getMonth(), 1)
  const lead = (first.getDay() - weekStartsOn + 7) % 7
  const count = noon(year, cursor.getMonth() + 1, 0).getDate()
  const weeks = Array.from({ length: 6 }, (_, w) =>
    Array.from({ length: 7 }, (_, c) => {
      const n = w * 7 + c - lead + 1
      return n < 1 || n > count ? null : noon(year, cursor.getMonth(), n)
    })
  )
  const text = (options: Intl.DateTimeFormatOptions, d: Date) => new Intl.DateTimeFormat(locale, options).format(d)
  const weekday = (c: number, style: "short" | "long") => text({ weekday: style }, noon(2023, 0, 1 + weekStartsOn + c)) // 1 January 2023 was a Sunday

  const end = to ?? (from && hover && hover > from ? hover : null)
  const slot = !range && from && monthIndex(from) === monthIndex(cursor) ? lead + from.getDate() - 1 : -1
  const arrow = cn(
    "grid size-8 cursor-pointer place-items-center text-muted-foreground outline-none hover:bg-muted hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring disabled:pointer-events-none disabled:opacity-30",
    round.small
  )
  const jump = { days: 1, months: 12, years: 144 }[view]
  const page = { days: "month", months: "year", years: "years" }[view]
  const title = {
    days: text({ month: "long", year: "numeric" }, cursor),
    months: text({ year: "numeric" }, cursor),
    years: `${decade} – ${decade + 11}`,
  }[view]
  const cell = (chosen: boolean) =>
    cn(
      "cursor-pointer tabular-nums outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:pointer-events-none disabled:opacity-30",
      chosen ? "bg-primary font-semibold text-primary-foreground" : "hover:bg-muted",
      round.small
    )

  return (
    <div ref={root} className={cn("w-[252px] text-sm select-none", className)}>
      <div className="mb-2 flex items-center justify-between">
        <button type="button" aria-label={`Previous ${page}`} disabled={!canGo(-1)} onClick={() => go(inside(addMonths(cursor, -jump)))} className={arrow}>
          <Chevron back />
        </button>
        <button
          type="button"
          aria-expanded={view !== "days"}
          onClick={() => setView(view === "days" ? "months" : view === "months" ? "years" : "days")}
          className={cn("flex cursor-pointer items-center gap-1 px-2.5 py-1 font-semibold outline-none hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring", round.small)}
        >
          <span aria-live="polite">{title}</span>
          <svg viewBox="0 0 16 16" className={cn("size-3.5 text-muted-foreground transition-transform", view === "years" && "rotate-180")} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M4 6l4 4 4-4" />
          </svg>
        </button>
        <button type="button" aria-label={`Next ${page}`} disabled={!canGo(1)} onClick={() => go(inside(addMonths(cursor, jump)))} className={arrow}>
          <Chevron />
        </button>
      </div>

      {view === "years" ? (
        <Slide key={`years-${decade}`} direction={direction} className="grid h-60 grid-cols-3 gap-1">
          {Array.from({ length: 12 }, (_, i) => {
            const target = addMonths(cursor, (decade + i - year) * 12)
            const closed = (!!min && decade + i < min.getFullYear()) || (!!max && decade + i > max.getFullYear())
            const chosen = from?.getFullYear() === decade + i
            return (
              <button key={i} type="button" disabled={closed} aria-pressed={chosen} onClick={() => { go(inside(target)); setView("months") }} className={cell(chosen)}>
                {decade + i}
              </button>
            )
          })}
        </Slide>
      ) : view === "months" ? (
        <Slide key={`months-${year}`} direction={direction} className="grid h-60 grid-cols-3 gap-1">
          {Array.from({ length: 12 }, (_, m) => {
            const target = addMonths(cursor, m - cursor.getMonth())
            const closed = (!!min && monthIndex(target) < monthIndex(min)) || (!!max && monthIndex(target) > monthIndex(max))
            const chosen = !!from && monthIndex(target) === monthIndex(from)
            return (
              <button
                key={m}
                type="button"
                disabled={closed}
                aria-pressed={chosen}
                onClick={() => { go(inside(target)); setView("days") }}
                className={cell(chosen)}
              >
                {text({ month: "short" }, target)}
              </button>
            )
          })}
        </Slide>
      ) : (
        <Slide key={monthIndex(cursor)} direction={direction}>
          <table role="grid" aria-label={text({ month: "long", year: "numeric" }, cursor)} onKeyDown={onKeyDown} onPointerLeave={() => setHover(null)} className="border-collapse">
            <thead>
              <tr>
                {weeks[0].map((_, c) => (
                  <th key={c} scope="col" abbr={weekday(c, "long")} className="h-6 w-9 p-0 text-xs font-medium text-muted-foreground">{weekday(c, "short")}</th>
                ))}
              </tr>
            </thead>
            <tbody className="relative">
              {weeks.map((week, w) => (
                <tr key={w}>
                  {week.map((d, c) => {
                    if (!d) return <td key={c} className="relative size-9 p-0">{w === 0 && c === 0 && <Marker slot={slot} corner={round.small} />}</td>
                    const isStart = sameDay(d, from)
                    const isEnd = range && sameDay(d, end)
                    const between = range && !!from && !!end && d >= from && d <= end && !sameDay(from, end)
                    const solid = isStart || (isEnd && !!to)
                    return (
                      <td
                        key={c}
                        aria-selected={range ? between || isStart : isStart}
                        className={cn("relative size-9 p-0", between && "bg-primary/12", between && isStart && round.small, between && isStart && "rounded-r-none", between && isEnd && round.small, between && isEnd && "rounded-l-none")}
                      >
                        {w === 0 && c === 0 && <Marker slot={slot} corner={round.small} />}
                        <button
                          type="button"
                          data-day={stamp(d)}
                          tabIndex={sameDay(d, cursor) ? 0 : -1}
                          aria-label={text({ dateStyle: "full" }, d)}
                          aria-current={stamp(d) === today ? "date" : undefined}
                          aria-disabled={off(d) || undefined}
                          onClick={() => pick(d)}
                          onPointerEnter={() => range && from && !to && setHover(d)}
                          onFocus={() => range && from && !to && setHover(d)}
                          className={cn(
                            "relative grid size-9 cursor-pointer place-items-center tabular-nums outline-none focus-visible:ring-2 focus-visible:ring-ring",
                            round.small,
                            solid ? "font-semibold text-primary-foreground" : off(d) ? "cursor-not-allowed text-muted-foreground line-through opacity-50" : "hover:bg-foreground/8",
                            solid && range && "bg-primary",
                            stamp(d) === today && "after:absolute after:bottom-1 after:size-1 after:rounded-full after:bg-current"
                          )}
                        >
                          {d.getDate()}
                        </button>
                      </td>
                    )
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </Slide>
      )}
    </div>
  )
}

/** New months slide in from the side you moved toward. */
function Slide({ direction, className, children }: { direction: number; className?: string; children: React.ReactNode }) {
  const el = React.useRef<HTMLDivElement>(null)
  const x = useSpring(0, (v) => {
    if (el.current) el.current.style.transform = v ? `translateX(${v}px)` : ""
  }, 0.05)
  React.useLayoutEffect(() => {
    if (prefersReducedMotion()) return
    el.current?.animate([{ opacity: 0 }, { opacity: 1 }], 140)
    if (!direction) return
    x.jump(direction * 26)
    x.to(0)
  }, [direction, x])
  return <div ref={el} className={className}>{children}</div>
}

/** The chosen day's background. It travels to the next day you pick. */
function Marker({ slot, corner }: { slot: number; corner: string }) {
  const el = React.useRef<HTMLSpanElement>(null)
  const draw = (name: string) => (v: number, velocity: number, feel: { squash: number }) => {
    const stretch = Math.min(0.35, Math.abs(velocity) / 1600) * feel.squash
    el.current?.style.setProperty(`--${name}`, `${v}px`)
    el.current?.style.setProperty(`--s${name}`, `${1 + stretch}`)
  }
  const x = useSpring(0, draw("x"), 0.05)
  const y = useSpring(0, draw("y"), 0.05)
  const pop = useSpring(0, (v) => {
    if (el.current) el.current.style.scale = `${Math.max(0, v)}`
  })
  const before = React.useRef(-1)
  const mounted = React.useRef(false)
  React.useLayoutEffect(() => {
    const [left, top] = [(slot % 7) * CELL, Math.floor(slot / 7) * CELL]
    if (slot >= 0 && before.current >= 0) {
      x.to(left)
      y.to(top)
    } else if (slot >= 0) {
      x.jump(left)
      y.jump(top)
      if (mounted.current) pop.to(1)
      else pop.jump(1)
    } else pop.jump(0)
    before.current = slot
    mounted.current = true
  }, [slot, x, y, pop])
  return (
    <span
      ref={el}
      aria-hidden="true"
      style={{ transform: "translate(var(--x, 0), var(--y, 0)) scale(var(--sx, 1), var(--sy, 1))", scale: 0 }}
      className={cn("pointer-events-none absolute top-0 left-0 size-9 bg-primary", corner)}
    />
  )
}
