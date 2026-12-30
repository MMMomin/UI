"use client"

import * as React from "react"
import { cn } from "@/lib/utils"
import { useShape, useSpring, type ShapeName } from "@/lib/feel"
import { useField } from "@/lib/field"
import { useOutsidePress, usePopup, type Align, type Side } from "@/lib/popup"

type SelectState = {
  value: string | undefined
  active: string | null
  setActive: (id: string | null) => void
  choose: (value: string) => void
}
const SelectContext = React.createContext<SelectState | null>(null)

type ItemLike = { value?: string; icon?: React.ReactNode; children?: React.ReactNode }

/** The words to show for a value, found by looking through the items. */
function labelOf(children: React.ReactNode, value: string): React.ReactNode {
  let found: React.ReactNode
  React.Children.forEach(children, (child) => {
    if (found !== undefined || !React.isValidElement<ItemLike>(child)) return
    if (child.type === SelectItem) {
      if (child.props.value === value)
        found = child.props.icon ? <span className="flex min-w-0 items-center gap-2.5"><span className="grid size-4 shrink-0 place-items-center">{child.props.icon}</span><span className="truncate">{child.props.children}</span></span> : child.props.children
    } else found = labelOf(child.props.children, value)
  })
  return found
}

const sizes = { sm: "h-8 px-2.5 text-xs", md: "h-10 px-3 text-sm", lg: "h-12 px-4 text-base" }

export type SelectProps = Omit<React.ComponentProps<"button">, "value" | "defaultValue" | "onChange"> & {
  value?: string
  defaultValue?: string
  onValueChange?: (value: string) => void
  /** Shown while nothing is chosen. */
  placeholder?: string
  /** Sent with a form under this name. */
  name?: string
  size?: keyof typeof sizes
  shape?: ShapeName
  side?: Side
  align?: Align
  /** SelectItem, SelectGroup and SelectSeparator. */
  children: React.ReactNode
}

