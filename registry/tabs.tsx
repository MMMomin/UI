"use client"

import * as React from "react"
import { cn } from "@/lib/utils"
import { prefersReducedMotion, shapes, useFeel, useShape, useSpring, type ShapeName } from "@/lib/feel"

type TabsState = {
  id: string
  value: string
  direction: number
  select: (value: string, direction: number) => void
}
const TabsContext = React.createContext<TabsState | null>(null)
function useTabs() {
  const context = React.useContext(TabsContext)
  if (!context) throw new Error("Tabs parts must be used inside <Tabs>.")
  return context
}

export function Tabs({
  value,
  defaultValue = "",
  onValueChange,
  className,
  ...props
}: React.ComponentProps<"div"> & {
  value?: string
  defaultValue?: string
  onValueChange?: (value: string) => void
}) {
  const id = React.useId()
  const [inner, setInner] = React.useState(defaultValue)
  const [direction, setDirection] = React.useState(0)
  const current = value ?? inner
  const select = (next: string, dir: number) => {
    if (next === current) return
    setDirection(dir)
    if (value === undefined) setInner(next)
    onValueChange?.(next)
  }
  return (
    <TabsContext.Provider value={{ id, value: current, direction, select }}>
      <div {...props} className={cn("flex flex-col gap-3", className)} />
    </TabsContext.Provider>
  )
}

type ListStyle = {
  variant: "pill" | "underline"
  size: "sm" | "md"
  orientation: "horizontal" | "vertical"
  corner: string
}
const ListContext = React.createContext<ListStyle>({ variant: "pill", size: "md", orientation: "horizontal", corner: shapes.rounded.small })

export function TabsList({
  variant = "pill",
  size = "md",
  orientation = "horizontal",
  shape,
  className,
  children,
  ...props
}: React.ComponentProps<"div"> & Partial<Omit<ListStyle, "corner">> & { shape?: ShapeName }) {
  const { value } = useTabs()
  const vertical = orientation === "vertical"
  const { squash } = useFeel()
  // A tall column of tabs can't be a capsule, so it takes the card corners instead.
  const round = useShape(shape)
  const corner = vertical ? (round === shapes.full ? "rounded-[18px]" : round.small) : round.small
  const list = React.useRef<HTMLDivElement>(null)
  const pill = React.useRef<HTMLSpanElement>(null)

  // The pill's two edges are separate springs: the front leaves first, the back catches up.
  // Neither may leave the track, so at the ends the pill squeezes against the wall.
  const width = React.useRef(Infinity)
  const edge = (name: string) => (x: number) =>
    pill.current?.style.setProperty(name, `${Math.max(1, Math.min(width.current - 1, x))}px`)
  const left = useSpring(0, edge("--l"), 0.05)
  const right = useSpring(0, edge("--r"), 0.05)

  const settled = React.useRef(false)
  React.useLayoutEffect(() => {
    const place = (animate: boolean) => {
      const tab = list.current?.querySelector<HTMLElement>('[aria-selected="true"]')
      if (!tab || !list.current) return
      const track = list.current
      width.current = vertical ? track.scrollHeight : track.scrollWidth
      const l = vertical ? tab.offsetTop : tab.offsetLeft
      const r = l + (vertical ? tab.offsetHeight : tab.offsetWidth)
      // Bring a tab that is scrolled out of sight back into the strip.
      if (!vertical && track.scrollWidth > track.clientWidth) {
        track.scrollTo({
          left: (l + r - track.clientWidth) / 2,
          behavior: animate && !prefersReducedMotion() ? "smooth" : "auto",
        })
      }
      if (!animate) {
        left.jump(l)
        right.jump(r)
        return
      }
      const front = 1 + 1.4 * squash
      const back = 1 - 0.45 * squash
      const forward = l > left.target
      left.to(l, forward ? back : front)
      right.to(r, forward ? front : back)
    }
    place(settled.current)
    settled.current = true
    // Fonts and labels can change a tab's size later, so watch the tabs as well as the list.
    const observer = new ResizeObserver(() => {
      const tab = list.current?.querySelector<HTMLElement>('[aria-selected="true"]')
      if (!tab) return
      const start = vertical ? tab.offsetTop : tab.offsetLeft
      const size = vertical ? tab.offsetHeight : tab.offsetWidth
      if (start !== left.target || start + size !== right.target) place(false)
    })
    if (list.current) {
      observer.observe(list.current)
      list.current.querySelectorAll('[role="tab"]').forEach((tab) => observer.observe(tab))
    }
    return () => observer.disconnect()
  }, [value, squash, vertical, left, right])

  return (
    <div
      ref={list}
      role="tablist"
      aria-orientation={orientation}
      {...props}
      className={cn(
        "relative inline-flex max-w-full self-start overflow-x-auto [scrollbar-width:none]",
        vertical && "flex-col",
        variant === "pill" && ["bg-muted p-1", vertical ? round.card : round.medium],
        variant === "underline" && "gap-1",
        variant === "underline" &&
          (vertical ? "shadow-[inset_1px_0_var(--color-border)]" : "shadow-[inset_0_-1px_var(--color-border)]"),
        className
      )}
    >
      <span
        ref={pill}
        aria-hidden="true"
        className={cn(
          "absolute",
          vertical
            ? "top-0 h-[max(10px,calc(var(--r)-var(--l)))] translate-y-(--l)"
            : "left-0 w-[max(10px,calc(var(--r)-var(--l)))] translate-x-(--l)",
          variant === "pill" && ["bg-background shadow-sm", corner],
          variant === "pill" && (vertical ? "inset-x-1" : "inset-y-1"),
          variant === "underline" && ["bg-primary", round.medium],
          variant === "underline" && (vertical ? "left-0 w-0.5" : "bottom-0 h-0.5")
        )}
      />
      <ListContext.Provider value={{ variant, size, orientation, corner }}>{children}</ListContext.Provider>
    </div>
  )
}

