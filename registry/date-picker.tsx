"use client"

import * as React from "react"
import { cn } from "@/lib/utils"
import { useShape, useSpring } from "@/lib/feel"
import { useField } from "@/lib/field"
import { findAnchor, useOutsidePress, usePopup, type Align } from "@/lib/popup"
import { Calendar, type CalendarOptions, type DateRange } from "@/components/ui/calendar"

type SharedProps = CalendarOptions & {
  placeholder?: string
  size?: "sm" | "md" | "lg"
  align?: Align
  disabled?: boolean
  /** Sends the date with a form as YYYY-MM-DD. A range is sent as two values. */
  name?: string
  /** How the date is written on the button. */
  format?: Intl.DateTimeFormatOptions
  clearLabel?: string
  /** Name of the list of ready choices, for screen readers. */
  presetsLabel?: string
  className?: string
  id?: string
  "aria-label"?: string
  "aria-invalid"?: boolean
}

const sizes = { sm: "h-8 px-2.5 text-xs", md: "h-10 px-3 text-sm", lg: "h-12 px-4 text-base" }

const two = (n: number) => String(n).padStart(2, "0")
const iso = (d: Date) => [d.getFullYear(), two(d.getMonth() + 1), two(d.getDate())].join("-")
const clock = (d: Date) => `${two(d.getHours())}:${two(d.getMinutes())}`

/** Ready choices beside the calendar. value can be a function, so "Today" is right when it is pressed. */
export type DatePreset<T> = { label: string; value: T | (() => T) }
const valueOf = <T,>(preset: DatePreset<T>) => (typeof preset.value === "function" ? (preset.value as () => T)() : preset.value)

