"use client"

import * as React from "react"
import { cn } from "@/lib/utils"
import { useFeel, useShape, useSpring, type ShapeName } from "@/lib/feel"

const sizes = {
  sm: "h-8 min-w-8 px-2 text-xs",
  md: "h-10 min-w-10 px-3 text-sm",
  lg: "h-12 min-w-12 px-4 text-base",
}

type Look = {
  size?: keyof typeof sizes
  /** Outline draws a border around each button, or around the whole group. */
  variant?: "ghost" | "outline"
  shape?: ShapeName
}

export type ToggleProps = Omit<React.ComponentProps<"button">, "onChange"> &
  Look & {
    pressed?: boolean
    defaultPressed?: boolean
    onPressedChange?: (pressed: boolean) => void
  }

/** A button that stays pressed, such as Bold. */
export function Toggle({
  pressed,
  defaultPressed = false,
  onPressedChange,
  size = "md",
  variant = "ghost",
  shape,
  className,
  children,
  onClick,
  onPointerDown,
  onPointerUp,
  onPointerLeave,
  ...props
}: ToggleProps) {
  const round = useShape(shape)
  const { squash } = useFeel()
  const [inner, setInner] = React.useState(defaultPressed)
  const on = pressed ?? inner
  const el = React.useRef<HTMLButtonElement>(null)
  const fill = React.useRef<HTMLSpanElement>(null)

  const grow = useSpring(on ? 1 : 0, (v) => {
    if (!fill.current) return
    fill.current.style.scale = `${0.6 + 0.4 * v}`
    fill.current.style.opacity = `${Math.max(0, Math.min(1, v * 1.6))}`
  })
  const press = useSpring(0, (v, _velocity, feel) => {
    if (el.current) el.current.style.scale = `${1 - v * (0.05 - 0.08 * feel.squash)} ${1 - v * (0.05 + 0.08 * feel.squash)}`
  })
  React.useEffect(() => grow.to(on ? 1 : 0, on ? 1 : 2.5), [on, grow])
  const [start] = React.useState(on)
  const corner = size === "sm" ? round.small : round.medium

  return (
    <button
      type="button"
      {...props}
      ref={el}
      aria-pressed={on}
      onClick={(e) => {
        onClick?.(e)
        if (e.defaultPrevented) return
        if (pressed === undefined) setInner(!on)
        onPressedChange?.(!on)
      }}
      onPointerDown={(e) => { onPointerDown?.(e); press.kick(5 + 5 * squash); press.to(1, 2.2) }}
      onPointerUp={(e) => { onPointerUp?.(e); press.to(0) }}
      onPointerLeave={(e) => { onPointerLeave?.(e); press.to(0) }}
      className={cn(
        "relative inline-grid shrink-0 cursor-pointer touch-manipulation place-items-center font-medium text-muted-foreground outline-none transition-colors select-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background disabled:pointer-events-none disabled:opacity-50 aria-pressed:text-[color-mix(in_oklab,var(--primary)_75%,var(--foreground))]",
        variant === "outline" && "border border-input aria-pressed:border-primary/40",
        sizes[size],
        corner,
        className
      )}
    >
      <span
        ref={fill}
        aria-hidden="true"
        style={{ scale: start ? 1 : 0.6, opacity: start ? 1 : 0 }}
        className={cn("absolute inset-0 bg-primary/12", corner)}
      />
      <span className="relative flex items-center gap-2 [&_svg]:size-4 [&_svg]:shrink-0">{children}</span>
    </button>
  )
}

type GroupState = Look & { list: string[]; toggle: (value: string) => void; disabled?: boolean }
const GroupContext = React.createContext<GroupState | null>(null)

type GroupBase = Omit<React.ComponentProps<"div">, "onChange" | "defaultValue"> &
  Look & {
    disabled?: boolean
    /** One choice must stay pressed. Only for type="single". */
    required?: boolean
  }
export type ToggleGroupProps = GroupBase &
  (
    | { type?: "single"; value?: string | null; defaultValue?: string | null; onValueChange?: (value: string | null) => void }
    | { type: "multiple"; value?: string[]; defaultValue?: string[]; onValueChange?: (value: string[]) => void }
  )

const asList = (value: string | string[] | null | undefined) => (Array.isArray(value) ? value : value ? [value] : [])

/** Toggles that belong together. Press one at a time, or several. */
export function ToggleGroup(all: ToggleGroupProps) {
  const { type = "single", value, defaultValue, onValueChange, required, disabled, size, variant = "ghost", shape, className, onKeyDown, ...props } = all
  const round = useShape(shape)
  const [inner, setInner] = React.useState(() => asList(defaultValue))
  const list = value !== undefined ? asList(value) : inner

  const toggle = (item: string) => {
    const has = list.includes(item)
    if (type === "single" && has && required) return
    const next = type === "multiple" ? (has ? list.filter((v) => v !== item) : [...list, item]) : has ? [] : [item]
    if (value === undefined) setInner(next)
    if (all.type === "multiple") all.onValueChange?.(next)
    else (onValueChange as ((value: string | null) => void) | undefined)?.(next[0] ?? null)
  }

  return (
    <GroupContext.Provider value={{ list, toggle, size, variant: "ghost", shape, disabled }}>
      <div
        {...props}
        role="group"
        onKeyDown={(e) => {
          onKeyDown?.(e)
          const buttons = [...e.currentTarget.querySelectorAll<HTMLElement>("button:not(:disabled)")]
          const i = buttons.indexOf(document.activeElement as HTMLElement)
          const next = {
            ArrowRight: buttons[i + 1] ?? buttons[0],
            ArrowDown: buttons[i + 1] ?? buttons[0],
            ArrowLeft: buttons.at(i - 1),
            ArrowUp: buttons.at(i - 1),
            Home: buttons[0],
            End: buttons.at(-1),
          }[e.key]
          if (i < 0 || !next) return
          e.preventDefault()
          next.focus()
        }}
        className={cn(
          "inline-flex items-center gap-0.5",
          variant === "outline" && ["border border-input p-0.5", round.medium === "rounded-full" ? "rounded-full" : round.panel],
          className
        )}
      />
    </GroupContext.Provider>
  )
}

export function ToggleGroupItem({ value, ...props }: Omit<ToggleProps, "pressed" | "defaultPressed" | "onPressedChange" | "value"> & { value: string }) {
  const group = React.useContext(GroupContext)
  if (!group) throw new Error("<ToggleGroupItem> must be used inside <ToggleGroup>.")
  return (
    <Toggle
      size={group.size}
      variant={group.variant}
      shape={group.shape}
      disabled={group.disabled}
      {...props}
      pressed={group.list.includes(value)}
      onPressedChange={() => group.toggle(value)}
    />
  )
}
