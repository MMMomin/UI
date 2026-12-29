"use client"

import * as React from "react"
import { cn } from "@/lib/utils"
import { useSpring } from "@/lib/feel"

const ItemContext = React.createContext({ current: false, enter: -1 })

export type BreadcrumbProps = React.ComponentProps<"nav"> & {
  /** With more items than this, the middle ones fold into a button. */
  maxItems?: number
  /** Goes between the items. A small arrow by default. */
  separator?: React.ReactNode
  /** Name of the button that shows the folded items, for screen readers. */
  expandLabel?: string
}

export function Breadcrumb({ maxItems, separator, expandLabel = "Show the full path", className, children, ...props }: BreadcrumbProps) {
  const list = React.useRef<HTMLOListElement>(null)
  const [expanded, setExpanded] = React.useState(false)
  const items = React.Children.toArray(children).filter((child) => React.isValidElement(child))
  const tail = Math.max(1, (maxItems ?? 0) - 1)
  const folded = !expanded && maxItems !== undefined && items.length > Math.max(2, maxItems)
  const hidden = items.length - 1 - tail

  // The button that was pressed is gone, so focus moves to the first item it revealed.
  React.useEffect(() => {
    if (expanded) list.current?.querySelectorAll<HTMLElement>("a")[1]?.focus()
  }, [expanded])

  const divider = (
    <span aria-hidden="true" className="text-muted-foreground/70">
      {separator ?? (
        <svg viewBox="0 0 16 16" className="size-3.5" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
          <path d="M6 3.5L10.5 8 6 12.5" />
        </svg>
      )}
    </span>
  )
  const row = (item: React.ReactNode, i: number, key: React.Key) => (
    <li key={key} className="flex min-w-0 items-center gap-1.5">
      {i > 0 && divider}
      <ItemContext.Provider value={{ current: i === items.length - 1, enter: expanded && i > 0 && i <= hidden ? i - 1 : -1 }}>
        {item}
      </ItemContext.Provider>
    </li>
  )

  return (
    <nav aria-label="Breadcrumb" {...props} className={cn("max-w-full", className)}>
      <ol ref={list} className="flex flex-wrap items-center gap-1.5 text-sm text-muted-foreground">
        {folded ? (
          <>
            {row(items[0], 0, "first")}
            <li className="flex items-center gap-1.5">
              {divider}
              <button
                type="button"
                aria-label={expandLabel}
                onClick={() => setExpanded(true)}
                className="grid h-6 cursor-pointer place-items-center rounded-sm px-1.5 outline-none transition-colors hover:bg-muted hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring"
              >
                …
              </button>
            </li>
            {items.slice(-tail).map((item, i) => row(item, items.length - tail + i, `tail-${i}`))}
          </>
        ) : (
          items.map((item, i) => row(item, i, i))
        )}
      </ol>
    </nav>
  )
}

export type BreadcrumbItemProps = Omit<React.ComponentProps<"a">, "href"> & {
  /** Where it leads. The last item is the current page and needs none. */
  href?: string
}

export function BreadcrumbItem({ href, className, children, ...props }: BreadcrumbItemProps) {
  const { current, enter } = React.useContext(ItemContext)
  const el = React.useRef<HTMLSpanElement>(null)
  // Items that were folded away slide in one after another.
  const slide = useSpring(1, (v) => {
    if (!el.current) return
    el.current.style.opacity = `${Math.max(0, Math.min(1, v))}`
    el.current.style.translate = v === 1 ? "" : `${-10 * (1 - v)}px`
  })
  React.useEffect(() => {
    if (enter < 0) return
    slide.jump(0)
    slide.to(1, 1 / (1 + 0.6 * enter))
  }, [enter, slide])

  return (
    <span ref={el} className="inline-flex min-w-0">
      {current || !href ? (
        <span aria-current={current ? "page" : undefined} className={cn("truncate", current && "font-medium text-foreground", className)}>
          {children}
        </span>
      ) : (
        <a
          {...props}
          href={href}
          className={cn("truncate rounded-sm outline-none transition-colors hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring", className)}
        >
          {children}
        </a>
      )}
    </span>
  )
}
