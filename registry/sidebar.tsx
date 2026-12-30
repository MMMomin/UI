"use client"

import * as React from "react"
import { cn } from "@/lib/utils"
import { useShape, useSpring, type ShapeName } from "@/lib/feel"
import { useGlide } from "@/lib/nav"
import { Button } from "@/components/ui/button"
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible"
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog"
import { Tooltip } from "@/components/ui/tooltip"

const RAIL = 68

type State = {
  id: string
  side: "left" | "right"
  /** Narrow, with icons only. Never on a phone. */
  collapsed: boolean
  setCollapsed: (collapsed: boolean) => void
  /** On a phone it is a sheet over the page. */
  phone: boolean
  open: boolean
  setOpen: (open: boolean) => void
}
const SidebarContext = React.createContext<State | null>(null)
function useSidebar() {
  const context = React.useContext(SidebarContext)
  if (!context) throw new Error("Sidebar parts must be used inside <SidebarLayout>.")
  return context
}

export type SidebarLayoutProps = React.ComponentProps<"div"> & {
  collapsed?: boolean
  defaultCollapsed?: boolean
  onCollapsedChange?: (collapsed: boolean) => void
  side?: "left" | "right"
  /** Screens narrower than this get a sheet instead. */
  breakpoint?: number
  /** The letter that folds it together with ⌘ or Ctrl. Pass null for none. */
  shortcut?: string | null
}

/** Puts a Sidebar next to the rest of the page. Give it a height, such as h-dvh. */
export function SidebarLayout({ collapsed, defaultCollapsed = false, onCollapsedChange, side = "left", breakpoint = 768, shortcut = "b", className, ...props }: SidebarLayoutProps) {
  const id = React.useId()
  const [inner, setInner] = React.useState(defaultCollapsed)
  const [open, setOpen] = React.useState(false)
  const query = `(max-width: ${breakpoint - 0.02}px)`
  const phone = React.useSyncExternalStore(
    React.useCallback((run: () => void) => {
      const media = window.matchMedia(query)
      media.addEventListener("change", run)
      return () => media.removeEventListener("change", run)
    }, [query]),
    () => window.matchMedia(query).matches,
    () => false
  )
  const folded = collapsed ?? inner
  const setCollapsed = (next: boolean) => {
    if (collapsed === undefined) setInner(next)
    onCollapsedChange?.(next)
  }
  const flip = () => (phone ? setOpen(!open) : setCollapsed(!folded))
  const latest = React.useRef(flip)
  React.useEffect(() => {
    latest.current = flip
  })
  React.useEffect(() => {
    if (!shortcut) return
    const press = (e: KeyboardEvent) => {
      if (e.key.toLowerCase() !== shortcut.toLowerCase() || !(e.metaKey || e.ctrlKey) || e.shiftKey || e.altKey || e.defaultPrevented) return
      // In a text editor the same keys make words bold.
      if ((e.target as Element | null)?.closest?.("[contenteditable]")) return
      e.preventDefault()
      latest.current()
    }
    window.addEventListener("keydown", press)
    return () => window.removeEventListener("keydown", press)
  }, [shortcut])
  return (
    <SidebarContext.Provider value={{ id, side, collapsed: folded && !phone, setCollapsed, phone, open: phone && open, setOpen }}>
      <div {...props} className={cn("flex min-h-0 w-full", side === "right" && "flex-row-reverse", className)} />
    </SidebarContext.Provider>
  )
}

export type SidebarProps = Omit<React.ComponentProps<"nav">, "aria-label"> & { "aria-label"?: string; /** Pixels when it is open. */ width?: number }

export function Sidebar({ "aria-label": label = "Main", width = 256, className, children, ...props }: SidebarProps) {
  const { id, side, collapsed, phone, open, setOpen } = useSidebar()
  const root = React.useRef<HTMLElement>(null)
  const [start] = React.useState(collapsed ? RAIL : width)
  const size = useSpring(start, (v) => {
    if (root.current) root.current.style.width = `${Math.max(0, v)}px`
  }, 0.1)
  React.useEffect(() => size.to(collapsed ? RAIL : width), [collapsed, width, size, phone])

  if (phone)
    return (
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent placement={side} className={cn("max-w-72 overflow-hidden p-0", className)}>
          <DialogTitle className="sr-only">{label}</DialogTitle>
          <nav {...props} id={`${id}-sidebar`} aria-label={label} className="flex h-full flex-col">{children}</nav>
        </DialogContent>
      </Dialog>
    )
  return (
    <nav
      {...props}
      ref={root}
      id={`${id}-sidebar`}
      aria-label={label}
      data-collapsed={collapsed || undefined}
      style={{ width: start }}
      className={cn("flex h-full shrink-0 flex-col overflow-hidden border-border bg-background text-foreground", side === "left" ? "border-r" : "border-l", className)}
    >
      {children}
    </nav>
  )
}

