"use client"

import * as React from "react"
import { cn } from "@/lib/utils"
import { useShape, useSpring, type ShapeName } from "@/lib/feel"
import { findAnchor, useOutsidePress, usePopup, type Align, type Side } from "@/lib/popup"
import { slot } from "@/lib/slot"
import { StatusIcon } from "@/components/ui/status-icon"

type Start = "menu" | "first" | "last" | "none"
type MenuState = {
  id: string
  open: boolean
  setOpen: (open: boolean) => void
  start: Start
  setStart: (start: Start) => void
  /** Closes the whole menu, also from inside a submenu. */
  finish: () => void
  /** Set in a submenu: goes back to the item that opened it. */
  back?: () => void
}
const MenuContext = React.createContext<MenuState | null>(null)
function useMenu() {
  const context = React.useContext(MenuContext)
  if (!context) throw new Error("Menu parts must be used inside <DropdownMenu>.")
  return context
}

export function DropdownMenu({
  open,
  onOpenChange,
  children,
}: {
  open?: boolean
  onOpenChange?: (open: boolean) => void
  children: React.ReactNode
}) {
  const id = React.useId()
  const [inner, setInner] = React.useState(false)
  const [start, setStart] = React.useState<Start>("menu")
  const setOpen = (next: boolean) => {
    if (open === undefined) setInner(next)
    onOpenChange?.(next)
  }
  const finish = () => {
    // Hand focus back first, so a dialog opened from here returns it to the right place.
    findAnchor(id)?.focus({ preventScroll: true })
    setOpen(false)
  }
  return <MenuContext.Provider value={{ id, open: open ?? inner, setOpen, start, setStart, finish }}>{children}</MenuContext.Provider>
}

type TriggerProps = Omit<React.HTMLAttributes<HTMLElement>, "children"> & { children: React.ReactElement }

/** Wrap a single button. A Tooltip can go around this. */
export function DropdownMenuTrigger({ children, ...outer }: TriggerProps) {
  const { id, open, setOpen, setStart } = useMenu()
  const show = (start: Start) => {
    setStart(start)
    setOpen(true)
  }
  const trigger = {
    "data-anchor": id,
    "aria-haspopup": "menu",
    "aria-expanded": open,
    "aria-controls": `${id}-menu`,
    onClick: (e: React.MouseEvent) => {
      if (e.defaultPrevented) return
      if (open) setOpen(false)
      else show(e.detail === 0 ? "first" : "menu") // detail is 0 when a key pressed it
    },
    onKeyDown: (e: React.KeyboardEvent) => {
      if (e.key !== "ArrowDown" && e.key !== "ArrowUp") return
      e.preventDefault()
      show(e.key === "ArrowDown" ? "first" : "last")
    },
  }
  return slot(children, trigger, outer)
}

/** An invisible point on the page that the menu opens from, for right-click menus. */
export function DropdownMenuAnchor({ x, y, onFocus }: { x: number; y: number; onFocus?: () => void }) {
  const { id, open } = useMenu()
  const el = React.useRef<HTMLSpanElement>(null)
  React.useLayoutEffect(() => {
    const dot = el.current
    if (!dot || !open) return
    dot.style.left = dot.style.top = "0px"
    // Inside something transformed, "fixed" doesn't start at the corner of the screen.
    const from = dot.getBoundingClientRect()
    dot.style.left = `${x - from.left}px`
    dot.style.top = `${y - from.top}px`
  }, [x, y, open])
  return <span ref={el} data-anchor={id} tabIndex={-1} onFocus={onFocus} className="pointer-events-none fixed size-0 outline-none" />
}

