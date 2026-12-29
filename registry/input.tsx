"use client"

import * as React from "react"
import { cn } from "@/lib/utils"
import { useShape, useSpring, type ShapeName } from "@/lib/feel"
import { FieldContext, useField } from "@/lib/field"
import { StatusIcon } from "@/components/ui/status-icon"

/** Label, hint and error for one control. It connects them for screen readers. */
export function Field({
  label,
  hint,
  error,
  required,
  optional,
  className,
  children,
}: {
  label: React.ReactNode
  hint?: React.ReactNode
  error?: React.ReactNode
  required?: boolean
  /** Text to show next to the label, for example "Optional". */
  optional?: string
  className?: string
  children: React.ReactNode
}) {
  const id = React.useId()
  const invalid = Boolean(error)
  const describedBy = [hint && `${id}-hint`, invalid && `${id}-error`].filter(Boolean).join(" ") || undefined

  // Keep the last message while its space closes.
  const [message, setMessage] = React.useState(error)
  if (error && error !== message) setMessage(error)

  const row = React.useRef<HTMLDivElement>(null)
  const text = React.useRef<HTMLParagraphElement>(null)
  const [start] = React.useState(invalid)
  const room = useSpring(start ? 1 : 0, (v, velocity) => {
    if (!row.current || !text.current) return
    const resting = velocity === 0
    // At rest the height is free again, so a message that wraps later isn't cut off.
    row.current.style.height = resting && v === 1 ? "auto" : `${Math.max(0, v) * text.current.offsetHeight}px`
    row.current.style.opacity = `${Math.max(0, Math.min(1, v))}`
    // Hidden once closed, so screen readers don't find the old message.
    row.current.style.visibility = resting && v === 0 ? "hidden" : "visible"
  })
  React.useLayoutEffect(() => {
    // Shown before it moves, so the new message is announced.
    if (invalid && row.current) row.current.style.visibility = "visible"
    room.to(invalid ? 1 : 0)
  }, [invalid, room])

  return (
    <div className={cn("grid w-full", className)}>
      <div className="mb-1.5 flex items-baseline justify-between gap-3">
        <label htmlFor={id} id={`${id}-label`} className="text-sm font-semibold">
          {label}
          {required && <span aria-hidden="true" className="ml-0.5 text-red-700 dark:text-red-400">*</span>}
        </label>
        {optional && <span className="text-xs text-muted-foreground">{optional}</span>}
      </div>
      <FieldContext.Provider value={{ id, labelId: `${id}-label`, describedBy, invalid, required }}>
        {children}
      </FieldContext.Provider>
      {hint && <p id={`${id}-hint`} className="mt-1.5 text-[13px] text-muted-foreground">{hint}</p>}
      <div ref={row} className="overflow-hidden" style={{ height: start ? "auto" : 0, visibility: start ? "visible" : "hidden" }}>
        <p ref={text} id={`${id}-error`} role="alert" className="pt-1.5 text-[13px] font-medium text-red-700 dark:text-red-400">
          {invalid || message ? message : null}
        </p>
      </div>
    </div>
  )
}

const sizes = {
  sm: "min-h-8 px-2.5 text-base sm:text-xs",
  md: "min-h-10 px-3 text-base sm:text-sm",
  lg: "min-h-12 px-4 text-base",
}

const surface =
  "flex w-full items-center gap-2 border border-input bg-background text-foreground outline-0 outline-solid outline-ring/30 transition-colors hover:border-foreground/40 focus-within:border-ring has-[:disabled]:pointer-events-none has-[:disabled]:opacity-50 has-[input:read-only]:bg-muted has-[[aria-invalid=true]]:border-destructive has-[[aria-invalid=true]]:outline-destructive/25"

