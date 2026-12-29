"use client"

import * as React from "react"
import { cn } from "@/lib/utils"
import { useFeel, useSpring } from "@/lib/feel"
import { useField } from "@/lib/field"

type GroupState = {
  name: string
  value: string | undefined
  select: (value: string) => void
  disabled: boolean
  required?: boolean
  invalid?: boolean
  size: "sm" | "md"
}
const GroupContext = React.createContext<GroupState | null>(null)

export type RadioGroupProps = Omit<React.ComponentProps<"div">, "onChange" | "defaultValue"> & {
  value?: string
  defaultValue?: string
  onValueChange?: (value: string) => void
  /** Sent with a form under this name. */
  name?: string
  disabled?: boolean
  required?: boolean
  orientation?: "vertical" | "horizontal"
  size?: "sm" | "md"
}

export function RadioGroup({
  value,
  defaultValue,
  onValueChange,
  name,
  disabled = false,
  required,
  orientation = "vertical",
  size = "md",
  className,
  ...props
}: RadioGroupProps) {
  const field = useField()
  const auto = React.useId()
  const el = React.useRef<HTMLDivElement>(null)
  const [inner, setInner] = React.useState(defaultValue)
  const invalid = (props["aria-invalid"] ?? field.invalid) === true || props["aria-invalid"] === "true"

  React.useEffect(() => {
    const form = el.current?.closest("form")
    const reset = () => setInner(defaultValue)
    form?.addEventListener("reset", reset)
    return () => form?.removeEventListener("reset", reset)
  }, [defaultValue])

  const select = (next: string) => {
    if (value === undefined) setInner(next)
    onValueChange?.(next)
  }

  return (
    <GroupContext.Provider
      value={{ name: name ?? auto, value: value ?? inner, select, disabled, required: required ?? field.required, invalid, size }}
    >
      <div
        aria-labelledby={field.labelId}
        aria-describedby={field.describedBy}
        {...props}
        ref={el}
        role="radiogroup"
        aria-invalid={invalid || undefined}
        aria-required={(required ?? field.required) || undefined}
        aria-orientation={orientation}
        className={cn("flex", orientation === "vertical" ? "flex-col gap-3" : "flex-wrap gap-x-6 gap-y-3", className)}
      />
    </GroupContext.Provider>
  )
}

export type RadioGroupItemProps = Omit<
  React.ComponentProps<"input">,
  "type" | "size" | "checked" | "defaultChecked" | "name" | "value" | "onChange"
> & { value: string }

/** One choice. Put it inside a label, next to its words. */
export function RadioGroupItem({
  value,
  disabled,
  className,
  onPointerDown,
  onPointerUp,
  onPointerLeave,
  ...props
}: RadioGroupItemProps) {
  const group = React.useContext(GroupContext)
  if (!group) throw new Error("<RadioGroupItem> must be used inside <RadioGroup>.")
  const { squash } = useFeel()
  const on = group.value === value
  const ring = React.useRef<HTMLSpanElement>(null)
  const dot = React.useRef<HTMLSpanElement>(null)

  const grow = useSpring(on ? 1 : 0, (v) => {
    if (dot.current) dot.current.style.scale = `${Math.max(0, v)}`
  })
  const press = useSpring(0, (v, _velocity, feel) => {
    if (ring.current) ring.current.style.scale = `${1 - v * (0.08 - 0.12 * feel.squash)} ${1 - v * (0.08 + 0.1 * feel.squash)}`
  })
  React.useEffect(() => grow.to(on ? 1 : 0, on ? 1 : 2.5), [on, grow])
  const [start] = React.useState(on)

  return (
    <span className={cn("relative inline-flex shrink-0", group.size === "sm" ? "size-4" : "size-5", className)}>
      <input
        {...props}
        type="radio"
        name={group.name}
        value={value}
        checked={on}
        disabled={disabled || group.disabled}
        required={group.required}
        onChange={() => group.select(value)}
        onPointerDown={(e) => { onPointerDown?.(e); press.kick(6 + 6 * squash); press.to(1, 2.2) }}
        onPointerUp={(e) => { onPointerUp?.(e); press.to(0) }}
        onPointerLeave={(e) => { onPointerLeave?.(e); press.to(0) }}
        className="peer absolute -inset-1.5 z-10 m-0 size-[calc(100%+0.75rem)] cursor-pointer opacity-0 disabled:pointer-events-none"
      />
      <span
        ref={ring}
        aria-hidden="true"
        className={cn(
          "grid size-full place-items-center rounded-full border bg-background transition-colors peer-focus-visible:ring-2 peer-focus-visible:ring-ring peer-focus-visible:ring-offset-2 peer-focus-visible:ring-offset-background peer-disabled:opacity-50",
          on ? "border-primary" : "border-input peer-hover:border-foreground/50",
          group.invalid && "border-destructive ring-2 ring-destructive/25"
        )}
      >
        <span ref={dot} style={{ scale: start ? 1 : 0 }} className="size-1/2 rounded-full bg-primary" />
      </span>
    </span>
  )
}
