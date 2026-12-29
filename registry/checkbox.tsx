"use client"

import * as React from "react"
import { cn } from "@/lib/utils"
import { shapes, useFeel, useShape, useSpring, type ShapeName } from "@/lib/feel"
import { useField } from "@/lib/field"

export type CheckboxProps = Omit<React.ComponentProps<"input">, "size" | "type" | "onChange"> & {
  checked?: boolean
  defaultChecked?: boolean
  /** Shows a dash, for a parent whose items are only partly chosen. */
  indeterminate?: boolean
  onCheckedChange?: (checked: boolean) => void
  size?: "sm" | "md"
  /** Corners for this checkbox only. Set them for all components on FeelProvider. */
  shape?: ShapeName
}

const CHECK = 14 // length of the check mark's path

export function Checkbox({
  checked,
  defaultChecked = false,
  indeterminate = false,
  onCheckedChange,
  size = "md",
  shape,
  className,
  onPointerDown,
  onPointerUp,
  onPointerLeave,
  ...props
}: CheckboxProps) {
  const field = useField()
  const round = useShape(shape)
  const { squash } = useFeel()
  const [inner, setInner] = React.useState(defaultChecked)
  const on = checked ?? inner
  const filled = on || indeterminate

  const input = React.useRef<HTMLInputElement>(null)
  const box = React.useRef<HTMLSpanElement>(null)
  const fill = React.useRef<HTMLSpanElement>(null)
  const check = React.useRef<SVGPathElement>(null)
  const dash = React.useRef<SVGPathElement>(null)

  React.useEffect(() => {
    if (input.current) input.current.indeterminate = indeterminate
  }, [indeterminate, on])

  React.useEffect(() => {
    const form = input.current?.form
    const reset = () => setInner(defaultChecked)
    form?.addEventListener("reset", reset)
    return () => form?.removeEventListener("reset", reset)
  }, [defaultChecked])

  const grow = useSpring(filled ? 1 : 0, (v) => {
    if (fill.current) fill.current.style.scale = `${Math.max(0, v)}`
  })
  const tick = useSpring(on && !indeterminate ? 1 : 0, (v) => {
    if (!check.current) return
    check.current.style.strokeDashoffset = `${CHECK * (1 - Math.max(0, Math.min(1, v)))}`
    check.current.style.opacity = v > 0.05 ? "1" : "0"
  })
  const line = useSpring(indeterminate ? 1 : 0, (v) => {
    if (dash.current) dash.current.style.scale = `${Math.max(0, v)} 1`
  })
  const press = useSpring(0, (v, _velocity, feel) => {
    if (box.current) box.current.style.scale = `${1 - v * (0.08 - 0.12 * feel.squash)} ${1 - v * (0.08 + 0.1 * feel.squash)}`
  })
  React.useEffect(() => {
    grow.to(filled ? 1 : 0, filled ? 1 : 2.5)
    tick.to(on && !indeterminate ? 1 : 0, 1.4)
    line.to(indeterminate ? 1 : 0, 1.4)
  }, [filled, on, indeterminate, grow, tick, line])

  const [start] = React.useState({ filled, on: on && !indeterminate, dash: indeterminate })
  // A round checkbox reads as a radio button, so "full" stops short of a circle.
  const corner = round === shapes.full ? "rounded-[7px]" : round.knob

  return (
    <span className={cn("relative inline-flex shrink-0 align-middle", size === "sm" ? "size-4" : "size-5", className)}>
      <input
        id={field.id}
        required={field.required}
        {...props}
        ref={input}
        type="checkbox"
        checked={on}
        aria-invalid={props["aria-invalid"] ?? field.invalid}
        aria-describedby={props["aria-describedby"] ?? field.describedBy}
        onChange={(e) => {
          if (checked === undefined) setInner(e.target.checked)
          onCheckedChange?.(e.target.checked)
        }}
        onPointerDown={(e) => { onPointerDown?.(e); press.kick(6 + 6 * squash); press.to(1, 2.2) }}
        onPointerUp={(e) => { onPointerUp?.(e); press.to(0) }}
        onPointerLeave={(e) => { onPointerLeave?.(e); press.to(0) }}
        className="peer absolute -inset-1.5 z-10 m-0 size-[calc(100%+0.75rem)] cursor-pointer opacity-0 disabled:pointer-events-none"
      />
      <span
        ref={box}
        aria-hidden="true"
        className={cn(
          "relative grid size-full place-items-center overflow-hidden border bg-background text-primary-foreground transition-colors peer-focus-visible:ring-2 peer-focus-visible:ring-ring peer-focus-visible:ring-offset-2 peer-focus-visible:ring-offset-background peer-disabled:opacity-50 peer-aria-invalid:border-destructive peer-aria-invalid:ring-2 peer-aria-invalid:ring-destructive/25",
          filled ? "border-primary" : "border-input peer-hover:border-foreground/50",
          corner
        )}
      >
        <span ref={fill} style={{ scale: start.filled ? 1 : 0 }} className={cn("absolute -inset-px bg-primary", corner)} />
        <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="2.25" strokeLinecap="round" strokeLinejoin="round" className="relative size-full">
          <path ref={check} d="M3.75 8.5l2.75 2.75 5.75-6.25" strokeDasharray={CHECK} style={{ strokeDashoffset: start.on ? 0 : CHECK, opacity: start.on ? 1 : 0 }} />
          <path ref={dash} d="M4.25 8h7.5" style={{ scale: start.dash ? "1 1" : "0 1", transformOrigin: "8px 8px" }} />
        </svg>
      </span>
    </span>
  )
}
