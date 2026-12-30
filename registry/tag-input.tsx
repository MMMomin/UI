"use client"

import * as React from "react"
import { cn } from "@/lib/utils"
import { useShape, useSpring, type ShapeName } from "@/lib/feel"
import { useField } from "@/lib/field"

export type TagInputProps = {
  value?: string[]
  defaultValue?: string[]
  onValueChange?: (tags: string[]) => void
  placeholder?: string
  /** No more tags than this. */
  max?: number
  /** Return a message to refuse a tag, or nothing to accept it. */
  check?: (tag: string) => string | undefined
  /** Sent with a form, once for each tag. */
  name?: string
  disabled?: boolean
  shape?: ShapeName
  className?: string
  id?: string
  "aria-label"?: string
  labels?: { remove: (tag: string) => string; added: (tag: string) => string; removed: (tag: string) => string; twice: (tag: string) => string }
}

const words = {
  remove: (tag: string) => `Remove ${tag}`,
  added: (tag: string) => `${tag} added`,
  removed: (tag: string) => `${tag} removed`,
  twice: (tag: string) => `${tag} is already there`,
}

/** Type a word and press Enter or a comma. Pasting a list adds them all. */
export function TagInput({
  value,
  defaultValue = [],
  onValueChange,
  placeholder,
  max = Infinity,
  check,
  name,
  disabled,
  shape,
  className,
  id,
  labels = words,
  "aria-label": label,
}: TagInputProps) {
  const field = useField()
  const round = useShape(shape)
  const [inner, setInner] = React.useState(defaultValue)
  const tags = value ?? inner
  const [text, setText] = React.useState("")
  const [note, setNote] = React.useState({ text: "", bad: false })
  const [bumped, setBumped] = React.useState({ tag: "", n: 0 })
  const box = React.useRef<HTMLDivElement>(null)
  const input = React.useRef<HTMLInputElement>(null)
  const messageId = React.useId()
  const ring = useSpring(0, (v) => {
    if (box.current) box.current.style.outlineWidth = `${Math.max(0, v) * 3}px`
  }, 0.005)

  const set = (next: string[]) => {
    if (value === undefined) setInner(next)
    onValueChange?.(next)
  }
  /** Adds what it can, and returns what is left in the field. */
  const add = (raw: string[]) => {
    const next = [...tags]
    let left = ""
    let message = { text: "", bad: false }
    for (const tag of raw.map((part) => part.trim()).filter(Boolean)) {
      const same = next.find((one) => one.toLowerCase() === tag.toLowerCase())
      const problem = check?.(tag)
      if (same) {
        setBumped((old) => ({ tag: same, n: old.n + 1 }))
        message = { text: labels.twice(same), bad: false }
      } else if (problem) {
        message = { text: problem, bad: true }
        left = tag
      } else if (next.length < max) {
        next.push(tag)
        message = { text: labels.added(tag), bad: false }
      } else left = tag
    }
    if (next.length !== tags.length) set(next)
    setNote(message)
    setText(left)
  }
  const remove = (tag: string) => {
    set(tags.filter((one) => one !== tag))
    setNote({ text: labels.removed(tag), bad: false })
    input.current?.focus({ preventScroll: true })
  }
  const invalid = field.invalid || note.bad

  return (
    <div className={cn("w-full", className)}>
      <div
        ref={box}
        onPointerDown={(e) => {
          if ((e.target as HTMLElement).closest("button, input")) return
          e.preventDefault()
          input.current?.focus()
        }}
        className={cn(
          "flex min-h-10 w-full cursor-text flex-wrap items-center gap-1.5 border border-input bg-background p-1.5 text-sm text-foreground outline-0 outline-solid outline-ring/30 transition-colors focus-within:border-ring hover:border-foreground/40",
          round.card,
          invalid && "border-destructive outline-destructive/25",
          disabled && "pointer-events-none opacity-50"
        )}
      >
        {tags.map((tag) => (
          <Tag key={tag} bump={bumped.tag === tag ? bumped.n : 0} corner={round.small} removeLabel={labels.remove(tag)} disabled={disabled} onRemove={() => remove(tag)}>{tag}</Tag>
        ))}
        <input
          ref={input}
          id={id ?? field.id}
          value={text}
          disabled={disabled}
          placeholder={tags.length ? undefined : placeholder}
          aria-label={label}
          aria-describedby={[field.describedBy, note.bad && messageId].filter(Boolean).join(" ") || undefined}
          aria-invalid={invalid || undefined}
          onChange={(e) => {
            const next = e.target.value
            // Phones often send the comma as text instead of a key.
            if (/[,，\n]/.test(next)) add(next.split(/[,，\n]/))
            else setText(next)
            if (note.bad) setNote({ text: "", bad: false })
          }}
          onPaste={(e) => {
            const pasted = e.clipboardData.getData("text")
            if (!/[,，\n\t]/.test(pasted)) return
            e.preventDefault()
            add((text + pasted).split(/[,，\n\t]/))
          }}
          onKeyDown={(e) => {
            if (e.nativeEvent.isComposing) return // still picking characters
            if (e.key === "Enter" && text.trim()) {
              e.preventDefault()
              add([text])
            } else if (e.key === "Backspace" && !text && tags.length) remove(tags[tags.length - 1])
          }}
          onFocus={() => ring.to(1, 1.6)}
          onBlur={() => {
            ring.to(0, 2.5)
            if (text.trim()) add([text])
          }}
          className="h-6 w-16 min-w-16 flex-1 bg-transparent px-1.5 text-base outline-none placeholder:text-muted-foreground sm:text-sm"
        />
        {name && tags.map((tag) => <input key={tag} type="hidden" name={name} value={tag} disabled={disabled} />)}
      </div>
      <p id={messageId} role="status" className={note.bad ? "pt-1.5 text-[13px] font-medium text-red-700 dark:text-red-400" : "sr-only"}>{note.text}</p>
    </div>
  )
}

function Tag({ bump, corner, removeLabel, disabled, onRemove, children }: { bump: number; corner: string; removeLabel: string; disabled?: boolean; onRemove: () => void; children: React.ReactNode }) {
  const el = React.useRef<HTMLSpanElement>(null)
  const pop = useSpring(1, (v, velocity, feel) => {
    const lean = Math.max(-0.15, Math.min(0.15, velocity * 0.015)) * feel.squash
    if (el.current) el.current.style.scale = `${v + lean} ${v - lean}`
  })
  React.useLayoutEffect(() => {
    pop.jump(0.6)
    pop.to(1)
  }, [pop])
  React.useEffect(() => {
    if (bump) pop.kick(4)
    pop.to(1)
  }, [bump, pop])
  return (
    <span ref={el} className={cn("inline-flex h-6 max-w-full items-center gap-0.5 bg-muted pr-0.5 pl-2 text-[13px] font-medium", corner)}>
      <span className="truncate">{children}</span>
      <button
        type="button"
        tabIndex={-1}
        aria-label={removeLabel}
        disabled={disabled}
        onClick={onRemove}
        className="relative grid size-5 shrink-0 cursor-pointer place-items-center rounded-sm text-muted-foreground outline-none before:absolute before:-inset-1 hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring"
      >
        <svg viewBox="0 0 16 16" className="size-3" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><path d="M4.5 4.5l7 7M11.5 4.5l-7 7" /></svg>
      </button>
    </span>
  )
}