function Shell({
  text,
  placeholder,
  size = "md",
  shape,
  align = "start",
  disabled,
  name,
  dates,
  clearable,
  clearLabel = "Clear",
  presetsLabel = "Quick choices",
  className,
  id,
  open,
  setOpen,
  onClear,
  presets,
  extra,
  withTime,
  children,
  ...props
}: Pick<SharedProps, "placeholder" | "size" | "shape" | "align" | "disabled" | "name" | "clearLabel" | "presetsLabel" | "className" | "id" | "aria-label" | "aria-invalid"> & {
  text: string
  dates: Date[]
  clearable: boolean
  open: boolean
  setOpen: (open: boolean) => void
  onClear: () => void
  presets?: { label: string; pick: () => void }[]
  /** Beside the clear button. */
  extra?: React.ReactNode
  withTime?: boolean
  children: React.ReactNode
}) {
  const anchor = React.useId()
  const field = useField()
  const round = useShape(shape)
  const popup = React.useRef<HTMLDivElement>(null)
  const button = React.useRef<HTMLButtonElement>(null)
  const invalid = props["aria-invalid"] ?? field.invalid
  const buttonId = id ?? field.id ?? `${anchor}-button`
  usePopup({ id: anchor, open, popupRef: popup, align })
  useOutsidePress(anchor, open, popup, () => setOpen(false))

  // Same focus ring as Input.
  const ring = useSpring(0, (v) => {
    if (button.current) button.current.style.outlineWidth = `${Math.max(0, v) * 3}px`
  }, 0.005)

  const close = () => {
    findAnchor(anchor)?.focus({ preventScroll: true })
    setOpen(false)
  }
  // The calendar stays until the popup has finished closing.
  const [shown, setShown] = React.useState(open)
  if (open && !shown) setShown(true)

  const wasOpen = React.useRef(false)
  React.useLayoutEffect(() => {
    if (!open && wasOpen.current && popup.current?.contains(document.activeElement)) button.current?.focus({ preventScroll: true })
    wasOpen.current = open
  }, [open])

  return (
    <>
      <button
        ref={button}
        type="button"
        id={buttonId}
        data-anchor={anchor}
        disabled={disabled}
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-controls={`${anchor}-popup`}
        aria-label={props["aria-label"] && `${props["aria-label"]}, ${text || placeholder}`}
        aria-labelledby={!props["aria-label"] && field.labelId ? `${field.labelId} ${anchor}-text` : undefined}
        aria-describedby={field.describedBy}
        aria-invalid={invalid || undefined}
        onClick={() => setOpen(!open)}
        onKeyDown={(e) => {
          if (e.key !== "ArrowDown") return
          e.preventDefault()
          setOpen(true)
        }}
        onFocus={() => ring.to(1, 1.6)}
        onBlur={() => ring.to(0, 2.5)}
        className={cn(
          "inline-flex w-full cursor-pointer items-center justify-between gap-3 border border-input bg-background text-left text-foreground outline-0 outline-solid outline-ring/30 transition-colors hover:border-foreground/40 focus:border-ring disabled:pointer-events-none disabled:opacity-50",
          sizes[size],
          size === "sm" ? round.small : round.medium,
          invalid && "border-destructive outline-destructive/25",
          className
        )}
      >
        <span id={`${anchor}-text`} className={cn("truncate", !text && "text-muted-foreground")}>{text || placeholder}</span>
        <svg viewBox="0 0 16 16" className="size-4 shrink-0 text-muted-foreground" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" aria-hidden="true">
          <rect x="2.25" y="3.25" width="11.5" height="10.5" rx="2" />
          <path d="M2.5 6.75h11M5.25 1.75v2.5M10.75 1.75v2.5" />
        </svg>
      </button>
      {name && dates.map((d, i) => <input key={i} type="hidden" name={name} value={withTime ? `${iso(d)}T${clock(d)}` : iso(d)} disabled={disabled} />)}
      <div
        ref={popup}
        id={`${anchor}-popup`}
        role="dialog"
        aria-label={placeholder}
        popover="manual"
        onToggle={(e) => { if (e.newState === "closed") setShown(false) }}
        onKeyDown={(e) => {
          if (e.key !== "Escape") return
          e.preventDefault()
          e.stopPropagation()
          close()
        }}
        onBlur={(e) => {
          const next = e.relatedTarget as Node | null
          if (open && next && !e.currentTarget.contains(next) && !button.current?.contains(next)) setOpen(false)
        }}
        className={cn("inset-auto m-0 h-auto [&:not(:popover-open)]:hidden max-h-[calc(100dvh-1rem)] max-w-[calc(100vw-1rem)] overflow-auto border border-border bg-background p-3 text-foreground shadow-lg outline-none", round.panel)}
      >
        {shown && (
          <div className={cn(presets && "flex flex-col gap-3 sm:flex-row")}>
            {presets && (
              <div role="group" aria-label={presetsLabel} className="flex shrink-0 gap-1 overflow-x-auto border-border max-sm:max-w-[252px] max-sm:border-b max-sm:pb-2 sm:flex-col sm:border-r sm:pr-2">
                {presets.map((preset) => (
                  <button
                    key={preset.label}
                    type="button"
                    onClick={preset.pick}
                    className={cn("cursor-pointer px-2.5 py-1.5 text-left text-[13px] font-medium whitespace-nowrap outline-none hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset", round.small)}
                  >
                    {preset.label}
                  </button>
                ))}
              </div>
            )}
            <div>{children}</div>
          </div>
        )}
        {(clearable || extra) && (
          <div className="mt-2 flex items-center justify-between gap-3 border-t border-border pt-2">
            <span>{extra}</span>
            <button
              type="button"
              onClick={() => { onClear(); close() }}
              className={cn(!clearable && "invisible", "cursor-pointer px-2.5 py-1 text-xs font-semibold outline-none hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring", round.small)}
            >
              {clearLabel}
            </button>
          </div>
        )}
      </div>
    </>
  )
}

/** Open state that can also close a moment later. Opening or closing by hand cancels that. */
function useOpen() {
  const [open, setOpen] = React.useState(false)
  const [wait, setWait] = React.useState(0)
  React.useEffect(() => {
    if (!wait) return
    const timer = setTimeout(() => {
      setOpen(false)
      setWait(0)
    }, wait)
    return () => clearTimeout(timer)
  }, [wait])
  const change = (next: boolean) => {
    setWait(0)
    setOpen(next)
  }
  return [open, change, setWait] as const
}

