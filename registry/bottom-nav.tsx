"use client"

import * as React from "react"
import { cn } from "@/lib/utils"
import { useShape, useSpring, type ShapeName } from "@/lib/feel"
import { useGlide, useScrollHide } from "@/lib/nav"

type State = { value: string; select: (value: string) => void; labels: "always" | "active" }
const BottomNavContext = React.createContext<State | null>(null)
function useBottomNav() {
  const context = React.useContext(BottomNavContext)
  if (!context) throw new Error("BottomNavItem must be used inside <BottomNav>.")
  return context
}

export type BottomNavProps = Omit<React.ComponentProps<"nav">, "defaultValue"> & {
  value?: string
  defaultValue?: string
  onValueChange?: (value: string) => void
  /** Floating is a rounded bar with room around it. */
  variant?: "bar" | "floating"
  /** Names under every icon, or only under the current one. */
  labels?: "always" | "active"
  /** Keeps it at the bottom of the screen. Turn it off to place it yourself. */
  fixed?: boolean
  /** Slides away while someone scrolls down, and comes back when they turn. */
  hideOnScroll?: boolean
  /** What scrolls, when it isn't the page. */
  scroller?: React.RefObject<HTMLElement | null>
  shape?: ShapeName
}

/** The main places of an app, within reach of a thumb. Three to five of them. */
export function BottomNav({
  value, defaultValue = "", onValueChange, variant = "bar", labels = "always", fixed = true, hideOnScroll = false, scroller, shape, className, children, onFocus, ...props
}: BottomNavProps) {
  const round = useShape(shape)
  const [inner, setInner] = React.useState(defaultValue)
  const current = value ?? inner
  const root = React.useRef<HTMLElement>(null)
  const bar = React.useRef<HTMLDivElement>(null)
  const mark = React.useRef<HTMLSpanElement>(null)
  const [hidden, show] = useScrollHide(hideOnScroll, scroller)

  const move = useGlide({ box: bar, mark, axis: "x", find: () => bar.current?.querySelector('[aria-current="page"] [data-spot]') })
  React.useLayoutEffect(() => move(true), [current, move])

  // 0 = in place, 1 = just out of sight.
  const away = useSpring(0, (v) => {
    if (root.current) root.current.style.transform = v ? `translateY(${v * 100}%)` : ""
  })
  React.useEffect(() => away.to(hidden ? 1 : 0, hidden ? 1.4 : 1), [hidden, away])

  const select = (next: string) => {
    if (next === current) return
    if (value === undefined) setInner(next)
    onValueChange?.(next)
  }
  const floating = variant === "floating"
  return (
    <BottomNavContext.Provider value={{ value: current, select, labels }}>
      <nav
        {...props}
        ref={root}
        onFocus={(e) => {
          onFocus?.(e)
          show()
        }}
        className={cn(
          fixed && "fixed inset-x-0 bottom-0 z-40",
          floating
            ? "pointer-events-none px-4 pt-2 pb-[max(1rem,env(safe-area-inset-bottom))]"
            : "border-t border-border bg-background pb-[env(safe-area-inset-bottom)]",
          className
        )}
      >
        <div
          ref={bar}
          className={cn(
            "relative mx-auto grid max-w-md auto-cols-fr grid-flow-col items-stretch px-1.5",
            floating && ["pointer-events-auto border border-border bg-background shadow-lg", round.panel]
          )}
        >
          <span
            ref={mark}
            aria-hidden="true"
            style={{ opacity: 0 }}
            className={cn("absolute top-2 left-0 h-8 w-[max(20px,calc(var(--b)-var(--a)))] translate-x-(--a) bg-primary/12 transition-opacity", round.large)}
          />
          {children}
        </div>
      </nav>
    </BottomNavContext.Provider>
  )
}

type Common = {
  value: string
  icon: React.ReactNode
  label: string
  /** A number, or true for a dot. */
  badge?: number | true
  /** Read out after the name. */
  badgeLabel?: string
}
export type BottomNavItemProps = Common & Omit<React.ComponentProps<"a">, keyof Common | "children"> & { disabled?: boolean }