export function Select({
  value,
  defaultValue,
  onValueChange,
  placeholder = "Select",
  name,
  size = "md",
  shape,
  side = "bottom",
  align = "start",
  disabled,
  className,
  children,
  onKeyDown,
  ...props
}: SelectProps) {
  const field = useField()
  const id = React.useId()
  const round = useShape(shape)
  const [inner, setInner] = React.useState(defaultValue)
  const [open, setOpen] = React.useState(false)
  const [active, setActive] = React.useState<string | null>(null)
  const current = value ?? inner
  const invalid = props["aria-invalid"] ?? field.invalid

  const button = React.useRef<HTMLButtonElement>(null)
  const popup = React.useRef<HTMLDivElement>(null)
  const bar = React.useRef<HTMLSpanElement>(null)
  const arrow = React.useRef<SVGSVGElement>(null)
  const typed = React.useRef({ text: "", at: 0 })
  const placed = React.useRef(false)
  const limit = React.useRef(Infinity)

  // Same focus ring as Input.
  const ring = useSpring(0, (v) => {
    if (button.current) button.current.style.outlineWidth = `${Math.max(0, v) * 3}px`
  }, 0.005)
  const turn = useSpring(0, (v) => {
    if (arrow.current) arrow.current.style.rotate = `${v * 180}deg`
  })
  React.useEffect(() => turn.to(open ? 1 : 0), [open, turn])

  // At least as wide as the button.
  React.useLayoutEffect(() => {
    if (open && popup.current && button.current) popup.current.style.minWidth = `${button.current.offsetWidth}px`
  }, [open])
  usePopup({ id, open, popupRef: popup, side, align })
  useOutsidePress(id, open, popup, () => setOpen(false))

  React.useEffect(() => {
    const form = button.current?.form
    const reset = () => setInner(defaultValue)
    form?.addEventListener("reset", reset)
    return () => form?.removeEventListener("reset", reset)
  }, [defaultValue])

  // One highlight for the whole list. Its edges are separate springs, so it stretches between options.
  const top = useSpring(0, (v) => bar.current?.style.setProperty("--top", `${Math.max(2, v)}px`), 0.05)
  const bottom = useSpring(0, (v) => bar.current?.style.setProperty("--bottom", `${Math.min(limit.current, v)}px`), 0.05)
  React.useLayoutEffect(() => {
    const item = open && active ? document.getElementById(active) : null
    if (!bar.current) return
    bar.current.toggleAttribute("data-on", !!item)
    if (!item) {
      placed.current = false
      return
    }
    const last = popup.current?.querySelector<HTMLElement>('[role="option"]:last-of-type') ?? item
    limit.current = Math.max(item.offsetTop + item.offsetHeight, last.offsetTop + last.offsetHeight) + 2
    const [a, b] = [item.offsetTop, item.offsetTop + item.offsetHeight]
    if (placed.current) {
      const down = a > top.target
      top.to(a, down ? 1.4 : 2.6)
      bottom.to(b, down ? 2.6 : 1.4)
    } else {
      top.jump(a)
      bottom.jump(b)
    }
    placed.current = true
    item.scrollIntoView({ block: "nearest" })
  }, [open, active, top, bottom])

  const options = () => [
    ...(popup.current?.querySelectorAll<HTMLElement>('[role="option"]:not([aria-disabled="true"])') ?? []),
  ]
  const show = (start: "chosen" | "first" | "last" = "chosen") => {
    const all = options()
    const chosen = all.find((option) => option.getAttribute("aria-selected") === "true")
    setActive((start === "last" ? all.at(-1) : start === "first" ? all[0] : (chosen ?? all[0]))?.id ?? null)
    setOpen(true)
  }
  const choose = (next: string) => {
    if (value === undefined) setInner(next)
    onValueChange?.(next)
    setOpen(false)
  }

  const keyDown = (e: React.KeyboardEvent<HTMLButtonElement>) => {
    onKeyDown?.(e)
    if (!open) {
      if (!["ArrowDown", "ArrowUp", "Enter", " "].includes(e.key)) return
      e.preventDefault()
      show()
      return
    }
    const all = options()
    const i = all.findIndex((option) => option.id === active)
    const next = {
      ArrowDown: all[Math.min(i + 1, all.length - 1)],
      ArrowUp: all[Math.max(i - 1, 0)],
      Home: all[0],
      End: all.at(-1),
    }[e.key]
    if (next) {
      e.preventDefault()
      setActive(next.id)
      return
    }
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault()
      const pick = all[i]?.dataset.value
      if (pick !== undefined) choose(pick)
      return
    }
    if (e.key === "Escape" || e.key === "Tab") {
      if (e.key === "Escape") {
        e.preventDefault()
        e.stopPropagation()
      }
      setOpen(false)
      return
    }
    // Typing jumps to the option that starts with those letters.
    if (e.key.length !== 1 || e.ctrlKey || e.metaKey || e.altKey) return
    const now = e.timeStamp
    typed.current = { text: (now - typed.current.at < 600 ? typed.current.text : "") + e.key.toLowerCase(), at: now }
    const order = typed.current.text.length === 1 ? [...all.slice(i + 1), ...all.slice(0, i + 1)] : all
    const match = order.find((option) => option.textContent?.trim().toLowerCase().startsWith(typed.current.text))
    if (match) setActive(match.id)
  }

  const label = current === undefined ? undefined : labelOf(children, current)

  return (
    <SelectContext.Provider value={{ value: current, active, setActive, choose }}>
      {name && <input type="hidden" name={name} value={current ?? ""} disabled={disabled} />}
      <button
        type="button"
        id={field.id}
        aria-describedby={field.describedBy}
        {...props}
        ref={button}
        role="combobox"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={`${id}-list`}
        aria-activedescendant={open && active ? active : undefined}
        aria-invalid={invalid}
        aria-required={field.required || undefined}
        data-anchor={id}
        disabled={disabled}
        onClick={() => (open ? setOpen(false) : show())}
        onKeyDown={keyDown}
        onKeyUp={(e) => { if (e.key === " ") e.preventDefault() }}
        onFocus={() => ring.to(1, 1.6)}
        onBlur={() => {
          ring.to(0, 2.5)
          setOpen(false)
        }}
        className={cn(
          "inline-flex w-full cursor-pointer items-center justify-between gap-3 border border-input bg-background text-left text-foreground outline-0 outline-solid outline-ring/30 transition-colors hover:border-foreground/40 focus:border-ring disabled:pointer-events-none disabled:opacity-50 aria-invalid:border-destructive aria-invalid:outline-destructive/25",
          sizes[size],
          size === "sm" ? round.small : round.medium,
          className
        )}
      >
        <span className={cn("truncate", label === undefined && "text-muted-foreground")}>{label ?? placeholder}</span>
        <svg ref={arrow} viewBox="0 0 16 16" className="size-4 shrink-0 text-muted-foreground" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M4 6l4 4 4-4" />
        </svg>
      </button>
      <div
        ref={popup}
        id={`${id}-list`}
        role="listbox"
        popover="manual"
        // Keeps focus on the button, which owns the keys.
        onMouseDown={(e) => e.preventDefault()}
        onPointerLeave={() => setActive(null)}
        className={cn(
          "inset-auto m-0 h-auto [&:not(:popover-open)]:hidden max-h-[min(20rem,calc(100dvh-1rem))] overflow-x-hidden overflow-y-auto border border-border bg-background p-1 text-foreground shadow-lg",
          round.card
        )}
      >
        <span
          ref={bar}
          aria-hidden="true"
          className={cn(
            "pointer-events-none absolute inset-x-1 top-0 h-[max(8px,calc(var(--bottom)-var(--top)))] translate-y-(--top) bg-muted opacity-0 transition-opacity duration-100 data-on:opacity-100",
            round.small
          )}
        />
        {children}
      </div>
    </SelectContext.Provider>
  )
}