export function TabsTrigger({
  value,
  className,
  onClick,
  onKeyDown,
  ...props
}: React.ComponentProps<"button"> & { value: string }) {
  const tabs = useTabs()
  const { variant, size, orientation, corner } = React.useContext(ListContext)
  const vertical = orientation === "vertical"
  const active = tabs.value === value

  const go = (from: HTMLElement, to: HTMLElement | undefined) => {
    if (!to?.dataset.value) return
    const after = from.compareDocumentPosition(to) & Node.DOCUMENT_POSITION_FOLLOWING
    to.focus()
    tabs.select(to.dataset.value, after ? 1 : -1)
  }
  const siblings = (el: HTMLElement) => [
    ...(el.closest('[role="tablist"]')?.querySelectorAll<HTMLElement>('[role="tab"]:not(:disabled)') ?? []),
  ]

  return (
    <button
      type="button"
      {...props}
      role="tab"
      data-value={value}
      id={`${tabs.id}-tab-${encodeURIComponent(value)}`}
      aria-selected={active}
      tabIndex={active ? 0 : -1}
      onClick={(e) => {
        onClick?.(e)
        const all = siblings(e.currentTarget)
        const from = all.find((tab) => tab.getAttribute("aria-selected") === "true")
        go(from ?? e.currentTarget, e.currentTarget)
      }}
      onKeyDown={(e) => {
        onKeyDown?.(e)
        const all = siblings(e.currentTarget)
        const i = all.indexOf(e.currentTarget)
        const next = {
          [vertical ? "ArrowDown" : "ArrowRight"]: all[i + 1] ?? all[0],
          [vertical ? "ArrowUp" : "ArrowLeft"]: all.at(i - 1),
          Home: all[0],
          End: all.at(-1),
        }[e.key]
        if (!next) return
        e.preventDefault()
        go(e.currentTarget, next)
      }}
      className={cn(
        "relative inline-flex flex-auto cursor-pointer items-center gap-2 font-semibold whitespace-nowrap transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset disabled:pointer-events-none disabled:opacity-40",
        corner,
        size === "sm" ? "px-2.5 py-1 text-xs" : "px-3.5 py-1.5 text-sm",
        vertical ? "justify-start" : "justify-center",
        variant === "underline" && !vertical && "pb-2.5",
        active ? "text-foreground" : "text-muted-foreground hover:text-foreground",
        className
      )}
    />
  )
}

export function TabsContent({ value, ...props }: React.ComponentProps<"div"> & { value: string }) {
  const tabs = useTabs()
  if (tabs.value !== value) return null
  return (
    <TabsPanel
      {...props}
      role="tabpanel"
      id={`${tabs.id}-panel-${encodeURIComponent(value)}`}
      aria-labelledby={`${tabs.id}-tab-${encodeURIComponent(value)}`}
      direction={tabs.direction}
    />
  )
}

function TabsPanel({ direction, className, ...props }: React.ComponentProps<"div"> & { direction: number }) {
  const el = React.useRef<HTMLDivElement>(null)
  // The tab points at its panel only while the panel is on the page, so tabs work without panels too.
  const [panel, tab] = [props.id, props["aria-labelledby"]]
  React.useLayoutEffect(() => {
    const owner = tab ? document.getElementById(tab) : null
    if (panel) owner?.setAttribute("aria-controls", panel)
    return () => owner?.removeAttribute("aria-controls")
  }, [panel, tab])
  const x = useSpring(0, (v) => {
    if (el.current) el.current.style.transform = v ? `translateX(${v}px)` : ""
  }, 0.05)
  React.useLayoutEffect(() => {
    if (!direction || prefersReducedMotion()) return
    x.jump(direction * 28)
    x.to(0)
    el.current?.animate([{ opacity: 0 }, { opacity: 1 }], 140)
  }, [direction, x])
  return <div ref={el} {...props} className={cn("outline-none", className)} />
}
