"use client"

import * as React from "react"
import { cn } from "@/lib/utils"
import { useShape, useSpring, type ShapeName } from "@/lib/feel"
import { useField } from "@/lib/field"

const sizes = { sm: "h-9 w-8 text-base", md: "h-11 w-10 text-lg", lg: "h-14 w-12 text-2xl" }

export type InputOTPProps = Omit<React.ComponentProps<"input">, "value" | "defaultValue" | "onChange" | "size" | "type"> & {
  /** How many characters the code has. */
  length?: number
  value?: string
  defaultValue?: string
  onValueChange?: (value: string) => void
  /** Runs once every box is filled. */
  onComplete?: (value: string) => void
  /** Puts a small gap after this many boxes. */
  split?: number
  /** Letters are turned into capitals. */
  characters?: "digits" | "letters-and-digits"
  /** Shows dots instead of the characters. */
  mask?: boolean
  /** Turns the boxes green, with a small wave. */
  success?: boolean
  size?: keyof typeof sizes
  shape?: ShapeName
}

/** One real input behind a row of boxes, so pasting and codes from text messages just work. */
export function InputOTP({
  length = 6,
  value,
  defaultValue = "",
  onValueChange,
  onComplete,
  split,
  characters = "digits",
  mask = false,
  success = false,
  size = "md",
  shape,
  disabled,
  className,
  onFocus,
  onBlur,
  ...props
}: InputOTPProps) {
  const field = useField()
  const round = useShape(shape)
  const invalid = props["aria-invalid"] ?? field.invalid
  const row = React.useRef<HTMLDivElement>(null)
  const input = React.useRef<HTMLInputElement>(null)
  const [inner, setInner] = React.useState(defaultValue)
  const [focused, setFocused] = React.useState(false)
  const current = (value ?? inner).slice(0, length)

  const shake = useSpring(0, (v) => {
    if (row.current) row.current.style.translate = v ? `${v}px` : ""
  }, 0.05)
  const bad = invalid === true || invalid === "true"
  React.useEffect(() => {
    if (!bad) return
    shake.kick(320)
    shake.to(0)
  }, [bad, shake])

  React.useEffect(() => {
    const form = input.current?.form
    const reset = () => setInner(defaultValue)
    form?.addEventListener("reset", reset)
    return () => form?.removeEventListener("reset", reset)
  }, [defaultValue])

  const change = (text: string) => {
    const next = text.toUpperCase().replace(characters === "digits" ? /\D/g : /[^A-Z0-9]/g, "").slice(0, length)
    if (next === current) return
    if (value === undefined) setInner(next)
    onValueChange?.(next)
    if (next.length === length) onComplete?.(next)
  }
  const toEnd = (el: HTMLInputElement) => el.setSelectionRange(el.value.length, el.value.length)

  return (
    <div ref={row} className={cn("relative inline-flex w-fit gap-2", disabled && "opacity-50", className)}>
      {Array.from({ length }, (_, i) => (
        <Cell
          key={i}
          i={i}
          char={current[i] ?? ""}
          mask={mask}
          success={success}
          active={focused && i === Math.min(current.length, length - 1)}
          caret={i === current.length}
          className={cn(
            sizes[size],
            round.medium === "rounded-full" ? "rounded-2xl" : round.medium,
            split && i > 0 && i % split === 0 && "ml-3",
            bad && "border-destructive outline-destructive/25"
          )}
        />
      ))}
      <input
        id={field.id}
        required={field.required}
        inputMode={characters === "digits" ? "numeric" : "text"}
        autoComplete="one-time-code"
        {...props}
        ref={input}
        type="text"
        disabled={disabled}
        aria-invalid={invalid}
        aria-describedby={props["aria-describedby"] ?? field.describedBy}
        value={current}
        onChange={(e) => change(e.target.value)}
        onSelect={(e) => toEnd(e.currentTarget)}
        onFocus={(e) => { onFocus?.(e); setFocused(true) }}
        onBlur={(e) => { onBlur?.(e); setFocused(false) }}
        className="absolute inset-0 size-full cursor-text bg-transparent text-base text-transparent caret-transparent opacity-0 outline-none disabled:cursor-default"
      />
    </div>
  )
}

type CellProps = { i: number; char: string; mask: boolean; success: boolean; active: boolean; caret: boolean; className?: string }

function Cell({ i, char, mask, success, active, caret, className }: CellProps) {
  const el = React.useRef<HTMLSpanElement>(null)
  const text = React.useRef<HTMLSpanElement>(null)
  const pop = useSpring(1, (v) => {
    if (text.current) text.current.style.scale = v === 1 ? "" : `${Math.max(0, v)}`
  })
  const ring = useSpring(0, (v) => {
    if (el.current) el.current.style.outlineWidth = `${Math.max(0, v) * 3}px`
  }, 0.005)
  const hop = useSpring(0, (v) => {
    if (el.current) el.current.style.translate = v ? `0 ${v}px` : ""
  }, 0.05)

  const last = React.useRef(char)
  React.useLayoutEffect(() => {
    if (char && char !== last.current) {
      pop.jump(0.4)
      pop.to(1)
    }
    last.current = char
  }, [char, pop])
  React.useEffect(() => ring.to(active ? 1 : 0, active ? 1.6 : 2.5), [active, ring])
  React.useEffect(() => {
    if (!success) return
    const wait = setTimeout(() => {
      hop.kick(-190)
      hop.to(0)
    }, i * 45)
    return () => clearTimeout(wait)
  }, [success, i, hop])

  return (
    <span
      ref={el}
      aria-hidden="true"
      className={cn(
        "grid place-items-center border border-input bg-background font-semibold text-foreground tabular-nums outline-0 outline-solid outline-ring/30 transition-colors",
        active && "border-ring",
        className,
        success && "border-emerald-600 bg-emerald-600/10 text-emerald-800 dark:text-emerald-300"
      )}
    >
      {char ? <span ref={text}>{mask ? "•" : char}</span> : active && caret && <span className="h-[1.1em] w-px animate-pulse bg-foreground motion-reduce:animate-none" />}
    </span>
  )
}
