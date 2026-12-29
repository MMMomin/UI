"use client"

import * as React from "react"
import { cn } from "@/lib/utils"
import { useSpring } from "@/lib/feel"
import { slot } from "@/lib/slot"

type CollapsibleState = { id: string; open: boolean; toggle: () => void }
const CollapsibleContext = React.createContext<CollapsibleState | null>(null)
function useCollapsible() {
  const context = React.useContext(CollapsibleContext)
  if (!context) throw new Error("Collapsible parts must be used inside <Collapsible>.")
  return context
}

export type CollapsibleProps = React.ComponentProps<"div"> & {
  open?: boolean
  defaultOpen?: boolean
  onOpenChange?: (open: boolean) => void
}

/** One thing that opens and closes. For a set of them, use Accordion. */
export function Collapsible({ open, defaultOpen = false, onOpenChange, className, ...props }: CollapsibleProps) {
  const id = React.useId()
  const [inner, setInner] = React.useState(defaultOpen)
  const shown = open ?? inner
  const toggle = () => {
    if (open === undefined) setInner(!shown)
    onOpenChange?.(!shown)
  }
  return (
    <CollapsibleContext.Provider value={{ id, open: shown, toggle }}>
      <div {...props} data-open={shown || undefined} className={cn("group/collapsible w-full", className)} />
    </CollapsibleContext.Provider>
  )
}

/** Wrap a single button. */
export function CollapsibleTrigger({ children, ...outer }: Omit<React.HTMLAttributes<HTMLElement>, "children"> & { children: React.ReactElement }) {
  const { id, open, toggle } = useCollapsible()
  const trigger = {
    "aria-expanded": open,
    "aria-controls": `${id}-content`,
    onClick: (e: React.MouseEvent) => {
      if (!e.defaultPrevented) toggle()
    },
  }
  return slot(children, trigger, outer)
}

export function CollapsibleContent({ className, children, ...props }: React.ComponentProps<"div">) {
  const { id, open } = useCollapsible()
  const outer = React.useRef<HTMLDivElement>(null)
  const inner = React.useRef<HTMLDivElement>(null)
  const [start] = React.useState(open)
  // 0 = closed, 1 = the content's own height. At rest it goes back to automatic height.
  const room = useSpring(start ? 1 : 0, (v, velocity) => {
    if (!outer.current || !inner.current) return
    const resting = velocity === 0
    outer.current.style.height = resting && v === 1 ? "auto" : `${Math.max(0, v) * inner.current.offsetHeight}px`
    outer.current.style.visibility = resting && v === 0 ? "hidden" : "visible"
    inner.current.style.opacity = `${Math.max(0, Math.min(1, v * 1.4 - 0.2))}`
  })
  React.useEffect(() => room.to(open ? 1 : 0, open ? 1 : 1.6), [open, room])
  return (
    <div
      ref={outer}
      id={`${id}-content`}
      style={{ height: start ? "auto" : 0, visibility: start ? "visible" : "hidden" }}
      className="overflow-hidden"
    >
      <div {...props} ref={inner} className={className}>{children}</div>
    </div>
  )
}
