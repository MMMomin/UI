"use client"

import * as React from "react"
import { cn } from "@/lib/utils"
import { useShape, useSpring, type ShapeName } from "@/lib/feel"
import { FieldContext, useField } from "@/lib/field"
import { StatusIcon } from "@/components/ui/status-icon"

/** Label, hint and error for one control. It connects them for screen readers. */
export function Field({
  label,
  hint,
  error,
  required,
  optional,
  className,
  children,
}: {
  label: React.ReactNode
  hint?: React.ReactNode
  error?: React.ReactNode
  required?: boolean
  /** Text to show next to the label, for example "Optional". */
  optional?: string
  className?: string
  children: React.ReactNode
}) {
  const id = React.useId()
  const invalid = Boolean(error)
  const describedBy = [hint && `${id}-hint`, invalid && `${id}-error`].filter(Boolean).join(" ") || undefined

  // Keep the last message while its space closes.
  const [message, setMessage] = React.useState(error)
  if (error && error !== message) setMessage(error)

  const row = React.useRef<HTMLDivElement>(null)
  const text = React.useRef<HTMLParagraphElement>(null)
  const [start] = React.useState(invalid)
  const room = useSpring(start ? 1 : 0, (v, velocity) => {
    if (!row.current || !text.current) return
    const resting = velocity === 0
    // At rest the height is free again, so a message that wraps later isn't cut off.
    row.current.style.height = resting && v === 1 ? "auto" : `${Math.max(0, v) * text.current.offsetHeight}px`
    row.current.style.opacity = `${Math.max(0, Math.min(1, v))}`
    // Hidden once closed, so screen readers don't find the old message.
    row.current.style.visibility = resting && v === 0 ? "hidden" : "visible"
  })
  React.useLayoutEffect(() => {
    // Shown before it moves, so the new message is announced.
    if (invalid && row.current) row.current.style.visibility = "visible"
    room.to(invalid ? 1 : 0)
  }, [invalid, room])

  return (
    <div className={cn("grid w-full grid-cols-[minmax(0,1fr)]", className)}>
      <div className="mb-1.5 flex items-baseline justify-between gap-3">
        <label htmlFor={id} id={`${id}-label`} className="text-sm font-semibold">
          {label}
          {required && <span aria-hidden="true" className="ml-0.5 text-red-700 dark:text-red-400">*</span>}
        </label>
        {optional && <span className="text-xs text-muted-foreground">{optional}</span>}
      </div>
      <FieldContext.Provider value={{ id, labelId: `${id}-label`, describedBy, invalid, required }}>
        {children}
      </FieldContext.Provider>
      {hint && <p id={`${id}-hint`} className="mt-1.5 text-[13px] text-muted-foreground">{hint}</p>}
      <div ref={row} className="overflow-hidden" style={{ height: start ? "auto" : 0, visibility: start ? "visible" : "hidden" }}>
        <p ref={text} id={`${id}-error`} role="alert" className="pt-1.5 text-[13px] font-medium text-red-700 dark:text-red-400">
          {invalid || message ? message : null}
        </p>
      </div>
    </div>
  )
}

const sizes = {
  sm: "min-h-8 px-2.5 text-base sm:text-xs",
  md: "min-h-10 px-3 text-base sm:text-sm",
  lg: "min-h-12 px-4 text-base",
}

const surface =
  "flex w-full items-center gap-2 border border-input bg-background text-foreground outline-0 outline-solid outline-ring/30 transition-colors hover:border-foreground/40 focus-within:border-ring has-[:disabled]:pointer-events-none has-[:disabled]:opacity-50 has-[input:read-only]:bg-muted has-[[aria-invalid=true]]:border-destructive has-[[aria-invalid=true]]:outline-destructive/25"

