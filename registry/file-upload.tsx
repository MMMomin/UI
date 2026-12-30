"use client"

import * as React from "react"
import { cn } from "@/lib/utils"
import { useFeel, useShape, useSpring, type ShapeName } from "@/lib/feel"
import { useField } from "@/lib/field"
import { Progress, ProgressCircle } from "@/components/ui/progress"
import { StatusIcon } from "@/components/ui/status-icon"

type Item = {
  id: string
  file: File
  state: "ready" | "sending" | "sent" | "failed" | "leaving"
  /** 0 to 1. null when the server doesn't say. */
  part: number | null
}

let count = 0

const english = {
  title: "Drop files here, or choose them",
  drop: "Let go to add them",
  remove: (name: string) => `Remove ${name}`,
  retry: "Try again",
  failed: "Upload failed",
  sent: "Uploaded",
  wrongType: (name: string) => `${name} is not a type we can take.`,
  tooBig: (name: string, limit: string) => `${name} is larger than ${limit}.`,
  tooMany: (max: number) => `You can add up to ${max} ${max === 1 ? "file" : "files"}.`,
}

export type FileUploadProps = {
  /** The same as on a file input, for example "image/*,.pdf". */
  accept?: string
  multiple?: boolean
  maxFiles?: number
  /** In bytes. */
  maxSize?: number
  /** Runs when files are added or removed. */
  onFilesChange?: (files: File[]) => void
  /** Sends one file. Report progress from 0 to 1, and throw if it fails. */
  upload?: (file: File, options: { onProgress: (part: number) => void; signal: AbortSignal }) => Promise<unknown>
  /** The rules, in a few words. For example "PNG or PDF, up to 5 MB". */
  hint?: React.ReactNode
  /** Rows with a name, or a grid of square previews for pictures. */
  layout?: "list" | "grid"
  /** Sent with a form under this name. */
  name?: string
  disabled?: boolean
  shape?: ShapeName
  labels?: Partial<typeof english>
  className?: string
  "aria-label"?: string
}

const sizeOf = (bytes: number) =>
  bytes < 1000 ? `${bytes} B` : bytes < 1e6 ? `${Math.round(bytes / 1000)} KB` : `${(bytes / 1e6).toFixed(1).replace(/\.0$/, "")} MB`

const fits = (file: File, accept?: string) =>
  !accept ||
  accept.split(",").some((entry) => {
    const rule = entry.trim().toLowerCase()
    if (rule.startsWith(".")) return file.name.toLowerCase().endsWith(rule)
    return rule.endsWith("/*") ? file.type.startsWith(rule.slice(0, -1)) : file.type === rule
  })