export type SelectItemProps = Omit<React.ComponentProps<"div">, "value"> & {
  value: string
  disabled?: boolean
  /** Before the text, here and on the button once it is chosen. */
  icon?: React.ReactNode
  /** A smaller second line, only in the list. */
  description?: React.ReactNode
}

export function SelectItem({ value, disabled, icon, description, className, children, ...props }: SelectItemProps) {
  const select = React.useContext(SelectContext)
  if (!select) throw new Error("<SelectItem> must be used inside <Select>.")
  const id = React.useId()
  const chosen = select.value === value
  return (
    <div
      {...props}
      id={id}
      role="option"
      aria-selected={chosen}
      aria-disabled={disabled || undefined}
      data-value={value}
      onPointerMove={() => { if (!disabled && select.active !== id) select.setActive(id) }}
      onClick={() => { if (!disabled) select.choose(value) }}
      className={cn(
        "relative flex cursor-pointer items-center gap-2.5 px-2.5 py-1.5 text-sm select-none aria-disabled:cursor-default aria-disabled:opacity-45",
        className
      )}
    >
      {icon && <span className="grid size-4 shrink-0 place-items-center">{icon}</span>}
      <span className="flex-1">
        {children}
        {description && <span className="block text-xs text-muted-foreground">{description}</span>}
      </span>
      <svg viewBox="0 0 16 16" className={cn("size-4 shrink-0", !chosen && "invisible")} fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M3.75 8.5l2.75 2.75 5.75-6.25" />
      </svg>
    </div>
  )
}

/** A set of options under a small heading. */
export function SelectGroup({ label, children, ...props }: Omit<React.ComponentProps<"div">, "label"> & { label: string }) {
  const id = React.useId()
  return (
    <div {...props} role="group" aria-labelledby={id}>
      <div id={id} className="relative px-2.5 pt-2 pb-1 text-xs font-semibold text-muted-foreground">{label}</div>
      {children}
    </div>
  )
}

export function SelectSeparator({ className, ...props }: React.ComponentProps<"div">) {
  return <div {...props} role="separator" className={cn("relative -mx-1 my-1 h-px bg-border", className)} />
}