/** The focus ring springs open, and turning invalid shakes the box once. */
function useSurface(invalid: boolean) {
  const box = React.useRef<HTMLSpanElement>(null)
  const ring = useSpring(0, (v) => {
    if (box.current) box.current.style.outlineWidth = `${Math.max(0, v) * 3}px`
  }, 0.005)
  const shake = useSpring(0, (v) => {
    if (box.current) box.current.style.translate = v ? `${v}px` : ""
  }, 0.05)
  const before = React.useRef(invalid)
  React.useEffect(() => {
    if (invalid && !before.current) {
      shake.kick(260)
      shake.to(0)
    }
    before.current = invalid
  }, [invalid, shake])
  return { box, focus: () => ring.to(1, 1.6), blur: () => ring.to(0, 2.5) }
}

export type InputProps = Omit<React.ComponentProps<"input">, "size"> & {
  size?: keyof typeof sizes
  /** Before the text: an icon or a prefix such as https:// */
  start?: React.ReactNode
  /** After the text: a unit, a counter or a small button. */
  end?: React.ReactNode
  status?: "idle" | "loading" | "success"
  /** Adds a cross that empties the field. Escape does the same. */
  clearable?: boolean
  /** Shows how many characters are used. Set maxLength for the limit. */
  count?: boolean
  /** Name of the clear button, for screen readers. */
  clearLabel?: string
  /** Corners for this input only. Set them for all components on FeelProvider. */
  shape?: ShapeName
}

/** What is typed now, also when nobody controls the value. */
function useTyped(box: React.RefObject<HTMLElement | null>, value: unknown, defaultValue: unknown) {
  const [typed, setTyped] = React.useState(() => String(defaultValue ?? ""))
  const start = String(defaultValue ?? "")
  React.useEffect(() => {
    const form = box.current?.closest("form")
    const reset = () => setTyped(start)
    form?.addEventListener("reset", reset)
    return () => form?.removeEventListener("reset", reset)
  }, [box, start])
  return [value === undefined ? typed : String(value ?? ""), setTyped] as const
}

const Count = ({ used, max }: { used: number; max?: number }) => (
  <span className={cn("text-xs tabular-nums", max && used >= max ? "font-semibold text-red-700 dark:text-red-400" : "text-muted-foreground")}>
    {max ? `${used}/${max}` : used}
  </span>
)

const small =
  "relative grid size-6 shrink-0 cursor-pointer place-items-center rounded-sm text-muted-foreground outline-none before:absolute before:-inset-1.5 hover:bg-muted hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring"

/** Pops in when there is something to clear. */
function ClearButton({ shown, label, onClear }: { shown: boolean; label: string; onClear: () => void }) {
  const el = React.useRef<HTMLButtonElement>(null)
  const [begins] = React.useState(shown ? 1 : 0)
  const pop = useSpring(begins, (v) => {
    if (!el.current) return
    el.current.style.scale = `${Math.max(0, v)}`
    el.current.style.visibility = v > 0.02 ? "visible" : "hidden"
  })
  React.useEffect(() => pop.to(shown ? 1 : 0, shown ? 1 : 2.5), [shown, pop])
  return (
    <button
      ref={el}
      type="button"
      tabIndex={-1}
      aria-label={label}
      style={{ scale: begins, visibility: begins ? "visible" : "hidden" }}
      onMouseDown={(e) => e.preventDefault()} // keeps the cursor in the field
      onClick={onClear}
      className={small}
    >
      <svg viewBox="0 0 16 16" className="size-3.5" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" aria-hidden="true"><path d="M4 4l8 8M12 4l-8 8" /></svg>
    </button>
  )
}

