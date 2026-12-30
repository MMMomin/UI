"use client"

import * as React from "react"
import { cn } from "@/lib/utils"
import { useShape, useSpring, type ShapeName } from "@/lib/feel"

type Level = 2 | 3 | 4 | 5 | 6
type Look = { variant: "lines" | "cards"; corner: string; level: Level; indicator: "chevron" | "plus" }
type AccordionState = Look & { id: string; open: string[]; toggle: (value: string) => void }

const AccordionContext = React.createContext<AccordionState | null>(null)
const ItemContext = React.createContext<{ value: string; disabled: boolean; key: string } | null>(null)

function useItem() {
  const accordion = React.useContext(AccordionContext)
  const item = React.useContext(ItemContext)
  if (!accordion || !item) throw new Error("Accordion parts must be used inside <Accordion> and <AccordionItem>.")
  return { ...accordion, ...item, isOpen: accordion.open.includes(item.value) }
}

export function Accordion({
  value,
  defaultValue = [],
  onValueChange,
  multiple = false,
  keepOne = false,
  variant = "lines",
  level = 3,
  indicator = "chevron",
  shape,
  className,
  ...props
}: Omit<React.ComponentProps<"div">, "defaultValue"> & {
  /** The values of the open items. */
  value?: string[]
  defaultValue?: string[]
  onValueChange?: (value: string[]) => void
  /** Lets several items stay open. */
  multiple?: boolean
  /** Doesn't let the last open item close. */
  keepOne?: boolean
  variant?: "lines" | "cards"
  /** Where the titles sit in the page's outline. It doesn't change how they look. */
  level?: Level
  /** The sign at the end of each title. A plus turns into a minus. */
  indicator?: "chevron" | "plus"
  shape?: ShapeName
}) {
  const id = React.useId()
  const round = useShape(shape)
  const [inner, setInner] = React.useState(defaultValue)
  const open = value ?? inner
  const toggle = (item: string) => {
    const closing = open.includes(item)
    if (closing && keepOne && open.length === 1) return
    const next = closing ? open.filter((v) => v !== item) : multiple ? [...open, item] : [item]
    if (value === undefined) setInner(next)
    onValueChange?.(next)
  }
  return (
    <AccordionContext.Provider value={{ id, open, toggle, variant, level, indicator, corner: round.card }}>
      <div
        {...props}
        data-accordion=""
        className={cn("w-full", variant === "lines" ? "divide-y divide-border border-y border-border" : "grid gap-2", className)}
      />
    </AccordionContext.Provider>
  )
}

export function AccordionItem({
  value,
  disabled = false,
  className,
  ...props
}: React.ComponentProps<"div"> & { value: string; disabled?: boolean }) {
  const accordion = React.useContext(AccordionContext)
  // Its own id, because a value can be any text and ids can't hold spaces.
  const key = React.useId()
  return (
    <ItemContext.Provider value={{ value, disabled, key }}>
      <div
        {...props}
        className={cn(accordion?.variant === "cards" && ["border border-border bg-background", accordion.corner], className)}
      />
    </ItemContext.Provider>
  )
}

export function AccordionTrigger({
  icon,
  description,
  className,
  children,
  onClick,
  onKeyDown,
  ...props
}: React.ComponentProps<"button"> & {
  /** Before the title. */
  icon?: React.ReactNode
  /** A smaller line under the title. */
  description?: React.ReactNode
}) {
  const { key, isOpen, disabled, toggle, value, variant, level, indicator, corner } = useItem()
  const upright = React.useRef<SVGPathElement>(null)
  const Heading = `h${level}` as const
  const arrow = React.useRef<SVGSVGElement>(null)
  const [start] = React.useState(isOpen ? 1 : 0)
  const turn = useSpring(start, (v) => {
    if (arrow.current) arrow.current.style.rotate = `${v * 180}deg`
    if (upright.current) upright.current.style.scale = `1 ${Math.max(0, Math.min(1, 1 - v))}`
  })
  React.useEffect(() => turn.to(isOpen ? 1 : 0), [isOpen, turn])

  return (
    <Heading className="flex">
      <button
        type="button"
        {...props}
        id={`${key}-trigger`}
        data-accordion-trigger=""
        disabled={disabled}
        aria-expanded={isOpen}
        aria-controls={`${key}-content`}
        onClick={(e) => { onClick?.(e); if (!e.defaultPrevented) toggle(value) }}
        onKeyDown={(e) => {
          onKeyDown?.(e)
          const all = [...(e.currentTarget.closest("[data-accordion]")?.querySelectorAll<HTMLElement>("[data-accordion-trigger]:not(:disabled)") ?? [])]
          const i = all.indexOf(e.currentTarget)
          const next = { ArrowDown: all[i + 1] ?? all[0], ArrowUp: all.at(i - 1), Home: all[0], End: all.at(-1) }[e.key]
          if (!next) return
          e.preventDefault()
          next.focus()
        }}
        className={cn(
          "flex flex-1 cursor-pointer items-center justify-between gap-4 py-3.5 text-left text-[15px] font-semibold outline-none hover:text-primary focus-visible:ring-2 focus-visible:ring-ring disabled:pointer-events-none disabled:opacity-50",
          corner,
          variant === "cards" ? "px-4" : "px-1",
          className
        )}
      >
        {icon && <span className="grid shrink-0 place-items-center text-muted-foreground">{icon}</span>}
        <span className="min-w-0 flex-1">
          {children}
          {description && <span className="mt-0.5 block text-[13px] font-normal text-muted-foreground">{description}</span>}
        </span>
        <svg ref={arrow} style={{ rotate: `${start * 180}deg` }} viewBox="0 0 16 16" className="size-4 shrink-0 text-muted-foreground" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          {indicator === "plus" ? <><path d="M3.5 8h9" /><path ref={upright} style={{ scale: `1 ${1 - start}` }} className="origin-center" d="M8 3.5v9" /></> : <path d="M4 6l4 4 4-4" />}
        </svg>
      </button>
    </Heading>
  )
}

export function AccordionContent({ className, children, ...props }: React.ComponentProps<"div">) {
  const { key, isOpen, variant } = useItem()
  const outer = React.useRef<HTMLDivElement>(null)
  const inner = React.useRef<HTMLDivElement>(null)
  const [start] = React.useState(isOpen)

  // 0 = closed, 1 = the content's own height. At rest it goes back to automatic height.
  const room = useSpring(start ? 1 : 0, (v, velocity) => {
    if (!outer.current || !inner.current) return
    const resting = velocity === 0
    outer.current.style.height = resting && v === 1 ? "auto" : `${Math.max(0, v) * inner.current.offsetHeight}px`
    outer.current.style.visibility = resting && v === 0 ? "hidden" : "visible"
    inner.current.style.opacity = `${Math.max(0, Math.min(1, v * 1.4 - 0.2))}`
  })
  React.useEffect(() => room.to(isOpen ? 1 : 0, isOpen ? 1 : 1.6), [isOpen, room])

  return (
    <div
      ref={outer}
      {...props}
      id={`${key}-content`}
      role="region"
      aria-labelledby={`${key}-trigger`}
      style={{ height: start ? "auto" : 0, visibility: start ? "visible" : "hidden" }}
      className="overflow-hidden"
    >
      <div ref={inner} className={cn("pb-4 text-sm text-muted-foreground", variant === "cards" ? "px-4" : "px-1", className)}>
        {children}
      </div>
    </div>
  )
}