export function DropdownMenuContent({
  side = "bottom",
  align = "start",
  shape,
  className,
  children,
  ...props
}: React.ComponentProps<"div"> & { side?: Side; align?: Align; shape?: ShapeName }) {
  const { id, open, setOpen, start, finish, back } = useMenu()
  const round = useShape(shape)
  const popup = React.useRef<HTMLDivElement>(null)
  const bar = React.useRef<HTMLSpanElement>(null)
  const typed = React.useRef({ text: "", at: 0 })
  const point = React.useRef("")
  usePopup({ id, open, popupRef: popup, side, align })
  // A press outside closes the main menu, and its submenus go with it.
  useOutsidePress(id, open && !back, popup, () => setOpen(false))

  // Submenus sit inside this one in the page, so leave their items out.
  const items = () =>
    [...(popup.current?.querySelectorAll<HTMLElement>('[role^="menuitem"]:not(:disabled)') ?? [])].filter(
      (item) => item.closest('[role="menu"]') === popup.current
    )
  /** The item of this menu that the focus belongs to, also while it is in a submenu. */
  const ownItem = (el: HTMLElement) => {
    let item: HTMLElement | null = el
    for (let menu = el.closest<HTMLElement>('[role="menu"]'); menu && menu !== popup.current; menu = item?.closest<HTMLElement>('[role="menu"]') ?? null)
      item = findAnchor(menu.dataset.owner ?? "")
    return item === popup.current ? null : item
  }

  // One highlight for the whole menu. Its edges are separate springs, so it stretches between items.
  const limit = React.useRef(Infinity)
  const top = useSpring(0, (v) => bar.current?.style.setProperty("--top", `${Math.max(2, v)}px`), 0.05)
  const bottom = useSpring(0, (v) => bar.current?.style.setProperty("--bottom", `${Math.min(limit.current, v)}px`), 0.05)
  const highlight = (item: HTMLElement | null) => {
    if (!bar.current) return
    const shown = bar.current.dataset.on !== undefined
    if (!item) {
      delete bar.current.dataset.on
      return
    }
    const [a, b] = [item.offsetTop, item.offsetTop + item.offsetHeight]
    limit.current = (items().at(-1)?.offsetTop ?? a) + (items().at(-1)?.offsetHeight ?? b - a) + 2
    bar.current.dataset.on = ""
    bar.current.toggleAttribute("data-danger", item.dataset.danger !== undefined)
    if (!shown) {
      top.jump(a)
      bottom.jump(b)
      return
    }
    const down = a > top.target
    top.to(a, down ? 1.4 : 2.6)
    bottom.to(b, down ? 2.6 : 1.4)
  }

  React.useLayoutEffect(() => {
    const box = popup.current
    if (!box) return
    if (!open) {
      if (box.contains(document.activeElement)) findAnchor(id)?.focus({ preventScroll: true })
      return
    }
    if (start === "none") return
    const all = items()
    const first = { menu: box, first: all[0], last: all[all.length - 1] }[start] ?? box
    first.focus({ preventScroll: true })
    // eslint-disable-next-line react-hooks/exhaustive-deps -- items only reads the page
  }, [open, id, start])

  const onKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (back) {
      e.stopPropagation() // the menu behind this one has its own keys
      if (e.key === "ArrowLeft" || e.key === "Escape") {
        e.preventDefault()
        back()
        return
      }
    }
    const all = items()
    const i = all.indexOf(document.activeElement as HTMLElement)
    const next = {
      ArrowDown: all[i + 1] ?? all[0],
      ArrowUp: i < 0 ? all.at(-1) : all.at(i - 1),
      Home: all[0],
      End: all.at(-1),
    }[e.key]
    if (next) {
      e.preventDefault()
      next.focus()
      next.scrollIntoView({ block: "nearest" })
      return
    }
    if (e.key === "Escape" || e.key === "Tab") {
      e.stopPropagation()
      if (e.key === "Escape") e.preventDefault()
      finish()
      return
    }
    // Typing jumps to the item that starts with those letters.
    if (e.key.length !== 1 || e.key === " " || e.ctrlKey || e.metaKey || e.altKey) return
    const now = e.timeStamp
    typed.current = { text: (now - typed.current.at < 600 ? typed.current.text : "") + e.key.toLowerCase(), at: now }
    const single = typed.current.text.length === 1
    const order = single ? [...all.slice(i + 1), ...all.slice(0, i + 1)] : all
    order.find((item) => item.textContent?.trim().toLowerCase().startsWith(typed.current.text))?.focus()
  }

  return (
    <div
      {...props}
      ref={popup}
      id={`${id}-menu`}
      data-owner={id}
      role="menu"
      popover="manual"
      tabIndex={-1}
      onKeyDown={onKeyDown}
      onFocus={(e) => highlight(ownItem(e.target))}
      onPointerMove={(e) => { point.current = `${e.clientX} ${e.clientY}` }}
      onPointerLeave={(e) => {
        // A submenu that closes under a resting mouse also sends this. Then the focus stays where the keys put it.
        if (open && point.current !== `${e.clientX} ${e.clientY}`) popup.current?.focus({ preventScroll: true })
      }}
      className={cn(
        "inset-auto m-0 h-auto [&:not(:popover-open)]:hidden max-h-[min(22rem,calc(100dvh-1rem))] min-w-48 overflow-x-hidden overflow-y-auto border border-border bg-background p-1 text-foreground shadow-lg outline-none",
        round.card,
        className
      )}
    >
      <span
        ref={bar}
        aria-hidden="true"
        className={cn(
          "pointer-events-none absolute inset-x-1 top-0 h-[max(8px,calc(var(--bottom)-var(--top)))] translate-y-(--top) bg-muted opacity-0 transition-opacity duration-100 data-danger:bg-destructive/12 data-on:opacity-100",
          round.small
        )}
      />
      {children}
    </div>
  )
}