export function Input({
  size = "md",
  start,
  end,
  status = "idle",
  clearable = false,
  count = false,
  clearLabel = "Clear",
  shape,
  className,
  onFocus,
  onBlur,
  onInput,
  onKeyDown,
  ...props
}: InputProps) {
  const field = useField()
  const round = useShape(shape)
  const invalid = Boolean(props["aria-invalid"] ?? field.invalid)
  const { box, focus, blur } = useSurface(invalid)
  const [text, setTyped] = useTyped(box, props.value, props.defaultValue)
  const clear = () => {
    const input = box.current?.querySelector("input")
    if (!input) return
    // Through the browser's own setter, so onChange runs as if someone deleted the text.
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")?.set?.call(input, "")
    input.dispatchEvent(new Event("input", { bubbles: true }))
    input.focus()
  }
  const canClear = clearable && text !== "" && !props.disabled && !props.readOnly
  return (
    <span
      ref={box}
      onClick={(e) => {
        // Pressing the icon or prefix should land in the field too.
        if (!(e.target as HTMLElement).closest("button, a, input, select")) e.currentTarget.querySelector("input")?.focus()
      }}
      className={cn(surface, sizes[size], size === "sm" ? round.small : round.medium, className)}
    >
      {start && <span className="flex shrink-0 items-center text-muted-foreground">{start}</span>}
      <input
        type="text"
        id={field.id}
        required={field.required}
        {...props}
        aria-invalid={invalid || undefined}
        aria-busy={status === "loading" || undefined}
        aria-describedby={props["aria-describedby"] ?? field.describedBy}
        onInput={(e) => { onInput?.(e); setTyped(e.currentTarget.value) }}
        onKeyDown={(e) => {
          onKeyDown?.(e)
          if (e.key !== "Escape" || !canClear || e.defaultPrevented) return
          e.preventDefault()
          e.stopPropagation()
          clear()
        }}
        onFocus={(e) => { onFocus?.(e); focus() }}
        onBlur={(e) => { onBlur?.(e); blur() }}
        className="w-full min-w-0 flex-1 bg-transparent outline-none placeholder:text-muted-foreground [&::-webkit-search-cancel-button]:hidden"
      />
      {clearable && <ClearButton shown={canClear} label={clearLabel} onClear={clear} />}
      {count && <Count used={[...text].length} max={props.maxLength} />}
      {status !== "idle" && (
        <StatusIcon key={status} status={status} className={cn("size-4", status === "success" ? "text-emerald-700 dark:text-emerald-400" : "text-muted-foreground")} />
      )}
      {end && <span className="flex shrink-0 items-center text-muted-foreground">{end}</span>}
    </span>
  )
}

/** Grows with its text. The height springs to each new line. */
export function Textarea({
  shape,
  rows = 3,
  maxRows,
  count = false,
  className,
  onFocus,
  onBlur,
  onInput,
  ...props
}: React.ComponentProps<"textarea"> & {
  shape?: ShapeName
  /** It stops growing here and scrolls. */
  maxRows?: number
  /** Shows how many characters are used. Set maxLength for the limit. */
  count?: boolean
}) {
  const field = useField()
  const round = useShape(shape)
  const invalid = Boolean(props["aria-invalid"] ?? field.invalid)
  const { box, focus, blur } = useSurface(invalid)
  const height = useSpring(0, (v) => {
    const area = box.current?.querySelector("textarea")
    if (area) area.style.height = `${v}px`
  }, 0.1)
  const fit = React.useCallback(() => {
    const area = box.current?.querySelector("textarea")
    if (!area) return
    const now = area.offsetHeight
    area.style.height = "auto"
    const style = getComputedStyle(area)
    const most = maxRows ? maxRows * parseFloat(style.lineHeight) + parseFloat(style.paddingTop) + parseFloat(style.paddingBottom) : Infinity
    const next = Math.min(most, area.scrollHeight)
    area.style.overflowY = area.scrollHeight > most ? "auto" : "hidden"
    area.style.height = `${now}px`
    if (next === height.target) return
    if (height.target === 0) height.jump(next)
    else height.to(next)
  }, [box, height, maxRows])
  React.useLayoutEffect(fit, [fit, props.value])
  const [text, setTyped] = useTyped(box, props.value, props.defaultValue)

  return (
    <span ref={box} className={cn(surface, "items-start px-3 text-base sm:text-sm", count && "flex-col gap-0", round.card, className)}>
      <textarea
        id={field.id}
        required={field.required}
        rows={rows}
        {...props}
        aria-invalid={invalid || undefined}
        aria-describedby={props["aria-describedby"] ?? field.describedBy}
        onInput={(e) => { onInput?.(e); setTyped(e.currentTarget.value); fit() }}
        onFocus={(e) => { onFocus?.(e); focus() }}
        onBlur={(e) => { onBlur?.(e); blur() }}
        className="w-full resize-none overflow-hidden bg-transparent py-2.5 outline-none placeholder:text-muted-foreground"
      />
      {count && <span className="self-end pb-1.5"><Count used={[...text].length} max={props.maxLength} /></span>}
    </span>
  )
}

