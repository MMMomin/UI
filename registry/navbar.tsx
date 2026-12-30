"use client"

import * as React from "react"
import { cn } from "@/lib/utils"
import { useShape, useSpring, type ShapeName } from "@/lib/feel"
import { useGlide, useScrollHide } from "@/lib/nav"
import { findAnchor, useOutsidePress, usePopup } from "@/lib/popup"
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible"

type State = { open: boolean; setOpen: (open: boolean) => void }
const NavbarContext = React.createContext<State | null>(null)
function useNavbar() {
  const context = React.useContext(NavbarContext)
  if (!context) throw new Error("Navbar parts must be used inside <Navbar>.")
  return context
}
/** Links are drawn twice: in a row when there is room, and in a list behind the button when there isn't. */
const WideContext = React.createContext(true)

export type NavbarProps = React.ComponentProps<"header"> & {
  /** Floating is a rounded bar with room around it. */
  variant?: "bar" | "floating"
  /** Stays at the top while the page scrolls. */
  sticky?: boolean
  /** Slides away while someone scrolls down, and comes back when they turn. */
  hideOnScroll?: boolean
  /** What scrolls, when it isn't the page. */
  scroller?: React.RefObject<HTMLElement | null>
  shape?: ShapeName
}

/** The bar at the top of a site. Its links fold away when the bar itself is narrower than 672 pixels. */
export function Navbar({ variant = "bar", sticky = true, hideOnScroll = false, scroller, shape, className, children, onFocus, onKeyDown, ...props }: NavbarProps) {
  const round = useShape(shape)
  const root = React.useRef<HTMLElement>(null)
  const [open, setOpen] = React.useState(false)
  const [hidden, show] = useScrollHide(hideOnScroll && !open, scroller)
  const away = useSpring(0, (v) => {
    if (root.current) root.current.style.transform = v ? `translateY(${v * -100}%)` : ""
  })
  React.useEffect(() => away.to(hidden ? 1 : 0, hidden ? 1.4 : 1), [hidden, away])
  const floating = variant === "floating"
  return (
    <NavbarContext.Provider value={{ open, setOpen }}>
      <header
        {...props}
        ref={root}
        onFocus={(e) => {
          onFocus?.(e)
          show()
        }}
        onKeyDown={(e) => {
          onKeyDown?.(e)
          if (e.key !== "Escape" || !open || e.defaultPrevented) return
          e.preventDefault()
          setOpen(false)
          root.current?.querySelector<HTMLElement>("[data-navbar-toggle]")?.focus()
        }}
        className={cn("@container/navbar w-full text-sm text-foreground", sticky && "sticky top-0 z-30", floating ? "p-3" : "border-b border-border bg-background", className)}
      >
        <Collapsible
          open={open}
          onOpenChange={setOpen}
          className={cn("mx-auto flex max-w-7xl flex-wrap items-center gap-x-2 px-4", floating && ["border border-border bg-background shadow-md", round.panel])}
        >
          {children}
        </Collapsible>
      </header>
    </NavbarContext.Provider>
  )
}

/** Your logo and name, linked to the first page. */
export function NavbarBrand({ className, ...props }: React.ComponentProps<"a">) {
  return <a {...props} className={cn("mr-3 flex h-14 items-center gap-2.5 rounded-md text-base font-semibold tracking-tight whitespace-nowrap outline-none focus-visible:ring-2 focus-visible:ring-ring", className)} />
}

/** Buttons at the far end. They stay when the links fold away, so keep them few. */
export function NavbarActions({ className, ...props }: React.ComponentProps<"div">) {
  return <div {...props} data-navbar-actions="" className={cn("ml-auto flex h-14 items-center gap-2", className)} />
}

export type NavbarLinksProps = Omit<React.ComponentProps<"nav">, "aria-label"> & {
  "aria-label"?: string
  /** Names of the button that shows the links on a narrow bar. */
  labels?: { open: string; close: string }
  shape?: ShapeName
}

