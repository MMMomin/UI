"use client"

import * as React from "react"
import { cn } from "@/lib/utils"
import { useShape, useSpring, type ShapeName } from "@/lib/feel"
import { StatusIcon } from "@/components/ui/status-icon"

export type InlineEditProps = Omit<React.ComponentProps<"span">, "onChange" | "defaultValue"> & {
  value: string
  /** Runs when the text changed. Return a promise to show that it is being saved. If it fails, the field opens again. */
  onSave: (next: string) => void | Promise<unknown>
  /** What it is, for example "Project name". */
  label: string
  /** Shown when there is no text. */
  placeholder?: string
  /** Allows saving without any text. */
  allowEmpty?: boolean
  maxLength?: number
  disabled?: boolean
  shape?: ShapeName
  failedLabel?: string
}

/** Text that turns into a field when pressed, in the same place and the same type. */
export function InlineEdit({
  value,
  onSave,
  label,
  placeholder = "Add text",
  allowEmpty = false,
  maxLength,
  disabled,
  shape,
  failedLabel = "Couldn't save. Try again.",
  className,
  ...props
}: InlineEditProps) {
  const round = useShape(shape)
  const [editing, setEditing] = React.useState(false)
  const [text, setText] = React.useState(value)
  const [state, setState] = React.useState<"idle" | "loading" | "success" | "error">("idle")
  const box = React.useRef<HTMLSpanElement>(null)
  const button = React.useRef<HTMLButtonElement>(null)
  const refocus = React.useRef(false)
  const timer = React.useRef(0)
  React.useEffect(() => () => clearTimeout(timer.current), [])

  const ring = useSpring(0, (v) => {
    if (box.current) box.current.style.outlineWidth = `${Math.max(0, v) * 3}px`
  }, 0.005)
  const shake = useSpring(0, (v) => {
    if (box.current) box.current.style.translate = v ? `${v}px` : ""
  }, 0.05)
  React.useLayoutEffect(() => {
    ring.to(editing ? 1 : 0, editing ? 1.2 : 2.5)
    if (!editing && refocus.current) button.current?.focus({ preventScroll: true })
    refocus.current = false
  }, [editing, ring])

  const no = () => {
    shake.kick(260)
    shake.to(0)
  }
  const open = () => {
    if (state === "loading") return
    setText(value)
    setState("idle")
    setEditing(true)
  }
  const save = async (viaKey: boolean) => {
    const next = text.trim()
    if (!next && !allowEmpty) {
      if (viaKey) return no()
      setEditing(false)
      return
    }
    refocus.current = viaKey
    setEditing(false)
    if (next === value) return
    const result = onSave(next)
    if (!(result instanceof Promise)) return
    setState("loading")
    try {
      await result
      setState("success")
      clearTimeout(timer.current)
      timer.current = window.setTimeout(() => setState("idle"), 1400)
    } catch {
      setState("error")
      setEditing(true)
      no()
    }
  }

  const shown = state === "loading" ? text : value
  // The field and the text share one grid cell, so the box is as wide as the words.
  const cell = "col-start-1 row-start-1 min-w-0 px-1.5 py-0.5 text-left [font:inherit] [letter-spacing:inherit]"
  return (
    <span {...props} className={cn("inline-flex max-w-full items-center gap-1.5 align-middle", className)}>
      <span
        ref={box}
        className={cn(
          "group/edit -mx-1.5 inline-grid min-w-0 border border-transparent outline-0 outline-solid outline-ring/30 transition-colors",
          round.small,
          editing ? "border-ring bg-background" : !disabled && "hover:bg-muted",
          state === "error" && "border-destructive outline-destructive/25"
        )}
      >
        {editing ? (
          <>
            <span aria-hidden="true" className={cn(cell, "invisible overflow-hidden pr-2 whitespace-pre")}>{text || placeholder}</span>
            <input
              autoFocus
              size={1}
              value={text}
              maxLength={maxLength}
              placeholder={placeholder}
              aria-label={label}
              aria-invalid={state === "error" || undefined}
              onFocus={(e) => e.target.select()}
              onChange={(e) => setText(e.target.value)}
              onBlur={() => void save(false)}
              onKeyDown={(e) => {
                if (e.nativeEvent.isComposing) return
                if (e.key === "Enter") {
                  e.preventDefault()
                  void save(true)
                } else if (e.key === "Escape") {
                  e.preventDefault()
                  e.stopPropagation()
                  refocus.current = true
                  setState("idle")
                  setEditing(false)
                }
              }}
              className={cn(cell, "w-full bg-transparent outline-none placeholder:text-muted-foreground")}
            />
          </>
        ) : (
          <button
            ref={button}
            type="button"
            disabled={disabled}
            aria-label={`${label}: ${shown || placeholder}`}
            onClick={open}
            className={cn(cell, "cursor-text truncate rounded-[inherit] outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-default", !shown && "text-muted-foreground")}
          >
            {shown || placeholder}
          </button>
        )}
      </span>
      {(state === "loading" || state === "success") && <StatusIcon key={state} status={state} className="size-4 text-muted-foreground" />}
      <span role="status" className={state === "error" ? "text-[13px] font-medium text-red-700 dark:text-red-400" : "sr-only"}>{state === "error" ? failedLabel : ""}</span>
    </span>
  )
}