export type PasswordInputProps = Omit<InputProps, "type" | "end" | "clearable" | "count"> & {
  /** Words for screen readers, and the note that Caps Lock is on. */
  labels?: { show: string; hide: string; capsLock: string }
}

/** A password field with an eye to show what was typed. The eye blinks as it changes. */
export function PasswordInput({
  labels = { show: "Show password", hide: "Hide password", capsLock: "Caps Lock is on" },
  size = "md",
  onKeyDown,
  onKeyUp,
  onBlur,
  ...props
}: PasswordInputProps) {
  const [shown, setShown] = React.useState(false)
  const [caps, setCaps] = React.useState(false)
  const button = React.useRef<HTMLButtonElement>(null)
  const eye = React.useRef<SVGGElement>(null)
  const slash = React.useRef<SVGPathElement>(null)
  const cursor = React.useRef<[number, number] | null>(null)

  const cross = useSpring(0, (v) => {
    if (slash.current) slash.current.style.strokeDashoffset = `${1 - Math.max(0, Math.min(1, v))}`
  })
  const lid = useSpring(1, (v) => {
    if (eye.current) eye.current.style.scale = v === 1 ? "" : `1 ${Math.max(0.1, v)}`
  })
  const input = () => button.current?.parentElement?.parentElement?.querySelector("input")
  React.useLayoutEffect(() => {
    cross.to(shown ? 1 : 0, 1.6)
    // Changing the type moves the cursor in some browsers. Put it back.
    if (cursor.current) input()?.setSelectionRange(...cursor.current)
    cursor.current = null
  }, [shown, cross])

  // Hidden again once the form is sent, so it isn't left readable or saved as plain text.
  React.useEffect(() => {
    const form = button.current?.form
    const hide = () => setShown(false)
    form?.addEventListener("submit", hide)
    form?.addEventListener("reset", hide)
    return () => {
      form?.removeEventListener("submit", hide)
      form?.removeEventListener("reset", hide)
    }
  }, [])

  const toggle = () => {
    const field = input()
    cursor.current = field && document.activeElement === field ? [field.selectionStart ?? 0, field.selectionEnd ?? 0] : null
    lid.jump(0.15)
    lid.to(1)
    setShown(!shown)
  }

  return (
    <Input
      autoComplete="current-password"
      autoCapitalize="none"
      spellCheck={false}
      {...props}
      size={size}
      type={shown ? "text" : "password"}
      onKeyDown={(e) => { onKeyDown?.(e); setCaps(e.getModifierState("CapsLock")) }}
      onKeyUp={(e) => { onKeyUp?.(e); setCaps(e.getModifierState("CapsLock")) }}
      onBlur={(e) => { onBlur?.(e); setCaps(false) }}
      end={
        <>
          <span role="status" className="flex">
            {caps && (
              <svg viewBox="0 0 16 16" className="mr-1.5 size-4 text-amber-700 dark:text-amber-400" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round" role="img" aria-label={labels.capsLock}>
                <title>{labels.capsLock}</title>
                <path d="M8 2L2.75 7.5H5.5v3h5v-3h2.75zM5.5 13.25h5" strokeLinecap="round" />
              </svg>
            )}
          </span>
          <button
            ref={button}
            type="button"
            disabled={props.disabled}
            aria-label={shown ? labels.hide : labels.show}
            aria-pressed={shown}
            onMouseDown={(e) => e.preventDefault()} // keeps the cursor in the field
            onClick={toggle}
            className={cn(small, size === "sm" ? "-mr-1" : "-mr-1 size-7")}
          >
            <svg viewBox="0 0 16 16" className="size-4" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <g ref={eye} className="origin-center">
                <path d="M1.5 8S3.75 3.5 8 3.5 14.5 8 14.5 8 12.25 12.5 8 12.5 1.5 8 1.5 8z" />
                <circle cx="8" cy="8" r="2" />
              </g>
              <path ref={slash} pathLength={1} strokeDasharray="1" style={{ strokeDashoffset: 1 }} d="M2.75 13.25l10.5-10.5" />
            </svg>
          </button>
        </>
      }
    />
  )
}