type RowProps = Omit<React.ComponentProps<"button">, "onSelect"> & {
  onSelect?: () => void
  /** Leaves the menu open after choosing. */
  keepOpen?: boolean
  /** An icon before the text. */
  icon?: React.ReactNode
  /** A key hint after the text, for example ⌘D. It doesn't set up the key itself. */
  shortcut?: string
  /** A smaller second line. */
  description?: React.ReactNode
}

function Row({ onSelect, keepOpen, icon, shortcut, description, className, children, ...props }: RowProps) {
  const { finish } = useMenu()
  return (
    <button
      type="button"
      tabIndex={-1}
      {...props}
      onPointerMove={(e) => {
        if (document.activeElement !== e.currentTarget) e.currentTarget.focus({ preventScroll: true })
      }}
      onClick={() => {
        if (!keepOpen) finish()
        onSelect?.()
      }}
      className={cn(
        "relative flex w-full cursor-pointer items-center gap-2.5 px-2.5 py-1.5 text-left text-sm outline-none disabled:pointer-events-none disabled:opacity-45",
        className
      )}
    >
      {icon !== undefined && <span className="grid size-4 shrink-0 place-items-center text-muted-foreground">{icon}</span>}
      <span className="flex-1">
        {children}
        {description && <span className="block text-xs text-muted-foreground">{description}</span>}
      </span>
      {shortcut && <kbd className="pl-4 font-sans text-xs text-muted-foreground">{shortcut}</kbd>}
    </button>
  )
}

export function DropdownMenuItem({ destructive, className, ...props }: RowProps & { destructive?: boolean }) {
  return (
    <Row
      {...props}
      role="menuitem"
      data-danger={destructive ? "" : undefined}
      className={cn(destructive && "text-red-700 dark:text-red-400 [&>span]:text-current", className)}
    />
  )
}

const Tick = ({ on }: { on: boolean }) => on && <StatusIcon status="success" className="size-4 text-foreground" />

/** Turns on or off. The menu stays open, so several can change at once. */
export function DropdownMenuCheckboxItem({
  checked,
  onCheckedChange,
  ...props
}: Omit<RowProps, "icon" | "onSelect"> & { checked: boolean; onCheckedChange: (checked: boolean) => void }) {
  return (
    <Row
      keepOpen
      {...props}
      role="menuitemcheckbox"
      aria-checked={checked}
      icon={<Tick on={checked} />}
      onSelect={() => onCheckedChange(!checked)}
    />
  )
}

const RadioContext = React.createContext<{ value: string; onValueChange: (value: string) => void } | null>(null)