/** A link when it has an href, and a button when it doesn't. */
export function BottomNavItem({ value, icon, label, badge, badgeLabel, disabled, className, onClick, href, ...props }: BottomNavItemProps) {
  const nav = useBottomNav()
  const active = nav.value === value
  const glyph = React.useRef<HTMLSpanElement>(null)
  // The icon squashes and hops when its place is chosen.
  const hop = useSpring(1, (v) => {
    if (glyph.current) glyph.current.style.transform = v === 1 ? "" : `scale(${2 - v}, ${v})`
  })
  const before = React.useRef(active)
  React.useEffect(() => {
    if (active && !before.current) {
      hop.kick(-5)
      hop.to(1)
    }
    before.current = active
  }, [active, hop])

  const quiet = nav.labels === "active" && !active
  const shared = {
    "aria-current": active ? ("page" as const) : undefined,
    "aria-disabled": disabled || undefined,
    onClick: (e: React.MouseEvent<HTMLAnchorElement>) => {
      if (disabled) return e.preventDefault()
      onClick?.(e)
      if (!e.defaultPrevented) nav.select(value)
    },
    className: cn(
      "group relative flex min-w-0 cursor-pointer touch-manipulation flex-col items-center gap-0.5 rounded-lg px-0.5 pt-2 pb-1.5 text-[11px] leading-4 font-medium outline-none transition-colors select-none [-webkit-tap-highlight-color:transparent] focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset",
      active ? "text-[color-mix(in_oklab,var(--primary)_75%,var(--foreground))]" : "text-muted-foreground hover:text-foreground",
      disabled && "cursor-default opacity-40",
      className
    ),
  }
  const content = (
    <>
      <span data-spot="" className={cn("relative grid h-8 w-14 max-w-full place-items-center transition-transform duration-200", quiet && "translate-y-2")}>
        <span ref={glyph} aria-hidden="true" className="origin-bottom [&>svg]:size-[22px]">{icon}</span>
        {badge !== undefined && badge !== 0 && (
          <span key={String(badge)} aria-hidden="true" className={cn("absolute left-1/2 grid place-items-center rounded-full bg-destructive font-semibold text-white ring-2 ring-background", badge === true ? "top-1 ml-1.5 size-2" : "-top-0.5 ml-1 h-4 min-w-4 px-1 text-[10px] leading-none tabular-nums")}>
            {badge === true ? null : badge > 99 ? "99+" : badge}
          </span>
        )}
      </span>
      <span className={cn("max-w-full truncate transition-opacity duration-150", active && "font-semibold", quiet && "opacity-0")}>{label}</span>
      {badge !== undefined && badge !== 0 && <span className="sr-only">, {badgeLabel ?? (badge === true ? "new" : `${badge} new`)}</span>}
    </>
  )
  if (href !== undefined) return <a {...props} href={href} {...shared}>{content}</a>
  return <button type="button" {...(props as React.ComponentProps<"button">)} {...(shared as unknown as React.ComponentProps<"button">)}>{content}</button>
}

/** The one thing people do most, in the middle of the bar. It isn't a place, so it is never the current one. */
export function BottomNavAction({ icon, label, shape, className, ...props }: Omit<React.ComponentProps<"button">, "children"> & { icon: React.ReactNode; label: string; shape?: ShapeName }) {
  const round = useShape(shape)
  const face = React.useRef<HTMLSpanElement>(null)
  const press = useSpring(1, (v) => {
    if (face.current) face.current.style.transform = v === 1 ? "" : `scale(${2 - v}, ${v})`
  })
  return (
    <button
      type="button"
      {...props}
      aria-label={label}
      onPointerDown={(e) => {
        props.onPointerDown?.(e)
        press.to(0.86, 2)
      }}
      onPointerUp={(e) => {
        props.onPointerUp?.(e)
        press.to(1)
      }}
      onPointerLeave={(e) => {
        props.onPointerLeave?.(e)
        press.to(1)
      }}
      className={cn("group grid cursor-pointer touch-manipulation place-items-center outline-none select-none [-webkit-tap-highlight-color:transparent]", className)}
    >
      <span ref={face} aria-hidden="true" className={cn("grid size-11 place-items-center bg-primary text-primary-foreground group-focus-visible:ring-2 group-focus-visible:ring-ring group-focus-visible:ring-offset-2 group-focus-visible:ring-offset-background [&>svg]:size-[22px]", round.large)}>{icon}</span>
    </button>
  )
}
