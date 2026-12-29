"use client"

import * as React from "react"
import { cn } from "@/lib/utils"
import { useShape, useSpring, type ShapeName } from "@/lib/feel"
import { matches, useListbox } from "@/lib/listbox"
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog"

type CommandState = {
  id: string
  query: string
  setQuery: (query: string) => void
  list: ReturnType<typeof useListbox>
  box: React.RefObject<HTMLDivElement | null>
  corner: string
}
const CommandContext = React.createContext<CommandState | null>(null)
const CloseContext = React.createContext<(() => void) | null>(null)
function useCommand() {
  const context = React.useContext(CommandContext)
  if (!context) throw new Error("Command parts must be used inside <Command>.")
  return context
}

const MAX = 320 // tallest the list gets, in pixels

export type CommandProps = React.ComponentProps<"div"> & { shape?: ShapeName }

/** A search box over a list of actions. */
export function Command({ shape, className, ...props }: CommandProps) {
  const id = React.useId()
  const round = useShape(shape)
  const box = React.useRef<HTMLDivElement>(null)
  const [query, setQuery] = React.useState("")
  const list = useListbox(box, true)
  return (
    <CommandContext.Provider value={{ id, query, setQuery, list, box, corner: round.small }}>
      <div
        {...props}
        className={cn("w-full overflow-hidden border border-border bg-background text-foreground", round.panel, className)}
      />
    </CommandContext.Provider>
  )
}

export type CommandInputProps = Omit<React.ComponentProps<"input">, "value" | "defaultValue"> & {
  /** Runs as people type, for searching on a server. */
  onQueryChange?: (query: string) => void
}

export function CommandInput({ onQueryChange, onKeyDown, className, placeholder = "Search", ...props }: CommandInputProps) {
  const { id, query, setQuery, list } = useCommand()
  return (
    <div className="flex items-center gap-2.5 border-b border-border px-4">
      <svg viewBox="0 0 16 16" className="size-4 shrink-0 text-muted-foreground" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" aria-hidden="true">
        <circle cx="7" cy="7" r="4.5" /><path d="M10.5 10.5l3 3" />
      </svg>
      <input
        aria-label={placeholder}
        {...props}
        type="text"
        role="combobox"
        aria-expanded="true"
        aria-autocomplete="list"
        aria-controls={`${id}-list`}
        aria-activedescendant={list.active ?? undefined}
        autoComplete="off"
        spellCheck={false}
        placeholder={placeholder}
        value={query}
        onChange={(e) => {
          setQuery(e.target.value)
          list.setActive(null) // back to the best match
          onQueryChange?.(e.target.value)
        }}
        onKeyDown={(e) => {
          onKeyDown?.(e)
          if (e.nativeEvent.isComposing) return
          if (list.move(e.key)) e.preventDefault()
          else if (e.key === "Enter") {
            e.preventDefault()
            list.press()
          }
        }}
        className={cn("h-12 min-w-0 flex-1 bg-transparent text-base outline-none placeholder:text-muted-foreground sm:text-sm", className)}
      />
      <span className="sr-only" aria-live="polite">{query && `${list.count} results`}</span>
    </div>
  )
}

/** Springs to its new height as results come and go. */
export function CommandList({ className, children, ...props }: React.ComponentProps<"div">) {
  const { id, list, box, corner } = useCommand()
  const view = React.useRef<HTMLDivElement>(null)
  const height = useSpring(0, (v) => {
    if (view.current) view.current.style.height = `${Math.max(0, v)}px`
  }, 0.05)
  React.useLayoutEffect(() => {
    const el = box.current
    if (!el) return
    const fit = (first: boolean) => {
      if (!view.current) return
      const full = el.offsetHeight
      view.current.style.overflowY = full > MAX ? "auto" : "hidden"
      if (first || height.target === 0) height.jump(Math.min(MAX, full))
      else height.to(Math.min(MAX, full), 1.4)
    }
    fit(true)
    const watch = new ResizeObserver(() => fit(false))
    watch.observe(el)
    return () => watch.disconnect()
  }, [box, height])

  return (
    <div ref={view}>
      <div {...props} ref={box} id={`${id}-list`} role="listbox" aria-label={props["aria-label"] ?? "Results"} className={cn("relative p-1.5", className)}>
        <span
          ref={list.bar}
          aria-hidden="true"
          className={cn(
            "pointer-events-none absolute inset-x-1.5 top-0 h-[max(8px,calc(var(--bottom)-var(--top)))] translate-y-(--top) bg-muted opacity-0 transition-opacity duration-100 data-on:opacity-100",
            corner
          )}
        />
        {children}
      </div>
    </div>
  )
}

