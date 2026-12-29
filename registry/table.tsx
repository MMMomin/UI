"use client"

import * as React from "react"
import { cn } from "@/lib/utils"
import { useShape, useSpring, type ShapeName } from "@/lib/feel"

type TableState = { cell: string; animated: boolean; sticky: boolean; ready: React.RefObject<boolean> }
const TableContext = React.createContext<TableState | null>(null)
function useTable() {
  const context = React.useContext(TableContext)
  if (!context) throw new Error("Table parts must be used inside <Table>.")
  return context
}

export type TableProps = React.ComponentProps<"table"> & {
  size?: "sm" | "md"
  /** Frames draws a border around it. */
  variant?: "plain" | "framed"
  /** Rows glide to their new place when the order changes. Turn it off for hundreds of rows. */
  animated?: boolean
  /** Limits the height. The rows scroll and the header stays. */
  maxHeight?: number | string
  shape?: ShapeName
}

export function Table({ size = "md", variant = "plain", animated = true, maxHeight, shape, className, ...props }: TableProps) {
  const round = useShape(shape)
  const table = React.useRef<HTMLTableElement>(null)
  const view = React.useRef<HTMLDivElement>(null)
  const ready = React.useRef(false)
  const [scrolls, setScrolls] = React.useState(false)
  React.useEffect(() => {
    ready.current = true
  }, [])
  // A table that scrolls has to be reachable with the keyboard.
  React.useEffect(() => {
    const el = view.current
    if (!el || !table.current) return
    const check = () => setScrolls(el.scrollWidth > el.clientWidth + 1 || el.scrollHeight > el.clientHeight + 1)
    const watch = new ResizeObserver(check)
    watch.observe(el)
    watch.observe(table.current)
    return () => watch.disconnect()
  }, [])

  return (
    <TableContext.Provider value={{ cell: size === "sm" ? "px-3 py-1.5" : "px-4 py-3", animated, sticky: maxHeight !== undefined, ready }}>
      <div
        ref={view}
        tabIndex={scrolls ? 0 : undefined}
        role={scrolls ? "group" : undefined}
        aria-label={scrolls ? (props["aria-label"] ?? "Table") : undefined}
        style={{ maxHeight }}
        className={cn(
          "relative w-full overflow-auto outline-none focus-visible:ring-2 focus-visible:ring-ring",
          variant === "framed" && ["border border-border bg-background", round.card]
        )}
      >
        <table {...props} ref={table} className={cn("w-full border-separate border-spacing-0 text-left text-foreground", size === "sm" ? "text-xs" : "text-sm", className)} />
      </div>
    </TableContext.Provider>
  )
}

export function TableHeader({ className, ...props }: React.ComponentProps<"thead">) {
  const { sticky } = useTable()
  return <thead {...props} className={cn(sticky && "sticky top-0 z-10 bg-background", className)} />
}

export function TableBody({ className, ...props }: React.ComponentProps<"tbody">) {
  return <tbody {...props} className={cn("[&>tr:last-child>*]:border-b-0", className)} />
}

export function TableFooter({ className, ...props }: React.ComponentProps<"tfoot">) {
  return <tfoot {...props} className={cn("bg-muted/50 font-semibold [&>tr>*]:border-t [&>tr>*]:border-b-0", className)} />
}

export type TableRowProps = React.ComponentProps<"tr"> & { selected?: boolean }

/** Give each row a stable key. That is how it knows where it came from. */
export function TableRow({ selected, className, ...props }: TableRowProps) {
  const { animated, ready } = useTable()
  const el = React.useRef<HTMLTableRowElement>(null)
  const last = React.useRef<{ top: number; width: number } | null>(null)
  const y = useSpring(0, (v) => {
    if (!el.current) return
    el.current.style.translate = v ? `0 ${v}px` : ""
    // The row that travels furthest passes in front.
    el.current.style.zIndex = v ? `${Math.min(9, Math.ceil(Math.abs(v) / 40))}` : ""
  }, 0.05)

  React.useLayoutEffect(() => {
    if (!el.current) return
    const now = { top: el.current.offsetTop, width: el.current.closest("table")?.offsetWidth ?? 0 }
    const old = last.current
    last.current = now
    if (!animated) return
    if (!old) {
      // Rows added later arrive. The first ones are just there.
      if (ready.current) el.current.animate([{ opacity: 0 }, { opacity: 1 }], 200)
      return
    }
    // A resize moves rows too, but that isn't a new order.
    if (old.top === now.top || old.width !== now.width) return
    y.jump(y.value + old.top - now.top)
    y.to(0)
  })

  return (
    <tr
      {...props}
      ref={el}
      aria-selected={selected}
      className={cn("relative transition-colors", props.onClick && "cursor-pointer", "[tbody>&]:hover:bg-muted/50", selected && "bg-primary/8 [tbody>&]:hover:bg-primary/12", className)}
    />
  )
}

export type TableHeadProps = React.ComponentProps<"th"> & {
  /** The current order of this column. Pass false when it can be sorted but isn't. */
  sort?: "asc" | "desc" | false
  onSort?: () => void
}

export function TableHead({ sort, onSort, className, children, ...props }: TableHeadProps) {
  const { cell } = useTable()
  const arrow = React.useRef<SVGSVGElement>(null)
  const [start] = React.useState(sort === "desc" ? 1 : 0)
  const turn = useSpring(start, (v) => {
    if (arrow.current) arrow.current.style.rotate = `${v * 180}deg`
  })
  React.useEffect(() => {
    if (sort) turn.to(sort === "desc" ? 1 : 0)
  }, [sort, turn])

  return (
    <th
      scope="col"
      {...props}
      aria-sort={sort === "asc" ? "ascending" : sort === "desc" ? "descending" : sort === false ? "none" : undefined}
      className={cn("border-b border-border font-semibold whitespace-nowrap text-muted-foreground", cell, className)}
    >
      {onSort ? (
        <button
          type="button"
          onClick={onSort}
          className={cn("group/sort -mx-1 inline-flex align-middle in-[.text-right]:flex-row-reverse cursor-pointer items-center gap-1 rounded-sm px-1 outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring", sort && "text-foreground")}
        >
          {children}
          <svg
            ref={arrow}
            style={{ rotate: `${start * 180}deg` }}
            viewBox="0 0 16 16"
            className={cn("size-3.5 transition-opacity", sort ? "opacity-100" : "opacity-0 group-hover/sort:opacity-50 group-focus-visible/sort:opacity-50")}
            fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"
          >
            <path d="M8 12.5v-9M4.5 7L8 3.5 11.5 7" />
          </svg>
        </button>
      ) : (
        children
      )}
    </th>
  )
}

export function TableCell({ className, ...props }: React.ComponentProps<"td">) {
  const { cell } = useTable()
  return <td {...props} className={cn("border-b border-border", cell, className)} />
}

export function TableCaption({ className, ...props }: React.ComponentProps<"caption">) {
  return <caption {...props} className={cn("caption-bottom py-3 text-sm text-muted-foreground", className)} />
}