/** Holds NavbarLink and NavbarMenu. */
export function NavbarLinks({ "aria-label": label = "Main", labels = { open: "Open menu", close: "Close menu" }, shape, className, children, ...props }: NavbarLinksProps) {
  const { open, setOpen } = useNavbar()
  const round = useShape(shape)
  const row = React.useRef<HTMLDivElement>(null)
  const mark = React.useRef<HTMLSpanElement>(null)
  const over = React.useRef<Element | null>(null)
  // The highlight follows the pointer, and goes back to the current page after it.
  const move = useGlide({ box: row, mark, axis: "x", find: () => (over.current?.isConnected ? over.current : row.current?.querySelector('[aria-current="page"]')) })
  React.useLayoutEffect(() => move(true))
  const aim = (target: EventTarget | null) => {
    over.current = target instanceof Element ? target.closest("[data-navbar-item]") : null
    move(true)
  }

  const [top, middle, bottom] = [React.useRef<SVGPathElement>(null), React.useRef<SVGPathElement>(null), React.useRef<SVGPathElement>(null)]
  // Three lines turn into a cross.
  const cross = useSpring(0, (v) => {
    const line = (el: SVGPathElement | null, y: number, turn: number) => {
      if (el) el.style.transform = `translateY(${y * (1 - v)}px) rotate(${turn * v}deg)`
    }
    line(top.current, -4, 45)
    line(bottom.current, 4, -45)
    if (middle.current) middle.current.style.opacity = `${Math.max(0, 1 - v * 2)}`
  })
  React.useEffect(() => cross.to(open ? 1 : 0), [open, cross])
  const line = "origin-center [transform-box:view-box]"

  return (
    <>
      <nav {...props} aria-label={label} className={cn("hidden @2xl/navbar:block", className)}>
        <div
          ref={row}
          onPointerOver={(e) => e.pointerType !== "touch" && aim(e.target)}
          onPointerLeave={() => aim(null)}
          onFocus={(e) => e.target.matches(":focus-visible") && aim(e.target)}
          onBlur={() => aim(null)}
          className="relative flex h-14 items-center"
        >
          <span ref={mark} aria-hidden="true" style={{ opacity: 0 }} className={cn("absolute left-0 h-8 w-[max(12px,calc(var(--b)-var(--a)))] translate-x-(--a) bg-muted transition-opacity", round.medium)} />
          <WideContext.Provider value={true}>{children}</WideContext.Provider>
        </div>
      </nav>
      <CollapsibleTrigger>
        <button
          type="button"
          data-navbar-toggle=""
          aria-label={open ? labels.close : labels.open}
          className={cn("order-1 -mr-2 ml-auto grid size-10 cursor-pointer place-items-center outline-none hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring @2xl/navbar:hidden [:has(>[data-navbar-actions])>&]:ml-0", round.medium)}
        >
          <svg viewBox="0 0 20 20" className="size-5" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" aria-hidden="true">
            <path ref={top} d="M3.500 10h13" className={line} style={{ transform: "translateY(-4px)" }} />
            <path ref={middle} d="M3.500 10h13" className={line} />
            <path ref={bottom} d="M3.500 10h13" className={line} style={{ transform: "translateY(4px)" }} />
          </svg>
        </button>
      </CollapsibleTrigger>
      <div className="order-2 basis-full @2xl/navbar:hidden">
        <CollapsibleContent>
          <nav
            aria-label={label}
            onClick={(e) => { if ((e.target as Element).closest("a")) setOpen(false) }}
            className="grid gap-0.5 border-t border-border py-3"
          >
            <WideContext.Provider value={false}>{children}</WideContext.Provider>
          </nav>
        </CollapsibleContent>
      </div>
    </>
  )
}

const narrowRow = "flex min-h-11 w-full cursor-pointer items-center gap-2 rounded-md px-2.5 text-left text-[15px] font-medium outline-none hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring"
const wideItem = "relative flex h-8 cursor-pointer items-center gap-1 rounded-md px-3 font-medium whitespace-nowrap text-muted-foreground outline-none transition-colors hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring aria-[current]:text-foreground aria-expanded:text-foreground"

export type NavbarLinkProps = React.ComponentProps<"a"> & {
  /** The page people are on. */
  current?: boolean
}

export function NavbarLink({ current, className, ...props }: NavbarLinkProps) {
  const wide = React.useContext(WideContext)
  return <a {...props} data-navbar-item="" aria-current={current ? "page" : undefined} className={cn(wide ? wideItem : [narrowRow, "aria-[current]:bg-primary/10 aria-[current]:font-semibold"], className)} />
}

const Chevron = ({ className }: { className?: string }) => (
  <svg viewBox="0 0 16 16" className={cn("size-3.5 transition-transform duration-200", className)} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M4 6l4 4 4-4" /></svg>
)

export type NavbarMenuProps = { label: string; children: React.ReactNode; /** Two columns suit five links or more. */ columns?: 1 | 2; shape?: ShapeName; className?: string }

/** A name that opens a panel of links. Hover, click and the keyboard all work. */
export function NavbarMenu(props: NavbarMenuProps) {
  return React.useContext(WideContext) ? <WideMenu {...props} /> : <NarrowMenu {...props} />
}

