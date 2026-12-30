"use client"

import * as React from "react"
import { cn } from "@/lib/utils"
import { useShape, useSpring, type ShapeName } from "@/lib/feel"
import { useField } from "@/lib/field"
import { matches, useListbox } from "@/lib/listbox"
import { useOutsidePress, usePopup } from "@/lib/popup"
import { StatusIcon } from "@/components/ui/status-icon"

export type ComboboxOption = {
  value: string
  label: string
  /** Smaller text after the label. It can be searched too. */
  hint?: string
  /** Before the label. */
  icon?: React.ReactNode
  /** Options with the same group stand together under this heading. Keep them next to each other. */
  group?: string
  disabled?: boolean
}

const sizes = {
  sm: "min-h-8 px-2 text-base sm:text-xs",
  md: "min-h-10 px-2.5 text-base sm:text-sm",
  lg: "min-h-12 px-3.5 text-base",
}

type Base = {
  options: ComboboxOption[]
  placeholder?: string
  /** Shown when nothing matches. */
  emptyText?: string
  /** Runs as people type. With it, `options` are shown as they are, so you can search on a server. */
  onSearch?: (query: string) => void
  /** Offers to add what was typed when it isn't in the list. Return the new option. */
  onCreate?: (text: string) => ComboboxOption
  loading?: boolean
  /** Sent with a form under this name. */
  name?: string
  size?: keyof typeof sizes
  shape?: ShapeName
  disabled?: boolean
  /** Names for screen readers. */
  labels?: { clear: string; remove: (label: string) => string; create?: (text: string) => string }
  className?: string
  "aria-label"?: string
  "aria-invalid"?: boolean
}
export type ComboboxProps = Base &
  (
    | { multiple?: false; value?: string | null; defaultValue?: string | null; onValueChange?: (value: string | null) => void }
    | { multiple: true; value?: string[]; defaultValue?: string[]; onValueChange?: (value: string[]) => void }
  )

const asList = (value: string | string[] | null | undefined) => (Array.isArray(value) ? value : value ? [value] : [])