export function FileUpload({
  accept,
  multiple = false,
  maxFiles = multiple ? Infinity : 1,
  maxSize = Infinity,
  onFilesChange,
  upload,
  hint,
  layout = "list",
  name,
  disabled,
  shape,
  labels,
  className,
  ...props
}: FileUploadProps) {
  const words = { ...english, ...labels }
  const field = useField()
  const own = React.useId()
  const inputId = field.id ?? own
  const round = useShape(shape)
  const { squash } = useFeel()
  const [items, setItems] = React.useState<Item[]>([])
  const [problems, setProblems] = React.useState<string[]>([])
  const [over, setOver] = React.useState(false)
  const input = React.useRef<HTMLInputElement>(null)
  const zone = React.useRef<HTMLLabelElement>(null)
  const icon = React.useRef<SVGSVGElement>(null)
  const running = React.useRef(new Map<string, AbortController>())
  const kept = items.filter((item) => item.state !== "leaving")

  // It swells while files are held over it, and squashes when they land.
  const swell = useSpring(0, (v) => {
    if (zone.current) zone.current.style.scale = v ? `${1 + 0.015 * v} ${1 + 0.03 * v}` : ""
    if (icon.current) icon.current.style.translate = v ? `0 ${-5 * v}px` : ""
  })
  React.useEffect(() => swell.to(over ? 1 : 0), [over, swell])

  React.useEffect(() => {
    const all = running.current
    return () => all.forEach((control) => control.abort())
  }, [])

  const patch = (id: string, change: Partial<Item>) =>
    setItems((all) => all.map((item) => (item.id === id ? { ...item, ...change } : item)))

  // The real input carries the files, so a form sends them.
  const sync = (files: File[]) => {
    if (input.current) {
      const carrier = new DataTransfer()
      files.forEach((file) => carrier.items.add(file))
      input.current.files = carrier.files
    }
    onFilesChange?.(files)
  }

  const send = async (item: Item) => {
    if (!upload) return
    const control = new AbortController()
    running.current.set(item.id, control)
    patch(item.id, { state: "sending", part: null })
    try {
      await upload(item.file, {
        signal: control.signal,
        onProgress: (part) => { if (!control.signal.aborted) patch(item.id, { part: Math.max(0, Math.min(1, part)) }) },
      })
      if (!control.signal.aborted) patch(item.id, { state: "sent", part: 1 })
    } catch {
      if (!control.signal.aborted) patch(item.id, { state: "failed" })
    }
    if (running.current.get(item.id) === control) running.current.delete(item.id)
  }

  const add = (files: File[]) => {
    const wrong: string[] = []
    const good = files.filter((file) => {
      if (!fits(file, accept)) wrong.push(words.wrongType(file.name))
      else if (file.size > maxSize) wrong.push(words.tooBig(file.name, sizeOf(maxSize)))
      else return true
      return false
    })
    // With room for one, a new file replaces the old one.
    const swap = maxFiles === 1 && good.length > 0
    const room = swap ? 1 : Math.max(0, maxFiles - kept.length)
    if (good.length > room) wrong.push(words.tooMany(maxFiles))
    const fresh = good.slice(0, room).map((file): Item => ({ id: `file-${++count}`, file, state: "ready", part: null }))
    setProblems(wrong)
    if (!fresh.length) return sync(kept.map((item) => item.file))
    if (swap) kept.forEach((item) => running.current.get(item.id)?.abort())
    setItems((all) => [...(swap ? all.map((item) => ({ ...item, state: "leaving" as const })) : all), ...fresh])
    sync([...(swap ? [] : kept), ...fresh].map((item) => item.file))
    fresh.forEach((item) => void send(item))
  }
  const remove = (id: string) => {
    running.current.get(id)?.abort()
    setProblems([])
    patch(id, { state: "leaving" })
    sync(kept.filter((item) => item.id !== id).map((item) => item.file))
    input.current?.focus({ preventScroll: true })
  }

  React.useEffect(() => {
    const form = input.current?.form
    const reset = () => {
      running.current.forEach((control) => control.abort())
      setItems((all) => all.map((item) => ({ ...item, state: "leaving" })))
      setProblems([])
    }
    form?.addEventListener("reset", reset)
    return () => form?.removeEventListener("reset", reset)
  }, [])

  const bad = field.invalid || problems.length > 0
  return (
    <div className={cn("w-full", className)}>
      <input
        ref={input}
        id={inputId}
        type="file"
        name={name}
        accept={accept}
        multiple={multiple}
        disabled={disabled}
        aria-label={props["aria-label"]}
        aria-invalid={bad || undefined}
        aria-describedby={[field.describedBy, hint ? `${own}-hint` : "", problems.length ? `${own}-problems` : ""].filter(Boolean).join(" ") || undefined}
        onChange={(e) => add([...(e.target.files ?? [])])}
        className="peer sr-only"
      />
      <label
        ref={zone}
        htmlFor={inputId}
        onDragOver={(e) => {
          e.preventDefault()
          if (!disabled) setOver(true)
        }}
        onDragLeave={(e) => { if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setOver(false) }}
        onDrop={(e) => {
          e.preventDefault()
          setOver(false)
          if (disabled) return
          swell.kick(-4 - 8 * squash)
          add([...e.dataTransfer.files])
        }}
        className={cn(
          "grid cursor-pointer justify-items-center gap-1 border border-dashed border-input bg-background px-6 py-8 text-center text-sm transition-colors hover:border-foreground/40 hover:bg-muted/40 peer-focus-visible:ring-2 peer-focus-visible:ring-ring peer-focus-visible:ring-offset-2 peer-focus-visible:ring-offset-background peer-disabled:pointer-events-none peer-disabled:opacity-50",
          round.panel,
          bad && "border-destructive",
          over && "border-primary bg-primary/6 hover:border-primary hover:bg-primary/6"
        )}
      >
        <svg ref={icon} viewBox="0 0 24 24" className={cn("mb-1.5 size-7 text-muted-foreground transition-colors", over && "text-primary")} fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M12 15.5v-11M7.5 8.5L12 4l4.5 4.5M4 15.5v2.75A1.75 1.75 0 0 0 5.75 20h12.5A1.75 1.75 0 0 0 20 18.25V15.5" />
        </svg>
        <span className="font-semibold">{over ? words.drop : words.title}</span>
        {hint && <span id={`${own}-hint`} className="text-[13px] text-muted-foreground">{hint}</span>}
      </label>
      <div id={`${own}-problems`} role="alert" className="text-[13px] font-medium text-red-700 dark:text-red-400">
        {problems.map((problem) => <p key={problem} className="pt-1.5">{problem}</p>)}
      </div>
      <ul className={cn(layout === "grid" && "flex flex-wrap gap-2", layout === "grid" && items.length > 0 && "pt-3")}>
        {items.map((item) => {
          const View = layout === "grid" ? Tile : Row
          return <View key={item.id} item={item} corner={round.card} words={words} onRemove={() => remove(item.id)} onRetry={() => void send(item)} onGone={() => setItems((all) => all.filter((one) => one.id !== item.id))} />
        })}
      </ul>
    </div>
  )
}