/** Shown when nothing matches. */
export function CommandEmpty({ className, ...props }: React.ComponentProps<"div">) {
  const { query, list } = useCommand()
  if (list.count || !query) return null
  return <div {...props} role="presentation" className={cn("py-8 text-center text-sm text-muted-foreground", className)} />
}

/** Hides itself while none of its items match. */
export function CommandGroup({ label, className, children, ...props }: React.ComponentProps<"div"> & { label: string }) {
  const id = React.useId()
  return (
    <div {...props} role="group" aria-labelledby={id} className={cn("[&:not(:has([role=option]))]:hidden", className)}>
      <div id={id} className="relative px-2.5 pt-2 pb-1 text-xs font-semibold text-muted-foreground">{label}</div>
      {children}
    </div>
  )
}

/** The words inside some content, for matching. */
const wordsIn = (node: React.ReactNode): string =>
  React.Children.toArray(node)
    .map((child) =>
      typeof child === "string" || typeof child === "number"
        ? String(child)
        : React.isValidElement<{ children?: React.ReactNode }>(child)
          ? wordsIn(child.props.children)
          : ""
    )
    .join(" ")

export type CommandItemProps = Omit<React.ComponentProps<"div">, "onSelect"> & {
  onSelect?: () => void
  /** Other words that should find this item. */
  keywords?: string[]
  icon?: React.ReactNode
  /** A key hint, for example ⌘P. It doesn't set up the key itself. */
  shortcut?: string
  disabled?: boolean
  /** Always shown, for results that a server has already filtered. */
  keep?: boolean
}

export function CommandItem({ onSelect, keywords = [], icon, shortcut, disabled, keep, className, children, ...props }: CommandItemProps) {
  const { query, list } = useCommand()
  const close = React.useContext(CloseContext)
  const id = React.useId()
  if (!keep && !matches(query, [wordsIn(children), ...keywords].join(" "))) return null
  return (
    <div
      {...props}
      id={id}
      role="option"
      aria-selected={list.active === id}
      aria-disabled={disabled || undefined}
      onMouseDown={(e) => e.preventDefault()} // keeps the cursor in the search box
      onPointerMove={() => { if (!disabled && list.active !== id) list.setActive(id) }}
      onClick={() => {
        if (disabled) return
        close?.()
        onSelect?.()
      }}
      className={cn(
        "relative flex cursor-pointer items-center gap-2.5 px-2.5 py-2 text-sm select-none aria-disabled:cursor-default aria-disabled:opacity-45",
        className
      )}
    >
      {icon !== undefined && <span className="grid size-4 shrink-0 place-items-center text-muted-foreground">{icon}</span>}
      <span className="min-w-0 flex-1 truncate">{children}</span>
      {shortcut && <kbd className="pl-4 font-sans text-xs text-muted-foreground">{shortcut}</kbd>}
    </div>
  )
}

export type CommandDialogProps = {
  open: boolean
  onOpenChange: (open: boolean) => void
  /** A letter that opens it together with ⌘ or Ctrl. */
  hotkey?: string
  /** Its name, for screen readers. */
  title?: string
  shape?: ShapeName
  children: React.ReactNode
}

/** The same in a dialog. It starts empty each time, and closes when something is chosen. */
export function CommandDialog({ open, onOpenChange, hotkey, title = "Search", shape, children }: CommandDialogProps) {
  const [was, setWas] = React.useState(open)
  const [round, setRound] = React.useState(0)
  if (was !== open) {
    setWas(open)
    if (open) setRound(round + 1)
  }
  const latest = React.useRef({ open, onOpenChange })
  React.useEffect(() => {
    latest.current = { open, onOpenChange }
  })
  React.useEffect(() => {
    if (!hotkey) return
    const press = (e: KeyboardEvent) => {
      if (e.key.toLowerCase() !== hotkey.toLowerCase() || !(e.metaKey || e.ctrlKey) || e.shiftKey || e.altKey) return
      e.preventDefault()
      latest.current.onOpenChange(!latest.current.open)
    }
    document.addEventListener("keydown", press)
    return () => document.removeEventListener("keydown", press)
  }, [hotkey])

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent size="md" shape={shape} className="mt-[10vh] self-start overflow-hidden p-0">
        <DialogTitle className="sr-only">{title}</DialogTitle>
        <CloseContext.Provider value={() => onOpenChange(false)}>
          <Command key={round} shape={shape} className="border-0">{children}</Command>
        </CloseContext.Provider>
      </DialogContent>
    </Dialog>
  )
}
