"use client"

import * as React from "react"
import { cn } from "@/lib/utils"
import {
  DropdownMenu,
  DropdownMenuAnchor,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuSub,
} from "@/components/ui/dropdown-menu"

type Point = { x: number; y: number }
const OpenContext = React.createContext<((point: Point) => void) | null>(null)

export function ContextMenu({ onOpenChange, children }: { onOpenChange?: (open: boolean) => void; children: React.ReactNode }) {
  const [open, setOpen] = React.useState(false)
  const [point, setPoint] = React.useState<Point>({ x: 0, y: 0 })
  const before = React.useRef<HTMLElement | null>(null)
  const change = (next: boolean) => {
    setOpen(next)
    onOpenChange?.(next)
  }
  const openAt = (next: Point) => {
    if (!open) before.current = document.activeElement as HTMLElement | null
    setPoint(next)
    change(true)
  }
  return (
    <DropdownMenu open={open} onOpenChange={change}>
      {/* The menu hands focus to its anchor when it closes. Pass it on to where it was. */}
      <DropdownMenuAnchor {...point} onFocus={() => before.current?.focus({ preventScroll: true })} />
      <OpenContext.Provider value={openAt}>{children}</OpenContext.Provider>
    </DropdownMenu>
  )
}

/** The area that can be right-clicked, or held on a touch screen. */
export function ContextMenuTrigger({
  className,
  onContextMenu,
  onKeyDown,
  onPointerDown,
  onPointerMove,
  onPointerUp,
  onPointerCancel,
  ...props
}: React.ComponentProps<"div">) {
  const openAt = React.useContext(OpenContext)
  if (!openAt) throw new Error("<ContextMenuTrigger> must be used inside <ContextMenu>.")
  const hold = React.useRef({ timer: 0, x: 0, y: 0 })
  const byKey = React.useRef(false)
  const letGo = () => clearTimeout(hold.current.timer)
  React.useEffect(() => letGo, [])

  return (
    <div
      tabIndex={0}
      {...props}
      onContextMenu={(e) => {
        onContextMenu?.(e)
        if (e.defaultPrevented) return
        e.preventDefault()
        letGo()
        // The menu key also sends this event, after we have already opened.
        if (byKey.current) byKey.current = false
        else openAt({ x: e.clientX, y: e.clientY })
      }}
      onKeyDown={(e) => {
        onKeyDown?.(e)
        byKey.current = e.key === "ContextMenu" || (e.shiftKey && e.key === "F10")
        if (!byKey.current) return
        const at = (e.target as HTMLElement).getBoundingClientRect()
        openAt({ x: at.left + Math.min(24, at.width / 2), y: at.top + Math.min(24, at.height / 2) })
      }}
      onPointerDown={(e) => {
        onPointerDown?.(e)
        byKey.current = false
        if (e.pointerType !== "touch") return
        const { clientX: x, clientY: y } = e
        letGo()
        hold.current = { x, y, timer: window.setTimeout(() => openAt({ x, y }), 500) }
      }}
      onPointerMove={(e) => {
        onPointerMove?.(e)
        if (Math.hypot(e.clientX - hold.current.x, e.clientY - hold.current.y) > 8) letGo()
      }}
      onPointerUp={(e) => { onPointerUp?.(e); letGo() }}
      onPointerCancel={(e) => { onPointerCancel?.(e); letGo() }}
      className={cn("outline-none [-webkit-touch-callout:none] focus-visible:ring-2 focus-visible:ring-ring pointer-coarse:select-none", className)}
    />
  )
}

export function ContextMenuContent(props: Omit<React.ComponentProps<typeof DropdownMenuContent>, "side" | "align">) {
  // No browser menu on top of ours.
  return <DropdownMenuContent onContextMenu={(e) => e.preventDefault()} {...props} />
}

export {
  DropdownMenuCheckboxItem as ContextMenuCheckboxItem,
  DropdownMenuGroup as ContextMenuGroup,
  DropdownMenuItem as ContextMenuItem,
  DropdownMenuRadioGroup as ContextMenuRadioGroup,
  DropdownMenuRadioItem as ContextMenuRadioItem,
  DropdownMenuSeparator as ContextMenuSeparator,
  DropdownMenuSub as ContextMenuSub,
}