/** A preview for picture files. */
function usePicture(file: File) {
  const [picture, setPicture] = React.useState<string>()
  React.useEffect(() => {
    if (!/^image\/(png|jpeg|gif|webp|avif)$/.test(file.type)) return
    const reader = new FileReader()
    reader.onload = () => setPicture(String(reader.result))
    reader.readAsDataURL(file)
    return () => reader.abort()
  }, [file])
  return picture
}

const ending = (name: string) => (name.includes(".") ? name.split(".").pop()?.slice(0, 4) : "File")

type RowProps = { item: Item; corner: string; words: typeof english; onRemove: () => void; onRetry: () => void; onGone: () => void }

function Row({ item, corner, words, onRemove, onRetry, onGone }: RowProps) {
  const { file, state, part } = item
  const outer = React.useRef<HTMLLIElement>(null)
  const inner = React.useRef<HTMLDivElement>(null)
  const leaving = state === "leaving"
  const gone = React.useRef(onGone)
  React.useEffect(() => {
    gone.current = onGone
  })

  // Rows make room for themselves, and give it back when they leave.
  const room = useSpring(0, (v, velocity) => {
    if (!outer.current || !inner.current) return
    outer.current.style.height = velocity === 0 && v === 1 ? "auto" : `${Math.max(0, v) * inner.current.offsetHeight}px`
    outer.current.style.opacity = `${Math.max(0, Math.min(1, v))}`
    if (velocity === 0 && v === 0 && outer.current.dataset.leaving) gone.current()
  })
  React.useLayoutEffect(() => {
    if (leaving && outer.current) outer.current.dataset.leaving = "true"
    room.to(leaving ? 0 : 1, leaving ? 1.8 : 1)
  }, [leaving, room])

  const picture = usePicture(file)

  return (
    <li ref={outer} inert={leaving} style={{ height: 0, opacity: 0 }} className="overflow-hidden">
      <div ref={inner} className="pt-2">
        <div className={cn("flex items-center gap-3 border border-border bg-background p-2.5 text-sm", corner)}>
          {picture ? (
            <img src={picture} alt="" className="size-10 shrink-0 rounded-md object-cover" />
          ) : (
            <span aria-hidden="true" className="grid size-10 shrink-0 place-items-center rounded-md bg-muted text-[10px] font-bold text-muted-foreground uppercase">
              {ending(file.name)}
            </span>
          )}
          <div className="grid min-w-0 flex-1 gap-1">
            <p className="truncate font-medium">{file.name}</p>
            {state === "sending" ? (
              <Progress size="sm" value={part === null ? null : part * 100} aria-label={file.name} />
            ) : (
              <p role={state === "ready" ? undefined : "status"} className={cn("text-xs text-muted-foreground", state === "failed" && "text-red-700 dark:text-red-400")}>
                {state === "failed" ? words.failed : `${sizeOf(file.size)}${state === "sent" ? ` · ${words.sent}` : ""}`}
              </p>
            )}
          </div>
          {state === "sent" && <StatusIcon status="success" className="size-5 text-emerald-700 dark:text-emerald-400" />}
          {state === "failed" && (
            <button type="button" onClick={onRetry} className="cursor-pointer rounded-md px-2 py-1 text-xs font-semibold outline-none hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring">{words.retry}</button>
          )}
          <button type="button" aria-label={words.remove(file.name)} onClick={onRemove} className="grid size-8 shrink-0 cursor-pointer place-items-center rounded-md text-muted-foreground outline-none hover:bg-muted hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring">
            <svg viewBox="0 0 16 16" className="size-4" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" aria-hidden="true"><path d="M4 4l8 8M12 4l-8 8" /></svg>
          </button>
        </div>
      </div>
    </li>
  )
}

