"use client"

import * as React from "react"
import { cn } from "@/lib/utils"
import { useShape, useSpring, type ShapeName } from "@/lib/feel"
import { Collapsible, CollapsibleContent } from "@/components/ui/collapsible"

export type TreeItem = {
  /** Different for every item in the tree. */
  id: string
  label: string
  icon?: React.ReactNode
  disabled?: boolean
  /** An empty list is a branch with nothing in it. Leave it out for a leaf. */
  children?: TreeItem[]
}

export type TreeViewProps = Omit<React.ComponentProps<"ul">, "onSelect" | "children"> & {
  items: TreeItem[]
  /** The chosen item. */
  value?: string
  defaultValue?: string
  onValueChange?: (id: string) => void
  /** Branches that start open. */
  defaultOpen?: string[]
  /** Shown in a branch with nothing in it. */
  emptyLabel?: string
  shape?: ShapeName
}

type Tree = {
  value?: string
  tab?: string
  open: Set<string>
  corner: string
  emptyLabel: string
  toggle: (id: string, open?: boolean) => void
  pick: (item: TreeItem) => void
}
const TreeContext = React.createContext<Tree | null>(null)

/** Folders inside folders, with all the keys of a file list. */
export function TreeView({ items, value, defaultValue, onValueChange, defaultOpen = [], emptyLabel = "Empty", shape, className, ...props }: TreeViewProps) {
  const round = useShape(shape)
  const [inner, setInner] = React.useState(defaultValue)
  const [open, setOpen] = React.useState(() => new Set(defaultOpen))
  const [last, setLast] = React.useState<string>()
  const root = React.useRef<HTMLUListElement>(null)
  const typed = React.useRef({ text: "", at: 0 })
  const chosen = value ?? inner

  const toggle = (id: string, next = !open.has(id)) => {
    const all = new Set(open)
    if (next) all.add(id)
    else all.delete(id)
    setOpen(all)
  }
  const pick = (item: TreeItem) => {
    if (item.disabled) return
    if (value === undefined) setInner(item.id)
    onValueChange?.(item.id)
  }
  // Tab reaches one row: the last one used, the chosen one, or the first.
  const seen: string[] = []
  const walk = (list: TreeItem[]) => list.forEach((item) => {
    seen.push(item.id)
    if (item.children && open.has(item.id)) walk(item.children)
  })
  walk(items)
  const tab = [last, chosen, seen[0]].find((id) => id !== undefined && seen.includes(id))

  const onKeyDown = (e: React.KeyboardEvent) => {
    const rows = [...(root.current?.querySelectorAll<HTMLElement>('[role="treeitem"]') ?? [])].filter((row) => seen.includes(row.dataset.id ?? ""))
    const row = (e.target as HTMLElement).closest<HTMLElement>('[role="treeitem"]')
    if (!row) return
    const at = rows.indexOf(row)
    const id = row.dataset.id!
    const expanded = row.getAttribute("aria-expanded")
    const go = (next?: HTMLElement | null) => next?.focus()
    if (e.key === "ArrowDown") go(rows[at + 1])
    else if (e.key === "ArrowUp") go(rows[at - 1])
    else if (e.key === "Home") go(rows[0])
    else if (e.key === "End") go(rows.at(-1))
    else if (e.key === "ArrowRight") {
      if (expanded === "false") toggle(id, true)
      else if (expanded === "true" && row.contains(rows[at + 1] ?? null)) go(rows[at + 1])
    } else if (e.key === "ArrowLeft") {
      if (expanded === "true") toggle(id, false)
      else go(row.parentElement?.closest<HTMLElement>('[role="treeitem"]'))
    } else if (e.key === "Enter" || e.key === " ") row.querySelector<HTMLElement>("[data-row]")?.click()
    else if (e.key.length === 1 && !e.ctrlKey && !e.metaKey && !e.altKey) {
      const now = Date.now()
      typed.current = { text: (now - typed.current.at < 600 ? typed.current.text : "") + e.key.toLowerCase(), at: now }
      const from = typed.current.text.length > 1 ? at : at + 1
      go([...rows.slice(from), ...rows.slice(0, from)].find((one) => one.dataset.label?.toLowerCase().startsWith(typed.current.text)))
    } else return
    e.preventDefault()
    e.stopPropagation()
  }

  return (
    <TreeContext.Provider value={{ value: chosen, tab, open, corner: round.small, emptyLabel, toggle, pick }}>
      <ul
        {...props}
        ref={root}
        role="tree"
        onKeyDown={onKeyDown}
        onFocus={(e) => setLast((e.target as HTMLElement).closest<HTMLElement>('[role="treeitem"]')?.dataset.id)}
        className={cn("w-full text-sm select-none", className)}
      >
        {items.map((item) => <Branch key={item.id} item={item} level={1} />)}
      </ul>
    </TreeContext.Provider>
  )
}

function Branch({ item, level }: { item: TreeItem; level: number }) {
  const tree = React.useContext(TreeContext)!
  const isBranch = item.children !== undefined
  const open = isBranch && tree.open.has(item.id)
  const chosen = tree.value === item.id
  const arrow = React.useRef<SVGSVGElement>(null)
  const turn = useSpring(open ? 1 : 0, (v) => {
    if (arrow.current) arrow.current.style.rotate = `${v * 90}deg`
  })
  React.useEffect(() => turn.to(open ? 1 : 0), [open, turn])
  const [start] = React.useState(open ? 90 : 0)
  return (
    <li
      role="treeitem"
      data-id={item.id}
      data-label={item.label}
      aria-label={item.label}
      aria-level={level}
      aria-expanded={isBranch ? open : undefined}
      aria-selected={chosen}
      aria-disabled={item.disabled || undefined}
      tabIndex={tree.tab === item.id ? 0 : -1}
      className="outline-none"
    >
      <div
        data-row=""
        onClick={() => {
          if (item.disabled) return
          if (isBranch) tree.toggle(item.id)
          tree.pick(item)
        }}
        style={{ paddingLeft: (level - 1) * 18 + 6 }}
        className={cn(
          "flex h-8 cursor-pointer items-center gap-1.5 pr-2 transition-colors [[role=treeitem]:focus-visible>&]:ring-2 [[role=treeitem]:focus-visible>&]:ring-ring [[role=treeitem]:focus-visible>&]:ring-inset",
          tree.corner,
          chosen ? "bg-primary/12 font-medium text-[color-mix(in_oklab,var(--primary)_75%,var(--foreground))]" : "hover:bg-muted",
          item.disabled && "cursor-default opacity-50"
        )}
      >
        {isBranch ? (
          <svg ref={arrow} style={{ rotate: `${start}deg` }} viewBox="0 0 16 16" className="size-4 shrink-0 text-muted-foreground" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M6 4l4 4-4 4" /></svg>
        ) : <span className="size-4 shrink-0" />}
        {item.icon && <span aria-hidden="true" className="grid size-4 shrink-0 place-items-center">{item.icon}</span>}
        <span className="truncate">{item.label}</span>
      </div>
      {isBranch && (
        <Collapsible open={open}>
          <CollapsibleContent>
            {item.children!.length ? (
              <ul role="group">{item.children!.map((child) => <Branch key={child.id} item={child} level={level + 1} />)}</ul>
            ) : <p style={{ paddingLeft: level * 18 + 28 }} className="py-1.5 text-[13px] text-muted-foreground">{tree.emptyLabel}</p>}
          </CollapsibleContent>
        </Collapsible>
      )}
    </li>
  )
}