export type PasswordRule = { label: string; test: (value: string) => boolean }

const usualRules: PasswordRule[] = [
  { label: "At least 8 characters", test: (v) => v.length >= 8 },
  { label: "Upper and lower case", test: (v) => /[a-z]/.test(v) && /[A-Z]/.test(v) },
  { label: "A number", test: (v) => /\d/.test(v) },
  { label: "A symbol", test: (v) => /[^\p{L}\d\s]/u.test(v) },
]

/** A meter and a checklist for a new password. Each rule that is met fills one part. */
export function PasswordStrength({
  value,
  rules = usualRules,
  words = ["Weak", "Fair", "Good", "Strong"],
  checklist = true,
  className,
  ...props
}: Omit<React.ComponentProps<"div">, "children"> & {
  value: string
  rules?: PasswordRule[]
  /** From weakest to strongest. */
  words?: string[]
  checklist?: boolean
}) {
  const met = rules.map((rule) => rule.test(value))
  const score = value ? met.filter(Boolean).length : 0
  const share = score / rules.length
  const word = value ? words[Math.min(words.length - 1, Math.floor(share * (words.length - 1)))] : ""
  const color = share === 1 ? "bg-emerald-600" : share > 0.5 ? "bg-amber-500" : "bg-destructive"
  return (
    <div {...props} className={cn("grid gap-2 text-[13px]", className)}>
      <div className="flex items-center gap-3">
        <div aria-hidden="true" className="flex flex-1 gap-1">
          {rules.map((rule, i) => <Bar key={rule.label} on={i < Math.max(score, value ? 1 : 0)} color={color} />)}
        </div>
        <span role="status" className="min-w-12 text-right text-xs font-semibold">{word}</span>
      </div>
      {checklist && (
        <ul className="grid gap-1">
          {rules.map((rule, i) => (
            <li key={rule.label} className={cn("flex items-center gap-2 transition-colors", met[i] ? "text-foreground" : "text-muted-foreground")}>
              <span className="grid size-4 place-items-center">
                {met[i] ? <StatusIcon status="success" className="size-4 text-emerald-700 dark:text-emerald-400" /> : <span aria-hidden="true" className="size-1.5 rounded-full bg-muted-foreground/50" />}
              </span>
              {rule.label}
              <span className="sr-only">{met[i] ? "done" : "still missing"}</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

function Bar({ on, color }: { on: boolean; color: string }) {
  const el = React.useRef<HTMLSpanElement>(null)
  const fill = useSpring(0, (v) => {
    if (el.current) el.current.style.scale = `${Math.max(0, Math.min(1, v))} 1`
  })
  React.useEffect(() => fill.to(on ? 1 : 0, 1.4), [on, fill])
  return (
    <span className="h-1.5 flex-1 overflow-hidden rounded-full bg-muted">
      <span ref={el} style={{ scale: "0 1" }} className={cn("block size-full origin-left rounded-full transition-colors", color)} />
    </span>
  )
}
