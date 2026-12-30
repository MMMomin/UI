"use client"

import * as React from "react"
import { cn } from "@/lib/utils"
import { useSpring } from "@/lib/feel"
import { useField } from "@/lib/field"

const sizes = { sm: "size-5", md: "size-7", lg: "size-9" }
const star = "M8 1.6l1.95 4.02 4.4.62-3.2 3.09.77 4.4L8 11.64l-3.92 2.09.77-4.4-3.2-3.09 4.4-.62z"

type Shared = {
  max?: number
  size?: keyof typeof sizes
  /** Another picture instead of a star. An svg that uses currentColor. */
  icon?: React.ReactNode
  className?: string
}

export type RatingProps = Shared & {
  value?: number
  defaultValue?: number
  onValueChange?: (value: number) => void
  /** Sent with a form. */
  name?: string
  disabled?: boolean
  "aria-label"?: string
  /** What each star is called. */
  starLabel?: (n: number) => string
}

const Star = ({ icon }: { icon?: React.ReactNode }) =>
  icon ?? <svg viewBox="0 0 16 16" className="size-full" fill="currentColor" stroke="currentColor" strokeWidth="1" strokeLinejoin="round" aria-hidden="true"><path d={star} /></svg>

const lit = "text-amber-500 dark:text-amber-400"
const dim = "text-input"

/** Pick a number of stars. Pressing the same star again clears it. */
export function Rating({
  value,
  defaultValue = 0,
  onValueChange,
  max = 5,
  size = "md",
  icon,
  name,
  disabled,
  starLabel = (n) => `${n} ${n === 1 ? "star" : "stars"}`,
  className,
  "aria-label": label,
}: RatingProps) {
  const own = React.useId()
  const field = useField()
  const [inner, setInner] = React.useState(defaultValue)
  const [over, setOver] = React.useState(0)
  const now = value ?? inner
  const set = (next: number) => {
    if (value === undefined) setInner(next)
    onValueChange?.(next)
  }
  return (
    <div
      role="radiogroup"
      aria-label={label}
      aria-labelledby={label ? undefined : field.labelId}
      aria-describedby={field.describedBy}
      onPointerLeave={() => setOver(0)}
      className={cn("inline-flex", disabled && "pointer-events-none opacity-50", className)}
    >
      {Array.from({ length: max }, (_, i) => i + 1).map((n) => (
        <label
          key={n}
          onPointerEnter={(e) => { if (e.pointerType === "mouse") setOver(n) }}
          className="group/star relative cursor-pointer p-0.5"
        >
          <input
            type="radio"
            name={name ?? own}
            value={n}
            checked={now === n}
            disabled={disabled}
            aria-label={starLabel(n)}
            onChange={() => set(n)}
            onClick={() => { if (now === n) set(0) }}
            className="peer absolute inset-0 cursor-pointer opacity-0"
          />
          <Shine on={n <= (over || now)} chosen={n <= now} delay={(n - 1) * 34} className={sizes[size]}>
            <Star icon={icon} />
          </Shine>
          <span aria-hidden="true" className="pointer-events-none absolute inset-0 rounded-md peer-focus-visible:ring-2 peer-focus-visible:ring-ring" />
        </label>
      ))}
    </div>
  )
}

/** Each star hops as it lights up, one just after the other. */
function Shine({ on, chosen, delay, className, children }: { on: boolean; chosen: boolean; delay: number; className: string; children: React.ReactNode }) {
  const el = React.useRef<HTMLSpanElement>(null)
  const hop = useSpring(1, (v, velocity, feel) => {
    if (!el.current) return
    const lean = Math.max(-0.2, Math.min(0.2, velocity * 0.02)) * feel.squash
    el.current.style.scale = `${v - lean} ${v + lean}`
  })
  const was = React.useRef(chosen)
  React.useEffect(() => {
    const before = was.current
    was.current = chosen
    if (!chosen || before) return
    const timer = setTimeout(() => {
      hop.jump(0.55)
      hop.to(1)
    }, delay)
    return () => clearTimeout(timer)
  }, [chosen, delay, hop])
  React.useEffect(() => hop.to(on && !chosen ? 1.12 : 1), [on, chosen, hop])
  return <span ref={el} className={cn("pointer-events-none block transition-colors duration-150", on ? lit : dim, className)}>{children}</span>
}

/** Shows an average, such as 4.3. It can't be changed. */
export function RatingValue({ value, max = 5, size = "sm", icon, label = `${value} out of ${max} stars`, className }: Shared & { value: number; label?: string }) {
  const row = (color: string) => (
    <span className={cn("flex w-max gap-0.5", color)}>
      {Array.from({ length: max }, (_, i) => <span key={i} className={cn("block", sizes[size])}><Star icon={icon} /></span>)}
    </span>
  )
  return (
    <span role="img" aria-label={label} className={cn("relative inline-block", className)}>
      {row(dim)}
      <span style={{ width: `${(Math.max(0, Math.min(max, value)) / max) * 100}%` }} className="absolute inset-y-0 left-0 overflow-hidden">{row(lit)}</span>
    </span>
  )
}