function NarrowMenu({ label, children }: NavbarMenuProps) {
  return (
    <Collapsible>
      <CollapsibleTrigger>
        <button type="button" className={narrowRow}>{label}<Chevron className="ml-auto text-muted-foreground group-data-open/collapsible:rotate-180" /></button>
      </CollapsibleTrigger>
      <CollapsibleContent className="grid gap-0.5 pb-1.5 pl-2.5">{children}</CollapsibleContent>
    </Collapsible>
  )
}

function WideMenu({ label, columns = 1, shape, className, children }: NavbarMenuProps) {
  const id = React.useId()
  const round = useShape(shape)
  const panel = React.useRef<HTMLDivElement>(null)
  const [open, setOpen] = React.useState(false)
  const timer = React.useRef(0)
  const hovered = React.useRef(-Infinity)
  usePopup({ id, open, popupRef: panel, side: "bottom", align: "start", gap: 12 })
  useOutsidePress(id, open, panel, () => setOpen(false))
  React.useEffect(() => () => clearTimeout(timer.current), [])

  const later = (next: boolean, wait: number) => {
    clearTimeout(timer.current)
    timer.current = window.setTimeout(() => {
      if (next) hovered.current = performance.now()
      setOpen(next)
    }, wait)
  }
  const hover = {
    onPointerEnter: (e: React.PointerEvent) => { if (e.pointerType !== "touch") later(true, 90) },
    // Long enough to cross the gap onto the panel.
    onPointerLeave: (e: React.PointerEvent) => { if (e.pointerType !== "touch") later(false, 180) },
    onBlur: (e: React.FocusEvent) => {
      const next = e.relatedTarget as Node | null
      if (next && !panel.current?.contains(next) && !findAnchor(id)?.contains(next)) later(false, 0)
    },
  }
  const links = () => [...(panel.current?.querySelectorAll<HTMLElement>("a, button") ?? [])]
  const keys = (e: React.KeyboardEvent) => {
    if (e.key === "Escape" && open) {
      e.preventDefault()
      e.stopPropagation()
      findAnchor(id)?.focus()
      later(false, 0)
    } else if (e.key === "ArrowDown" || (e.key === "ArrowUp" && open)) {
      e.preventDefault()
      const step = (all: HTMLElement[]) => {
        const at = all.indexOf(document.activeElement as HTMLElement)
        all[e.key === "ArrowDown" ? (at + 1) % all.length : (at < 1 ? all.length : at) - 1]?.focus()
      }
      if (open) return step(links())
      setOpen(true)
      requestAnimationFrame(() => links()[0]?.focus())
    }
  }
  return (
    <>
      <button
        type="button"
        data-navbar-item=""
        data-anchor={id}
        aria-expanded={open}
        aria-controls={`${id}-panel`}
        onKeyDown={keys}
        // A click right after hovering opened it should not close it again.
        onClick={() => {
          if (performance.now() - hovered.current < 500 && open) return
          later(!open, 0)
        }}
        {...hover}
        className={wideItem}
      >
        {label}
        <Chevron className={open ? "rotate-180" : undefined} />
      </button>
      <div
        ref={panel}
        id={`${id}-panel`}
        popover="manual"
        {...hover}
        onKeyDown={keys}
        onClick={(e) => { if ((e.target as Element).closest("a")) later(false, 0) }}
        className={cn("inset-auto m-0 h-auto max-w-[calc(100vw-1rem)] overflow-visible border border-border bg-background p-2 text-sm text-foreground shadow-lg [&:not(:popover-open)]:hidden", columns === 2 ? "w-[34rem]" : "w-72", round.panel, className)}
      >
        <div className={cn("grid gap-0.5", columns === 2 && "grid-cols-2")}>{children}</div>
      </div>
    </>
  )
}

export type NavbarMenuItemProps = Omit<React.ComponentProps<"a">, "title"> & { title: React.ReactNode; description?: React.ReactNode; icon?: React.ReactNode; current?: boolean }

export function NavbarMenuItem({ title, description, icon, current, className, ...props }: NavbarMenuItemProps) {
  const wide = React.useContext(WideContext)
  return (
    <a {...props} aria-current={current ? "page" : undefined} className={cn("group/link flex gap-3 rounded-lg p-2.5 outline-none hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring aria-[current]:bg-primary/10", !wide && "items-center", className)}>
      {icon && <span aria-hidden="true" className="grid size-9 shrink-0 place-items-center rounded-md border border-border bg-background text-primary [&>svg]:size-[18px]">{icon}</span>}
      <span className="min-w-0">
        <span className="block font-semibold">{title}</span>
        {description && <span className={cn("mt-0.5 block text-[13px] leading-snug text-muted-foreground", !wide && "sr-only")}>{description}</span>}
      </span>
    </a>
  )
}