/** Words that fade out when the sidebar folds to icons. */
export function SidebarLabel({ className, ...props }: React.ComponentProps<"span">) {
  const { collapsed } = useSidebar()
  return <span {...props} className={cn("min-w-0 flex-1 truncate transition-opacity duration-150", collapsed && "opacity-0", className)} />
}

/** For a logo or a picture 32 pixels wide, with a SidebarLabel next to it. */
export function SidebarHeader({ className, ...props }: React.ComponentProps<"div">) {
  return <div {...props} className={cn("flex h-14 shrink-0 items-center gap-3 overflow-hidden px-[18px] font-semibold whitespace-nowrap [&>:first-child]:shrink-0", className)} />
}
export function SidebarFooter({ className, ...props }: React.ComponentProps<"div">) {
  return <div {...props} className={cn("flex min-h-14 shrink-0 items-center gap-3 overflow-hidden border-t border-border px-[18px] py-2 text-sm whitespace-nowrap [&>:first-child]:shrink-0", className)} />
}

/** The part that scrolls. One highlight glides between the links inside it. */
export function SidebarContent({ shape, className, children, ...props }: React.ComponentProps<"div"> & { shape?: ShapeName }) {
  const round = useShape(shape)
  const list = React.useRef<HTMLDivElement>(null)
  const mark = React.useRef<HTMLSpanElement>(null)
  const move = useGlide({
    box: list, mark, axis: "y",
    find: () => {
      const link = list.current?.querySelector('[aria-current="page"]')
      return link?.closest("[data-folded]") ? null : link
    },
  })
  React.useLayoutEffect(() => move(true))
  return (
    <div {...props} className={cn("min-h-0 flex-1 overflow-x-hidden overflow-y-auto [scrollbar-width:thin]", className)}>
      <div ref={list} className="relative grid grid-cols-1 gap-4 py-2">
        <span ref={mark} aria-hidden="true" style={{ opacity: 0 }} className={cn("absolute inset-x-3 top-0 h-[max(8px,calc(var(--b)-var(--a)))] translate-y-(--a) bg-primary/12 transition-opacity duration-150", round.medium)} />
        {children}
      </div>
    </div>
  )
}

export function SidebarGroup({ label, className, children, ...props }: React.ComponentProps<"div"> & { label?: string }) {
  const { collapsed } = useSidebar()
  const id = React.useId()
  return (
    <div {...props} role="group" aria-labelledby={label ? id : undefined} className={cn("relative grid min-w-0 grid-cols-1 gap-0.5 px-3", className)}>
      {label && (
        <div className="relative flex h-7 items-center px-3 text-xs font-medium text-muted-foreground">
          <span id={id} className={cn("truncate transition-opacity duration-150", collapsed && "opacity-0")}>{label}</span>
          <span aria-hidden="true" className={cn("absolute inset-x-2.5 h-px bg-border opacity-0 transition-opacity duration-150", collapsed && "opacity-100")} />
        </div>
      )}
      {children}
    </div>
  )
}

const row = "relative flex h-9 w-full min-w-0 cursor-pointer items-center gap-3 overflow-hidden px-3 text-left text-sm font-medium whitespace-nowrap text-muted-foreground outline-none transition-colors hover:bg-muted/70 hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset [&>svg]:size-5 [&>svg]:shrink-0"
const tint = "text-[color-mix(in_oklab,var(--primary)_75%,var(--foreground))]"

export type SidebarItemProps = Omit<React.ComponentProps<"a">, "children"> & {
  /** An icon 20 pixels wide. Leave it out only inside a SidebarSub. */
  icon?: React.ReactNode
  /** Its name. It turns into a tooltip when only the icon is left. */
  label: string
  current?: boolean
  /** A count or a word at the end. */
  badge?: React.ReactNode
  shape?: ShapeName
}

