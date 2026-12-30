"use client"

import * as React from "react"
import { cn } from "@/lib/utils"
import { useShape, useSpring, type ShapeName } from "@/lib/feel"
import { useField } from "@/lib/field"

const sizes = {
  sm: { box: "h-8 text-base sm:text-xs", step: "w-8" },
  md: { box: "h-10 text-base sm:text-sm", step: "w-10" },
  lg: { box: "h-12 text-base", step: "w-12" },
}

export type NumberInputProps = Omit<
  React.ComponentProps<"input">,
  "value" | "defaultValue" | "onChange" | "size" | "type" | "min" | "max" | "step"
> & {
  /** null means empty. */
  value?: number | null
  defaultValue?: number | null
  onValueChange?: (value: number | null) => void
  min?: number
  max?: number
  /** How much one press changes. Its decimals set how many are kept. */
  step?: number
  /** How it is written while nobody types, for example { style: "currency", currency: "USD" }. */
  format?: Intl.NumberFormatOptions
  /** Language for the format, for example "de-DE". */
  locale?: string
  /** Buttons on both sides, or two small ones stacked at the end. */
  controls?: "sides" | "stacked"
  size?: keyof typeof sizes
  shape?: ShapeName
  /** Names of the two buttons, for screen readers. */
  labels?: { decrease: string; increase: string }
}

export function NumberInput({
  value,
  defaultValue = null,
  onValueChange,
  min,
  max,
  step = 1,
  format,
  locale = "en-US",
  controls = "sides",
  size = "md",
  shape,
  labels = { decrease: "Decrease", increase: "Increase" },
  name,
  disabled,
  className,
  onBlur,
  onKeyDown,
  ...props
}: NumberInputProps) {
  const field = useField()
  const round = useShape(shape)
  const [inner, setInner] = React.useState(defaultValue)
  const [draft, setDraft] = React.useState<string | null>(null)
  const [typing, setTyping] = React.useState(false)
  const current = value !== undefined ? value : inner
  const invalid = props["aria-invalid"] ?? field.invalid

  const box = React.useRef<HTMLDivElement>(null)
  const input = React.useRef<HTMLInputElement>(null)
  // What the next press starts from, even when presses come faster than renders.
  const latest = React.useRef(current)
  React.useEffect(() => {
    latest.current = current
  }, [current])

  const ring = useSpring(0, (v) => {
    if (box.current) box.current.style.outlineWidth = `${Math.max(0, v) * 3}px`
  }, 0.005)
  const shake = useSpring(0, (v) => {
    if (box.current) box.current.style.translate = v ? `${v}px` : ""
  }, 0.05)
  const roll = useSpring(0, (v) => {
    if (!input.current) return
    input.current.style.translate = v ? `0 ${v}px` : ""
    input.current.style.opacity = `${1 - Math.min(0.6, Math.abs(v) / 14)}`
  }, 0.05)

  const decimals = (String(step).split(".")[1] ?? "").length
  const fit = (n: number) => Number(Math.min(max ?? Infinity, Math.max(min ?? -Infinity, n)).toFixed(decimals))
  const set = (next: number | null) => {
    latest.current = next
    if (value === undefined) setInner(next)
    onValueChange?.(next)
  }

  /** Reads what was typed. Returns the number it settled on. */
  const commit = () => {
    if (draft === null) return latest.current
    setDraft(null)
    const text = draft.trim().replace(",", ".")
    const typed = text === "" ? null : Number(text)
    if (typed !== null && !Number.isFinite(typed)) {
      shake.kick(260)
      shake.to(0)
      return latest.current
    }
    const next = typed === null ? null : fit(typed)
    if (next !== latest.current) set(next)
    return next
  }

  /** One press of a button or an arrow key. Returns false at a limit. */
  const bump = (direction: 1 | -1, times = 1) => {
    const from = commit()
    const next = from === null ? fit(min ?? 0) : fit(from + direction * step * times)
    if (next === from) {
      shake.kick(direction * 260)
      shake.to(0)
      return false
    }
    set(next)
    // The new number rolls in from the side it came from.
    roll.jump(direction * 9)
    roll.to(0)
    return true
  }

  const written = current === null ? "" : format ? new Intl.NumberFormat(locale, format).format(current) : String(current)
  const stacked = controls === "stacked"

  const atMin = current !== null && min !== undefined && current <= min
  const atMax = current !== null && max !== undefined && current >= max

  return (
    <div
      ref={box}
      className={cn(
        "flex w-full items-stretch overflow-hidden border border-input bg-background text-foreground outline-0 outline-solid outline-ring/30 transition-colors hover:border-foreground/40 focus-within:border-ring has-[input:disabled]:pointer-events-none has-[input:disabled]:opacity-50 has-[[aria-invalid=true]]:border-destructive has-[[aria-invalid=true]]:outline-destructive/25",
        sizes[size].box,
        size === "sm" ? round.small : round.medium,
        className
      )}
    >
      {/* A form gets the plain number, not "$1,200". */}
      {format && name && <input type="hidden" name={name} value={current ?? ""} disabled={disabled} />}
      {!stacked && (
        <Step label={labels.decrease} off={atMin || !!disabled} onStep={() => bump(-1)} className={cn("border-r", sizes[size].step)}>
          <path d="M4 8h8" />
        </Step>
      )}
      <input
        id={field.id}
        required={field.required}
        {...props}
        name={format ? undefined : name}
        ref={input}
        type="text"
        role="spinbutton"
        inputMode={decimals || (min ?? -1) < 0 ? "decimal" : "numeric"}
        autoComplete="off"
        disabled={disabled}
        aria-valuenow={current ?? undefined}
        aria-valuetext={format ? written : undefined}
        aria-valuemin={min}
        aria-valuemax={max}
        aria-invalid={invalid}
        aria-describedby={props["aria-describedby"] ?? field.describedBy}
        value={draft ?? (typing && current !== null ? String(current) : written)}
        onChange={(e) => setDraft(e.target.value)}
        onFocus={(e) => { props.onFocus?.(e); setTyping(true); ring.to(1, 1.6) }}
        onBlur={(e) => { onBlur?.(e); setTyping(false); ring.to(0, 2.5); commit() }}
        onKeyDown={(e) => {
          onKeyDown?.(e)
          const move = { ArrowUp: 1, ArrowDown: -1, PageUp: 10, PageDown: -10 }[e.key]
          if (move) {
            e.preventDefault()
            bump(move > 0 ? 1 : -1, Math.abs(move) * (e.shiftKey ? 10 : 1))
          } else if (e.key === "Home" && min !== undefined) {
            e.preventDefault()
            commit()
            set(min)
          } else if (e.key === "End" && max !== undefined) {
            e.preventDefault()
            commit()
            set(max)
          } else if (e.key === "Enter") commit()
        }}
        className={cn("w-full min-w-0 flex-1 bg-transparent tabular-nums outline-none placeholder:text-muted-foreground", stacked ? "px-3 text-left" : "px-2 text-center")}
      />
      {stacked ? (
        <span className="grid w-8 shrink-0 grid-rows-2 border-l border-input">
          <Step label={labels.increase} off={atMax || !!disabled} onStep={() => bump(1)} className="min-h-0 border-b">
            <path d="M4.5 9.75L8 6.25l3.5 3.5" />
          </Step>
          <Step label={labels.decrease} off={atMin || !!disabled} onStep={() => bump(-1)} className="min-h-0">
            <path d="M4.5 6.25L8 9.75l3.5-3.5" />
          </Step>
        </span>
      ) : (
        <Step label={labels.increase} off={atMax || !!disabled} onStep={() => bump(1)} className={cn("border-l", sizes[size].step)}>
          <path d="M4 8h8M8 4v8" />
        </Step>
      )}
    </div>
  )
}