export function DropdownMenuRadioGroup({
  value,
  onValueChange,
  label,
  children,
}: {
  value: string
  onValueChange: (value: string) => void
  label?: string
  children: React.ReactNode
}) {
  return (
    <RadioContext.Provider value={{ value, onValueChange }}>
      <DropdownMenuGroup label={label}>{children}</DropdownMenuGroup>
    </RadioContext.Provider>
  )
}

export function DropdownMenuRadioItem({ value, ...props }: Omit<RowProps, "icon" | "onSelect" | "value"> & { value: string }) {
  const group = React.useContext(RadioContext)
  const on = group?.value === value
  return (
    <Row
      {...props}
      role="menuitemradio"
      aria-checked={on}
      icon={<Tick on={on} />}
      onSelect={() => group?.onValueChange(value)}
    />
  )
}

export function DropdownMenuGroup({ label, children }: { label?: string; children: React.ReactNode }) {
  const id = React.useId()
  return (
    <div role="group" aria-labelledby={label ? id : undefined}>
      {label && <p id={id} className="relative px-2.5 pt-1.5 pb-1 text-xs font-medium text-muted-foreground">{label}</p>}
      {children}
    </div>
  )
}

export function DropdownMenuSeparator() {
  return <div role="separator" className="-mx-1 my-1 h-px bg-border" />
}

/** An item that opens a second menu beside it. Hover, press, or use the right arrow. */
export function DropdownMenuSub({
  label,
  icon,
  disabled,
  shape,
  children,
}: {
  label: React.ReactNode
  icon?: React.ReactNode
  disabled?: boolean
  shape?: ShapeName
  /** The same items as in a menu. */
  children: React.ReactNode
}) {
  const parent = useMenu()
  const id = React.useId()
  const [wish, setOpen] = React.useState(false)
  const [start, setStart] = React.useState<Start>("none")
  const open = wish && parent.open
  const timer = React.useRef(0)
  const wait = (run: () => void, ms: number) => {
    clearTimeout(timer.current)
    timer.current = window.setTimeout(run, ms)
  }
  React.useEffect(() => () => clearTimeout(timer.current), [])

  // It doesn't come back by itself the next time the menu opens.
  if (wish && !parent.open) setOpen(false)

  // Moving on to another item closes it a moment later, so there is time to cross over at an angle.
  React.useEffect(() => {
    if (!open) return
    const trigger = findAnchor(id)
    const menu = trigger?.closest<HTMLElement>('[role="menu"]')
    const moved = (e: FocusEvent) => {
      const at = e.target as HTMLElement
      if (at === trigger || document.getElementById(`${id}-menu`)?.contains(at)) clearTimeout(timer.current)
      else wait(() => setOpen(false), 220)
    }
    menu?.addEventListener("focusin", moved)
    return () => menu?.removeEventListener("focusin", moved)
  }, [open, id])

  const show = (from: Start) => {
    clearTimeout(timer.current)
    setStart(from)
    setOpen(true)
  }
  const back = () => {
    findAnchor(id)?.focus({ preventScroll: true })
    setOpen(false)
  }

  return (
    <>
      <Row
        role="menuitem"
        keepOpen
        disabled={disabled}
        icon={icon}
        data-anchor={id}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={`${id}-menu`}
        onSelect={() => show("first")}
        onPointerEnter={(e) => { if (e.pointerType === "mouse" && !open) wait(() => show("none"), 90) }}
        onPointerLeave={() => { if (!open) clearTimeout(timer.current) }}
        onKeyDown={(e) => {
          if (e.key !== "ArrowRight") return
          e.preventDefault()
          show("first")
        }}
      >
        <span className="flex items-center justify-between gap-6">
          {label}
          <svg viewBox="0 0 16 16" className="-mr-0.5 size-4 text-muted-foreground" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M6 4l4 4-4 4" />
          </svg>
        </span>
      </Row>
      <MenuContext.Provider value={{ id, open, setOpen, start, setStart, finish: parent.finish, back }}>
        <DropdownMenuContent side="right" align="start" shape={shape}>{children}</DropdownMenuContent>
      </MenuContext.Provider>
    </>
  )
}