/** A select you can type in. With `multiple`, each choice becomes a tag. */
export function Combobox(props: ComboboxProps) {
  const {
    options,
    placeholder = "Search",
    emptyText = "Nothing found",
    onSearch,
    onCreate,
    loading = false,
    name,
    size = "md",
    shape,
    disabled,
    labels = { clear: "Clear", remove: (label) => `Remove ${label}` },
    className,
    multiple = false,
    value,
    defaultValue,
  } = props
  const field = useField()
  const id = React.useId()
  const round = useShape(shape)
  const invalid = props["aria-invalid"] ?? field.invalid
  const [inner, setInner] = React.useState(() => asList(defaultValue))
  const chosen = value !== undefined ? asList(value) : inner
  const [open, setOpen] = React.useState(false)
  // null while nobody is typing. The box then shows the chosen label.
  const [query, setQuery] = React.useState<string | null>(null)
  // Labels of past choices, for options that a server no longer sends.
  const [known, setKnown] = React.useState<Record<string, string>>({})
  const labelOf = (v: string) => options.find((option) => option.value === v)?.label ?? known[v] ?? v

  const frame = React.useRef<HTMLDivElement>(null)
  const input = React.useRef<HTMLInputElement>(null)
  const popup = React.useRef<HTMLDivElement>(null)
  const box = React.useRef<HTMLDivElement>(null)
  const arrow = React.useRef<SVGSVGElement>(null)
  const list = useListbox(box, open)

  const ring = useSpring(0, (v) => {
    if (frame.current) frame.current.style.outlineWidth = `${Math.max(0, v) * 3}px`
  }, 0.005)
  const turn = useSpring(0, (v) => {
    if (arrow.current) arrow.current.style.rotate = `${v * 180}deg`
  })
  React.useEffect(() => turn.to(open ? 1 : 0), [open, turn])
  React.useLayoutEffect(() => {
    if (open && popup.current && frame.current) popup.current.style.width = `${frame.current.offsetWidth}px`
  }, [open])
  usePopup({ id, open, popupRef: popup })
  const close = () => {
    setOpen(false)
    setQuery(null)
  }
  useOutsidePress(id, open, popup, close)

  // A stable key, so a new array each render doesn't add listeners again.
  const startKey = asList(defaultValue).join("\n")
  React.useEffect(() => {
    const form = input.current?.form
    const reset = () => {
      setInner(startKey ? startKey.split("\n") : [])
      setQuery(null)
    }
    form?.addEventListener("reset", reset)
    return () => form?.removeEventListener("reset", reset)
  }, [startKey])

  const shown = options
    .map((option, i) => ({ ...option, key: `${id}-o${i}` }))
    .filter((option) => onSearch || !query || matches(query, `${option.label} ${option.hint ?? ""}`))

  // Neighbors with the same group, under one heading.
  const groups: { name?: string; options: typeof shown }[] = []
  for (const option of shown) {
    const last = groups.at(-1)
    if (last && last.name === option.group) last.options.push(option)
    else groups.push({ name: option.group, options: [option] })
  }
  const fresh = query?.trim() ?? ""
  const canCreate = !!onCreate && !!fresh && !options.some((option) => option.label.toLowerCase() === fresh.toLowerCase())

  const show = () => {
    if (open || disabled) return
    const at = options.findIndex((option) => option.value === chosen[0])
    list.setActive(!multiple && at >= 0 ? `${id}-o${at}` : null)
    setOpen(true)
  }
  const set = (next: string[]) => {
    if (value === undefined) setInner(next)
    if (props.multiple) props.onValueChange?.(next)
    else props.onValueChange?.(next[0] ?? null)
  }
  const search = (text: string | null) => {
    setQuery(text)
    onSearch?.(text ?? "")
  }
  const pick = (option: ComboboxOption) => {
    setKnown((all) => ({ ...all, [option.value]: option.label }))
    if (!multiple) {
      set([option.value])
      close()
      return
    }
    set(chosen.includes(option.value) ? chosen.filter((v) => v !== option.value) : [...chosen, option.value])
    if (query) search("")
  }

  const single = multiple || !chosen.length ? "" : labelOf(chosen[0])

  return (
    <>
      {name && chosen.map((v) => <input key={v} type="hidden" name={name} value={v} disabled={disabled} />)}
      <div
        ref={frame}
        data-anchor={id}
        onMouseDown={(e) => {
          if (e.target === input.current) return
          e.preventDefault() // keeps the cursor in the box
          input.current?.focus()
        }}
        onClick={() => (open && query === null ? close() : show())}
        className={cn(
          "flex w-full cursor-text flex-wrap items-center gap-1.5 border border-input bg-background py-1 text-foreground outline-0 outline-solid outline-ring/30 transition-colors hover:border-foreground/40 focus-within:border-ring has-[input:disabled]:pointer-events-none has-[input:disabled]:opacity-50 has-[[aria-invalid=true]]:border-destructive has-[[aria-invalid=true]]:outline-destructive/25",
          sizes[size],
          size === "sm" ? round.small : multiple && round.medium === "rounded-full" ? "rounded-[20px]" : round.medium,
          className
        )}
      >
        {multiple &&
          chosen.map((v) => (
            <Tag key={v} corner={round.small} removeLabel={labels.remove(labelOf(v))} onRemove={() => set(chosen.filter((item) => item !== v))}>
              {labelOf(v)}
            </Tag>
          ))}
        <input
          ref={input}
          id={field.id}
          type="text"
          role="combobox"
          aria-label={props["aria-label"]}
          aria-describedby={field.describedBy}
          aria-invalid={invalid}
          aria-required={field.required || undefined}
          aria-expanded={open}
          aria-autocomplete="list"
          aria-controls={`${id}-list`}
          aria-activedescendant={open && list.active ? list.active : undefined}
          autoComplete="off"
          spellCheck={false}
          disabled={disabled}
          placeholder={multiple && chosen.length ? undefined : placeholder}
          value={query ?? single}
          onChange={(e) => {
            show()
            list.setActive(null) // back to the first match
            search(e.target.value)
          }}
          onFocus={() => ring.to(1, 1.6)}
          // On click, not on focus: Safari drops a selection made while the mouse is still down.
          onClick={(e) => { if (query === null) e.currentTarget.select() }}
          onBlur={() => {
            ring.to(0, 2.5)
            close()
          }}
          onKeyDown={(e) => {
            if (e.nativeEvent.isComposing) return
            if (e.key === "ArrowDown" || e.key === "ArrowUp") {
              e.preventDefault()
              if (open) list.move(e.key)
              else show()
            } else if (e.key === "Enter" && open) {
              e.preventDefault()
              if (shown.length || canCreate) list.press()
            } else if (e.key === "Escape" && open) {
              e.preventDefault()
              e.stopPropagation()
              close()
            } else if (e.key === "Backspace" && multiple && !query && chosen.length) {
              set(chosen.slice(0, -1))
            }
          }}
          className="w-16 min-w-16 flex-1 bg-transparent px-1 outline-none placeholder:text-muted-foreground"
        />
        <span className="ml-auto flex shrink-0 items-center gap-1 text-muted-foreground">
          {loading && <StatusIcon status="loading" className="size-4" />}
          {chosen.length > 0 && !field.required && !disabled && (
            <button
              type="button"
              tabIndex={-1}
              aria-label={labels.clear}
              onClick={(e) => {
                e.stopPropagation()
                set([])
                search(null)
              }}
              className="grid size-6 cursor-pointer place-items-center rounded-sm hover:bg-muted hover:text-foreground"
            >
              <svg viewBox="0 0 16 16" className="size-3.5" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" aria-hidden="true"><path d="M4 4l8 8M12 4l-8 8" /></svg>
            </button>
          )}
          <svg ref={arrow} viewBox="0 0 16 16" className="size-4 cursor-pointer" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M4 6l4 4 4-4" />
          </svg>
        </span>
      </div>
      <div
        ref={popup}
        popover="manual"
        onMouseDown={(e) => e.preventDefault()} // keeps the cursor in the box
        className={cn(
          "inset-auto m-0 h-auto [&:not(:popover-open)]:hidden max-h-[min(18rem,calc(100dvh-1rem))] overflow-x-hidden overflow-y-auto border border-border bg-background text-foreground shadow-lg",
          round.card
        )}
      >
        <div ref={box} id={`${id}-list`} role="listbox" aria-label={props["aria-label"]} aria-multiselectable={multiple || undefined} className="relative p-1">
          <span
            ref={list.bar}
            aria-hidden="true"
            className={cn(
              "pointer-events-none absolute inset-x-1 top-0 h-[max(8px,calc(var(--bottom)-var(--top)))] translate-y-(--top) bg-muted opacity-0 transition-opacity duration-100 data-on:opacity-100",
              round.small
            )}
          />
          {groups.map((group, g) => (
            <div key={group.name ?? g} role={group.name ? "group" : undefined} aria-labelledby={group.name ? `${id}-g${g}` : undefined}>
              {group.name && <div id={`${id}-g${g}`} className="relative px-2.5 pt-2 pb-1 text-xs font-semibold text-muted-foreground">{group.name}</div>}
              {group.options.map((option) => {
            const on = chosen.includes(option.value)
            return (
              <div
                key={option.value}
                id={option.key}
                role="option"
                aria-selected={on}
                aria-disabled={option.disabled || undefined}
                onPointerMove={() => { if (!option.disabled && list.active !== option.key) list.setActive(option.key) }}
                onClick={() => { if (!option.disabled) pick(option) }}
                className="relative flex cursor-pointer items-center gap-2.5 px-2.5 py-1.5 text-sm select-none aria-disabled:cursor-default aria-disabled:opacity-45"
              >
                {option.icon && <span className="grid size-4 shrink-0 place-items-center">{option.icon}</span>}
                <span className="min-w-0 flex-1 truncate">
                  {option.label}
                  {option.hint && <span className="ml-2 text-xs text-muted-foreground">{option.hint}</span>}
                </span>
                {on && <StatusIcon status="success" className="size-4" />}
              </div>
            )
              })}
            </div>
          ))}
          {canCreate && (
            <div
              id={`${id}-create`}
              role="option"
              aria-selected={false}
              onPointerMove={() => { if (list.active !== `${id}-create`) list.setActive(`${id}-create`) }}
              onClick={() => pick(onCreate!(fresh))}
              className="relative flex cursor-pointer items-center gap-2.5 px-2.5 py-1.5 text-sm select-none"
            >
              <svg viewBox="0 0 16 16" className="size-4 shrink-0 text-muted-foreground" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" aria-hidden="true"><path d="M8 3.5v9M3.5 8h9" /></svg>
              <span className="min-w-0 flex-1 truncate">{labels.create ? labels.create(fresh) : `Add "${fresh}"`}</span>
            </div>
          )}
        </div>
        <p role="status" className={cn("px-3 text-center text-sm text-muted-foreground", !shown.length && !canCreate && "pt-3 pb-5")}>
          {open && !shown.length && !canCreate ? (loading ? "…" : emptyText) : null}
        </p>
      </div>
    </>
  )
}

/** A choice that pops in. */
function Tag({ corner, removeLabel, onRemove, children }: { corner: string; removeLabel: string; onRemove: () => void; children: React.ReactNode }) {
  const el = React.useRef<HTMLSpanElement>(null)
  const pop = useSpring(1, (v) => {
    if (el.current) el.current.style.scale = v === 1 ? "" : `${Math.max(0, v)}`
  })
  React.useLayoutEffect(() => {
    pop.jump(0.6)
    pop.to(1)
  }, [pop])
  return (
    <span ref={el} className={cn("inline-flex max-w-full items-center gap-0.5 bg-muted py-0.5 pr-0.5 pl-2 text-[0.92em] font-medium", corner)}>
      <span className="truncate">{children}</span>
      <button
        type="button"
        tabIndex={-1}
        aria-label={removeLabel}
        onClick={(e) => { e.stopPropagation(); onRemove() }}
        className={cn("relative grid size-5 shrink-0 cursor-pointer place-items-center text-muted-foreground before:absolute before:-inset-1 hover:bg-foreground/10 hover:text-foreground", corner)}
      >
        <svg viewBox="0 0 16 16" className="size-3" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><path d="M4 4l8 8M12 4l-8 8" /></svg>
      </button>
    </span>
  )
}