export function DatePicker({
  value,
  defaultValue = null,
  onValueChange,
  placeholder = "Pick a date",
  time = false,
  timeLabel = "Time",
  presets,
  format = time ? { dateStyle: "medium", timeStyle: "short" } : { dateStyle: "medium" },
  min,
  max,
  isDisabled,
  locale = "en-US",
  weekStartsOn,
  ...props
}: SharedProps & {
  value?: Date | null
  defaultValue?: Date | null
  onValueChange?: (value: Date | null) => void
  /** Adds a time field. The calendar then stays open after a day is picked. */
  time?: boolean
  timeLabel?: string
  presets?: DatePreset<Date>[]
}) {
  const [open, setOpen, closeIn] = useOpen()
  const [inner, setInner] = React.useState(defaultValue)
  const current = value === undefined ? inner : value
  const set = (next: Date | null) => {
    if (value === undefined) setInner(next)
    onValueChange?.(next)
  }
  return (
    <Shell
      {...props}
      placeholder={placeholder}
      text={current ? new Intl.DateTimeFormat(locale, format).format(current) : ""}
      dates={current ? [current] : []}
      clearable={!!current}
      open={open}
      setOpen={setOpen}
      onClear={() => set(null)}
      withTime={time}
      presets={presets?.map((preset) => ({
        label: preset.label,
        pick: () => {
          set(valueOf(preset))
          if (!time) closeIn(180)
        },
      }))}
      extra={
        time && (
          <label className="flex items-center gap-2 text-xs font-semibold">
            {timeLabel}
            <input
              type="time"
              disabled={!current}
              value={current ? clock(current) : ""}
              onChange={(e) => {
                if (!current || !e.target.value) return
                const [hours, minutes] = e.target.value.split(":").map(Number)
                set(new Date(current.getFullYear(), current.getMonth(), current.getDate(), hours, minutes))
              }}
              className="h-8 rounded-md border border-input bg-background px-2 text-sm font-normal tabular-nums outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-50 dark:scheme-dark"
            />
          </label>
        )
      }
    >
      <Calendar
        autoFocus
        {...{ min, max, isDisabled, locale, weekStartsOn, shape: props.shape }}
        value={current}
        onValueChange={(next) => {
          // A new day keeps the time. The first one starts at nine in the morning.
          if (time) return set(new Date(next.getFullYear(), next.getMonth(), next.getDate(), current?.getHours() ?? 9, current?.getMinutes() ?? 0))
          set(next)
          closeIn(180) // long enough to see where it landed
        }}
      />
    </Shell>
  )
}

const empty: DateRange = { from: null, to: null }

export function DateRangePicker({
  value,
  defaultValue = empty,
  onValueChange,
  placeholder = "Pick dates",
  presets,
  format = { dateStyle: "medium" },
  min,
  max,
  isDisabled,
  locale = "en-US",
  weekStartsOn,
  ...props
}: SharedProps & {
  value?: DateRange
  defaultValue?: DateRange
  onValueChange?: (value: DateRange) => void
  presets?: DatePreset<DateRange>[]
}) {
  const [open, setOpen, closeIn] = useOpen()
  const [inner, setInner] = React.useState(defaultValue)
  const current = value ?? inner
  const set = (next: DateRange) => {
    if (value === undefined) setInner(next)
    onValueChange?.(next)
  }
  const { from, to } = current
  const write = new Intl.DateTimeFormat(locale, format)
  return (
    <Shell
      {...props}
      placeholder={placeholder}
      text={from ? (to ? write.formatRange(from, to) : `${write.format(from)} –`) : ""}
      dates={from && to ? [from, to] : []}
      clearable={!!from}
      open={open}
      setOpen={setOpen}
      onClear={() => set(empty)}
      presets={presets?.map((preset) => ({
        label: preset.label,
        pick: () => {
          set(valueOf(preset))
          closeIn(260)
        },
      }))}
    >
      <Calendar
        autoFocus
        mode="range"
        {...{ min, max, isDisabled, locale, weekStartsOn, shape: props.shape }}
        value={current}
        onValueChange={(next) => {
          set(next)
          if (next.to) closeIn(260)
        }}
      />
    </Shell>
  )
}