function Tile({ item, corner, words, onRemove, onRetry, onGone }: RowProps) {
  const { file, state, part } = item
  const el = React.useRef<HTMLLIElement>(null)
  const leaving = state === "leaving"
  const gone = React.useRef(onGone)
  React.useEffect(() => {
    gone.current = onGone
  })
  // Pops in, and shrinks away before the others close the gap.
  const pop = useSpring(0.4, (v, velocity) => {
    if (!el.current) return
    el.current.style.scale = `${Math.max(0, v)}`
    if (velocity === 0 && v === 0 && el.current.dataset.leaving) gone.current()
  })
  React.useLayoutEffect(() => {
    if (leaving && el.current) el.current.dataset.leaving = "true"
    pop.to(leaving ? 0 : 1, leaving ? 2.4 : 1)
  }, [leaving, pop])
  const picture = usePicture(file)

  return (
    <li ref={el} inert={leaving} style={{ scale: 0.4 }} className={cn("group relative size-24 border border-border bg-muted", corner)}>
      <div className={cn("grid size-full place-items-center overflow-hidden", corner)}>
        {picture ? <img src={picture} alt={file.name} className="size-full object-cover" /> : <span className="grid max-w-full justify-items-center gap-1 p-2 text-xs"><b className="text-muted-foreground uppercase">{ending(file.name)}</b><span className="max-w-full truncate">{file.name}</span></span>}
        {(state === "sending" || state === "failed") && (
          <div className="absolute inset-0 grid place-items-center rounded-[inherit] bg-background/75">
            {state === "sending" ? (
              <ProgressCircle size={36} thickness={4} value={part === null ? null : part * 100} aria-label={file.name} />
            ) : (
              <button type="button" onClick={onRetry} className="cursor-pointer rounded-md bg-background px-2 py-1 text-xs font-semibold text-red-700 shadow-sm outline-none hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring dark:text-red-400">{words.retry}</button>
            )}
          </div>
        )}
      </div>
      <span role="status" className="sr-only">{state === "failed" ? `${file.name}: ${words.failed}` : state === "sent" ? `${file.name}: ${words.sent}` : ""}</span>
      <button
        type="button"
        aria-label={words.remove(file.name)}
        onClick={onRemove}
        className="absolute -top-2 -right-2 grid size-6 cursor-pointer place-items-center rounded-full border border-border bg-background text-muted-foreground shadow-sm outline-none before:absolute before:-inset-1.5 hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring"
      >
        <svg viewBox="0 0 16 16" className="size-3" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><path d="M4 4l8 8M12 4l-8 8" /></svg>
      </button>
    </li>
  )
}
