"use client"

import * as React from "react"
import { cn } from "@/lib/utils"
import { useShape, type ShapeName } from "@/lib/feel"
import { findAnchor, useOutsidePress, usePopup, type Align, type Side } from "@/lib/popup"
import { slot } from "@/lib/slot"

type PopoverState = { id: string; open: boolean; setOpen: (open: boolean) => void }
const PopoverContext = React.createContext<PopoverState | null>(null)
function usePopover() {
  const context = React.useContext(PopoverContext)
  if (!context) throw new Error("Popover parts must be used inside <Popover>.")
  return context
}

export type PopoverProps = {
  open?: boolean
  defaultOpen?: boolean
  onOpenChange?: (open: boolean) => void
  children: React.ReactNode
}

export function Popover({ open, defaultOpen = false, onOpenChange, children }: PopoverProps) {
  const id = React.useId()
  const [inner, setInner] = React.useState(defaultOpen)
  const setOpen = (next: boolean) => {
    if (open === undefined) setInner(next)
    onOpenChange?.(next)
  }
  return <PopoverContext.Provider value={{ id, open: open ?? inner, setOpen }}>{children}</PopoverContext.Provider>
}

type TriggerProps = Omit<React.HTMLAttributes<HTMLElement>, "children"> & { children: React.ReactElement }

/** Wrap a single button. A Tooltip can go around this. */
export function PopoverTrigger({ children, ...outer }: TriggerProps) {
  const { id, open, setOpen } = usePopover()
  const trigger = {
    "data-anchor": id,
    "aria-haspopup": "dialog",
    "aria-expanded": open,
    "aria-controls": `${id}-popover`,
    onClick: (e: React.MouseEvent) => {
      if (!e.defaultPrevented) setOpen(!open)
    },
  }
  return slot(children, trigger, outer)
}

export type PopoverContentProps = React.ComponentProps<"div"> & { side?: Side; align?: Align; shape?: ShapeName }

/** Give it a name with aria-label, or aria-labelledby pointing at a heading inside. */
export function PopoverContent({ side = "bottom", align = "center", shape, className, onKeyDown, onBlur, ...props }: PopoverContentProps) {
  const { id, open, setOpen } = usePopover()
  const round = useShape(shape)
  const popup = React.useRef<HTMLDivElement>(null)
  usePopup({ id, open, popupRef: popup, side, align, gap: 8 })
  useOutsidePress(id, open, popup, () => setOpen(false))

  React.useLayoutEffect(() => {
    const box = popup.current
    if (!box) return
    if (!open) {
      if (box.contains(document.activeElement)) findAnchor(id)?.focus({ preventScroll: true })
      return
    }
    const first = box.querySelector<HTMLElement>("[autofocus], input:not([type=hidden]), select, textarea")
    ;(first ?? box).focus({ preventScroll: true })
  }, [open, id])

  return (
    <div
      {...props}
      ref={popup}
      id={`${id}-popover`}
      role="dialog"
      popover="manual"
      tabIndex={-1}
      onKeyDown={(e) => {
        onKeyDown?.(e)
        if (e.key !== "Escape" || e.defaultPrevented) return
        e.preventDefault()
        e.stopPropagation()
        findAnchor(id)?.focus({ preventScroll: true })
        setOpen(false)
      }}
      onBlur={(e) => {
        onBlur?.(e)
        // Tabbing out of it closes it.
        const next = e.relatedTarget as Node | null
        if (next && !e.currentTarget.contains(next) && !findAnchor(id)?.contains(next)) setOpen(false)
      }}
      className={cn(
        "inset-auto m-0 h-auto [&:not(:popover-open)]:hidden w-72 max-w-[calc(100vw-1rem)] overflow-visible border border-border bg-background p-4 text-sm text-foreground shadow-lg outline-none",
        round.card,
        className
      )}
    />
  )
}

/** Wrap a single button that closes the popover. */
export function PopoverClose({ children, ...outer }: TriggerProps) {
  const { id, setOpen } = usePopover()
  const onClick = (e: React.MouseEvent) => {
    if (e.defaultPrevented) return
    findAnchor(id)?.focus({ preventScroll: true })
    setOpen(false)
  }
  return slot(children, { onClick }, outer)
}