/** A link when it has an href, and a button when it doesn't. */
export function SidebarItem({ icon, label, current, badge, shape, className, href, onClick, ...props }: SidebarItemProps) {
  const { collapsed, side, setOpen } = useSidebar()
  const round = useShape(shape)
  // On a phone the sheet has done its job once something is chosen.
  const press = (e: React.MouseEvent<HTMLAnchorElement>) => {
    onClick?.(e)
    setOpen(false)
  }
  const shared = { "aria-current": current ? ("page" as const) : undefined, className: cn(row, round.medium, current && [tint, "font-semibold hover:bg-transparent hover:text-[color-mix(in_oklab,var(--primary)_75%,var(--foreground))]"], className) }
  const content = (
    <>
      {icon}
      <SidebarLabel>{label}</SidebarLabel>
      {badge !== undefined && (
        <>
          <span className={cn("ml-auto text-xs font-semibold tabular-nums transition-opacity duration-150", collapsed && "opacity-0")}>{badge}</span>
          <span aria-hidden="true" className={cn("absolute top-1.5 left-7 size-2 scale-0 rounded-full bg-primary ring-2 ring-background transition-transform duration-200", collapsed && "scale-100")} />
        </>
      )}
    </>
  )
  return (
    <Tooltip content={label} side={side === "left" ? "right" : "left"} delay={150} disabled={!collapsed}>
      {href !== undefined ? <a {...props} href={href} onClick={press} {...shared}>{content}</a> : <button type="button" {...(props as React.ComponentProps<"button">)} onClick={press as unknown as React.MouseEventHandler<HTMLButtonElement>} {...shared}>{content}</button>}
    </Tooltip>
  )
}

export type SidebarSubProps = { icon?: React.ReactNode; label: string; defaultOpen?: boolean; shape?: ShapeName; children: React.ReactNode }

/** A name that folds out more links. On a folded sidebar, pressing it opens the sidebar first. */
export function SidebarSub({ icon, label, defaultOpen = false, shape, children }: SidebarSubProps) {
  const { collapsed, setCollapsed, side } = useSidebar()
  const round = useShape(shape)
  const [open, setOpen] = React.useState(defaultOpen)
  const shown = open && !collapsed
  return (
    <Collapsible
      open={shown}
      onOpenChange={() => {
        if (collapsed) setCollapsed(false)
        setOpen(collapsed || !open)
      }}
      className="group/sub min-w-0"
    >
      <Tooltip content={label} side={side === "left" ? "right" : "left"} delay={150} disabled={!collapsed}>
        <CollapsibleTrigger>
          <button type="button" className={cn(row, round.medium, "aria-[expanded=false]:group-has-[[aria-current=page]]/sub:bg-primary/12 aria-[expanded=false]:group-has-[[aria-current=page]]/sub:font-semibold group-has-[[aria-current=page]]/sub:text-foreground")}>
            {icon}
            <SidebarLabel>{label}</SidebarLabel>
            <svg viewBox="0 0 16 16" className={cn("!size-4 transition-[rotate,opacity] duration-200", shown && "rotate-90", collapsed && "opacity-0")} fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M6 4l4 4-4 4" /></svg>
          </button>
        </CollapsibleTrigger>
      </Tooltip>
      <CollapsibleContent data-folded={shown ? undefined : ""} className="relative grid grid-cols-1 gap-0.5 pt-0.5 pl-8 before:absolute before:top-1 before:bottom-1 before:left-[21px] before:w-px before:bg-border">{children}</CollapsibleContent>
    </Collapsible>
  )
}

export type SidebarToggleProps = Omit<React.ComponentProps<typeof Button>, "children" | "aria-label"> & { labels?: { open: string; close: string } }

/** Folds the sidebar, or opens it as a sheet on a phone. Put it in the header or at the top of the page. */
export function SidebarToggle({ labels = { open: "Open sidebar", close: "Close sidebar" }, onClick, ...props }: SidebarToggleProps) {
  const { id, side, collapsed, setCollapsed, phone, open, setOpen } = useSidebar()
  const shown = phone ? open : !collapsed
  const fill = React.useRef<SVGRectElement>(null)
  // The small picture shows what the sidebar does.
  const room = useSpring(shown ? 1 : 0, (v) => fill.current?.setAttribute("width", `${Math.max(0, 1.5 + v * 3.5)}`))
  React.useEffect(() => room.to(shown ? 1 : 0), [shown, room])
  return (
    <Button
      size="icon-sm"
      variant="ghost"
      {...props}
      aria-label={shown ? labels.close : labels.open}
      aria-expanded={shown}
      aria-controls={`${id}-sidebar`}
      onClick={(e) => {
        onClick?.(e)
        if (e.defaultPrevented) return
        if (phone) setOpen(!open)
        else setCollapsed(!collapsed)
      }}
    >
      <svg viewBox="0 0 20 20" className={cn("size-[18px]", side === "right" && "-scale-x-100")} fill="none" stroke="currentColor" strokeWidth="1.600" aria-hidden="true">
        <rect x="2.500" y="3.500" width="15" height="13" rx="3" />
        <rect ref={fill} x="4.750" y="5.750" width="5" height="8.500" rx="1.250" fill="currentColor" stroke="none" />
      </svg>
    </Button>
  )
}