/** The focus ring springs open, and turning invalid shakes the box once. */
function useSurface(invalid: boolean) {
  const box = React.useRef<HTMLSpanElement>(null)
  const ring = useSpring(0, (v) => {
    if (box.current) box.current.style.outlineWidth = `${Math.max(0, v) * 3}px`
  }, 0.005)
  const shake = useSpring(0, (v) => {
    if (box.current) box.current.style.translate = v ? `${v}px` : ""
  }, 0.05)
  const before = React.useRef(invalid)
  React.useEffect(() => {
    if (invalid && !before.current) {
      shake.kick(260)
      shake.to(0)
    }
    before.current = invalid
  }, [invalid, shake])
  return { box, focus: () => ring.to(1, 1.6), blur: () => ring.to(0, 2.5) }
}

export type InputProps = Omit<React.ComponentProps<"input">, "size"> & {
  size?: keyof typeof sizes
  /** Before the text: an icon or a prefix such as https:// */
  start?: React.ReactNode
  /** After the text: a unit, a counter or a small button. */
  end?: React.ReactNode
  status?: "idle" | "loading" | "success"
  /** Corners for this input only. Set them for all components on FeelProvider. */
  shape?: ShapeName
}

export function Input({
  size = "md",
  start,
  end,
  status = "idle",
  shape,
  className,
  onFocus,
  onBlur,
  ...props
}: InputProps) {
  const field = useField()
  const round = useShape(shape)
  const invalid = Boolean(props["aria-invalid"] ?? field.invalid)
  const { box, focus, blur } = useSurface(invalid)
  return (
    <span
      ref={box}
      onClick={(e) => {
        // Pressing the icon or prefix should land in the field too.
        if (!(e.target as HTMLElement).closest("button, a, input")) e.currentTarget.querySelector("input")?.focus()
      }}
      className={cn(surface, sizes[size], size === "sm" ? round.small : round.medium, className)}
    >
      {start && <span className="flex shrink-0 items-center text-muted-foreground">{start}</span>}
      <input
        type="text"
        id={field.id}
        required={field.required}
        {...props}
        aria-invalid={invalid || undefined}
        aria-busy={status === "loading" || undefined}
        aria-describedby={props["aria-describedby"] ?? field.describedBy}
        onFocus={(e) => { onFocus?.(e); focus() }}
        onBlur={(e) => { onBlur?.(e); blur() }}
        className="min-w-0 flex-1 bg-transparent outline-none placeholder:text-muted-foreground"
      />
      {status !== "idle" && (
        <StatusIcon key={status} status={status} className={cn("size-4", status === "success" ? "text-emerald-700 dark:text-emerald-400" : "text-muted-foreground")} />
      )}
      {end && <span className="flex shrink-0 items-center text-muted-foreground">{end}</span>}
    </span>
  )
}

/** Grows with its text. The height springs to each new line. */
export function Textarea({
  shape,
  rows = 3,
  className,
  onFocus,
  onBlur,
  onInput,
  ...props
}: React.ComponentProps<"textarea"> & { shape?: ShapeName }) {
  const field = useField()
  const round = useShape(shape)
  const invalid = Boolean(props["aria-invalid"] ?? field.invalid)
  const { box, focus, blur } = useSurface(invalid)
  const height = useSpring(0, (v) => {
    const area = box.current?.querySelector("textarea")
    if (area) area.style.height = `${v}px`
  }, 0.1)
  const fit = React.useCallback(() => {
    const area = box.current?.querySelector("textarea")
    if (!area) return
    const now = area.offsetHeight
    area.style.height = "auto"
    const next = area.scrollHeight
    area.style.height = `${now}px`
    if (next === height.target) return
    if (height.target === 0) height.jump(next)
    else height.to(next)
  }, [box, height])
  React.useLayoutEffect(fit, [fit, props.value])

  return (
    <span ref={box} className={cn(surface, "items-start px-3 text-base sm:text-sm", round.card, className)}>
      <textarea
        id={field.id}
        required={field.required}
        rows={rows}
        {...props}
        aria-invalid={invalid || undefined}
        aria-describedby={props["aria-describedby"] ?? field.describedBy}
        onInput={(e) => { onInput?.(e); fit() }}
        onFocus={(e) => { onFocus?.(e); focus() }}
        onBlur={(e) => { onBlur?.(e); blur() }}
        className="w-full resize-none overflow-hidden bg-transparent py-2.5 outline-none placeholder:text-muted-foreground"
      />
    </span>
  )
}