type StepProps = { label: string; off: boolean; onStep: () => boolean; className?: string; children: React.ReactNode }

/** A plus or minus button. Hold it down to keep going. */
function Step({ label, off, onStep, className, children }: StepProps) {
  const icon = React.useRef<SVGSVGElement>(null)
  const [held, setHeld] = React.useState(false)
  const press = useSpring(0, (v, _velocity, feel) => {
    if (icon.current) icon.current.style.scale = `${1 - v * (0.18 + 0.12 * feel.squash)}`
  })
  const step = React.useRef(onStep)
  React.useEffect(() => {
    step.current = onStep
  })
  React.useEffect(() => {
    if (!held) return
    let repeat = 0
    const wait = setTimeout(() => {
      repeat = window.setInterval(() => {
        if (!step.current()) clearInterval(repeat)
      }, 60)
    }, 400)
    return () => {
      clearTimeout(wait)
      clearInterval(repeat)
    }
  }, [held])
  const release = () => {
    setHeld(false)
    press.to(0)
  }

  return (
    <button
      type="button"
      tabIndex={-1}
      aria-label={label}
      aria-disabled={off || undefined}
      // Keeps the cursor in the field.
      onMouseDown={(e) => e.preventDefault()}
      onPointerDown={(e) => {
        if (e.button !== 0) return
        press.to(1, 2.2)
        if (onStep()) setHeld(true)
      }}
      onPointerUp={release}
      onPointerLeave={release}
      onPointerCancel={release}
      // Screen readers press without a pointer.
      onClick={(e) => { if (e.detail === 0) onStep() }}
      className={cn(
        "grid shrink-0 cursor-pointer touch-manipulation place-items-center border-input text-muted-foreground transition-colors select-none hover:bg-muted hover:text-foreground aria-disabled:opacity-40",
        className
      )}
    >
      <svg ref={icon} viewBox="0 0 16 16" className="size-4" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        {children}
      </svg>
    </button>
  )
}
