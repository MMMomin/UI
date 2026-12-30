"use client"

import * as React from "react"
import { cn } from "@/lib/utils"
import { useShape, useSpring, type ShapeName } from "@/lib/feel"
import { useField } from "@/lib/field"
import { findAnchor, useOutsidePress, usePopup } from "@/lib/popup"

type Hsv = { h: number; s: number; v: number }
const clamp = (n: number, low = 0, high = 1) => Math.min(high, Math.max(low, n))

function toHex({ h, s, v }: Hsv) {
  const part = (n: number) => {
    const k = (n + h / 60) % 6
    return Math.round((v - v * s * Math.max(0, Math.min(k, 4 - k, 1))) * 255).toString(16).padStart(2, "0")
  }
  return `#${part(5)}${part(3)}${part(1)}`
}
/** Reads #rgb and #rrggbb, with or without the #. */
function fromHex(text: string): Hsv | null {
  const clean = text.trim().replace(/^#/, "")
  const full = clean.length === 3 ? [...clean].map((c) => c + c).join("") : clean
  if (!/^[0-9a-f]{6}$/i.test(full)) return null
  const [r, g, b] = [0, 2, 4].map((i) => parseInt(full.slice(i, i + 2), 16) / 255)
  const v = Math.max(r, g, b)
  const range = v - Math.min(r, g, b)
  const h = !range ? 0 : v === r ? ((g - b) / range) % 6 : v === g ? (b - r) / range + 2 : (r - g) / range + 4
  return { h: (h * 60 + 360) % 360, s: v ? range / v : 0, v }
}

type Shared = {
  value?: string
  defaultValue?: string
  /** Gets a color such as "#2443e0" on every change. */
  onValueChange?: (color: string) => void
  /** Ready colors under the picker. */
  swatches?: string[]
  labels?: { area: string; hue: string; code: string; pick: string }
}
const words = { area: "Saturation and brightness", hue: "Hue", code: "Color code", pick: "Pick a color from the screen" }

function useColor(value: string | undefined, defaultValue: string, onValueChange?: (color: string) => void) {
  const [inner, setInner] = React.useState(defaultValue)
  const color = (value ?? inner).toLowerCase()
  const set = (next: string) => {
    if (value === undefined) setInner(next)
    onValueChange?.(next)
  }
  return [color, set] as const
}

/** The picker itself, to place anywhere on a page. */
export function ColorPanel({ value, defaultValue = "#2443e0", onValueChange, swatches, labels = words, shape, className }: Shared & { shape?: ShapeName; className?: string }) {
  const round = useShape(shape)
  const [color, setColor] = useColor(value, defaultValue, onValueChange)
  // Kept beside the code, because gray has no hue of its own to go back to.
  const [hsv, setHsv] = React.useState<Hsv>(() => fromHex(color) ?? { h: 230, s: 0.8, v: 0.9 })
  if (toHex(hsv) !== color) {
    const outside = fromHex(color)
    if (outside && toHex(outside) !== toHex(hsv)) setHsv(outside)
  }
  const [draft, setDraft] = React.useState<string | null>(null)
  const change = (next: Partial<Hsv>) => {
    const all = { ...hsv, ...next }
    setHsv(all)
    setColor(toHex(all))
  }
  const commit = () => {
    const typed = draft === null ? null : fromHex(draft)
    if (typed) {
      setHsv(typed)
      setColor(toHex(typed))
    }
    setDraft(null)
  }
  const canPick = React.useSyncExternalStore(() => () => {}, () => "EyeDropper" in window, () => false)
  const pick = async () => {
    try {
      const Dropper = (window as unknown as { EyeDropper: new () => { open: () => Promise<{ sRGBHex: string }> } }).EyeDropper
      const found = fromHex((await new Dropper().open()).sRGBHex)
      if (found) {
        setHsv(found)
        setColor(toHex(found))
      }
    } catch { /* closed without picking */ }
  }

  return (
    <div className={cn("grid w-60 gap-3", className)}>
      <Track
        className={cn("h-36", round.small)}
        style={{ background: `linear-gradient(to top, #000, transparent), linear-gradient(to right, #fff, transparent), hsl(${hsv.h} 100% 50%)` }}
        x={hsv.s}
        y={1 - hsv.v}
        color={color}
        aria-label={labels.area}
        aria-valuenow={Math.round(hsv.s * 100)}
        aria-valuetext={`${Math.round(hsv.s * 100)}% saturation, ${Math.round(hsv.v * 100)}% brightness`}
        onMove={(x, y) => change({ s: x, v: 1 - y })}
      />
      <Track
        className={cn("h-4", round.knob)}
        style={{ background: "linear-gradient(to right, #f00, #ff0, #0f0, #0ff, #00f, #f0f, #f00)" }}
        x={hsv.h / 360}
        color={toHex({ h: hsv.h, s: 1, v: 1 })}
        aria-label={labels.hue}
        aria-valuenow={Math.round(hsv.h)}
        aria-valuemax={360}
        onMove={(x) => change({ h: Math.min(359.9, x * 360) })}
      />
      <div className="flex items-center gap-2">
        <span aria-hidden="true" style={{ background: color }} className={cn("size-9 shrink-0 border border-black/15 dark:border-white/20", round.small)} />
        <input
          value={draft ?? color}
          aria-label={labels.code}
          spellCheck={false}
          autoCapitalize="none"
          maxLength={7}
          onChange={(e) => {
            setDraft(e.target.value)
            // A full code shows at once.
            const typed = e.target.value.replace("#", "").length === 6 ? fromHex(e.target.value) : null
            if (typed) {
              setHsv(typed)
              setColor(toHex(typed))
            }
          }}
          onBlur={commit}
          onKeyDown={(e) => {
            if (e.key !== "Enter") return
            e.preventDefault()
            commit()
          }}
          className={cn("h-9 w-full min-w-0 flex-1 border border-input bg-background px-2.5 font-mono text-base outline-none focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/40 sm:text-sm", round.small)}
        />
        {canPick && (
          <button type="button" aria-label={labels.pick} onClick={pick} className={cn("grid size-9 shrink-0 cursor-pointer place-items-center border border-input outline-none hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring", round.small)}>
            <svg viewBox="0 0 16 16" className="size-4" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M8.5 4.5l3 3M9.5 5.5L4 11l-1.25 2.25L5 12l5.5-5.5M9.25 3.75l1.5-1.5a1.75 1.75 0 0 1 2.5 2.5l-1.5 1.5z" /></svg>
          </button>
        )}
      </div>
      {swatches && (
        <div className="flex flex-wrap gap-1.5">
          {swatches.map((swatch) => (
            <button
              key={swatch}
              type="button"
              aria-label={swatch}
              aria-pressed={swatch.toLowerCase() === color}
              onClick={() => {
                const next = fromHex(swatch)
                if (next) setHsv(next)
                setColor(swatch.toLowerCase())
              }}
              style={{ background: swatch }}
              className={cn("size-6 cursor-pointer border border-black/15 ring-offset-2 ring-offset-background outline-none focus-visible:ring-2 focus-visible:ring-ring aria-pressed:ring-2 aria-pressed:ring-foreground dark:border-white/20", round.small)}
            />
          ))}
        </div>
      )}
    </div>
  )
}

/** A strip or a field to drag in. The knob swells while it is held. */
function Track({ x, y, color, onMove, className, style, ...props }: Omit<React.ComponentProps<"div">, "color"> & { x: number; y?: number; color: string; onMove: (x: number, y: number) => void }) {
  const knob = React.useRef<HTMLSpanElement>(null)
  const [held, setHeld] = React.useState(false)
  const grow = useSpring(1, (v) => {
    if (knob.current) knob.current.style.scale = `${v}`
  })
  React.useEffect(() => grow.to(held ? 1.3 : 1), [held, grow])
  const from = (e: React.PointerEvent<HTMLDivElement>) => {
    const box = e.currentTarget.getBoundingClientRect()
    onMove(clamp((e.clientX - box.left) / box.width), clamp((e.clientY - box.top) / box.height))
  }
  return (
    <div
      aria-valuemin={0}
      aria-valuemax={100}
      {...props}
      role="slider"
      tabIndex={0}
      onPointerDown={(e) => {
        if (e.button !== 0) return
        e.currentTarget.setPointerCapture(e.pointerId)
        setHeld(true)
        from(e)
      }}
      onPointerMove={(e) => { if (held) from(e) }}
      onPointerUp={() => setHeld(false)}
      onPointerCancel={() => setHeld(false)}
      onKeyDown={(e) => {
        const step = e.shiftKey ? 0.1 : 0.01
        const [dx, dy] = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: y === undefined ? [step, 0] : [0, -step], ArrowDown: y === undefined ? [-step, 0] : [0, step] }[e.key] ?? [0, 0]
        if (!dx && !dy) return
        e.preventDefault()
        onMove(clamp(x + dx), clamp((y ?? 0) + dy))
      }}
      style={style}
      className={cn("relative cursor-pointer touch-none outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background", className)}
    >
      <span
        ref={knob}
        style={{ left: `${x * 100}%`, top: y === undefined ? "50%" : `${y * 100}%`, background: color }}
        className="pointer-events-none absolute size-5 -translate-1/2 rounded-full border-[3px] border-white shadow-[0_0_0_1px_rgb(0_0_0/.25),0_1px_4px_rgb(0_0_0/.3)]"
      />
    </div>
  )
}

export type ColorPickerProps = Shared & {
  /** Sent with a form. */
  name?: string
  disabled?: boolean
  shape?: ShapeName
  className?: string
  id?: string
  /** What the color is for. Not needed inside a Field. */
  "aria-label"?: string
}

/** A field with the color and its code. It opens the picker. */
export function ColorPicker({ value, defaultValue = "#2443e0", onValueChange, swatches, labels = words, name, disabled, shape, className, id, "aria-label": label }: ColorPickerProps) {
  const own = React.useId()
  const field = useField()
  const round = useShape(shape)
  const [color, setColor] = useColor(value, defaultValue, onValueChange)
  const [open, setOpen] = React.useState(false)
  const popup = React.useRef<HTMLDivElement>(null)
  usePopup({ id: own, open, popupRef: popup })
  useOutsidePress(own, open, popup, () => setOpen(false))
  const was = React.useRef(false)
  React.useLayoutEffect(() => {
    if (open && !was.current) popup.current?.querySelector<HTMLElement>('[role="slider"]')?.focus({ preventScroll: true })
    if (!open && was.current && popup.current?.contains(document.activeElement)) findAnchor(own)?.focus({ preventScroll: true })
    was.current = open
  }, [open, own])
  return (
    <>
      <button
        type="button"
        id={id ?? field.id}
        data-anchor={own}
        disabled={disabled}
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-controls={`${own}-popup`}
        aria-label={label && `${label}, ${color}`}
        aria-labelledby={!label && field.labelId ? `${field.labelId} ${own}-text` : undefined}
        aria-describedby={field.describedBy}
        onClick={() => setOpen(!open)}
        className={cn("inline-flex h-10 w-full cursor-pointer items-center gap-2.5 border border-input bg-background px-2.5 text-left font-mono text-sm outline-none transition-colors hover:border-foreground/40 focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/30 disabled:pointer-events-none disabled:opacity-50", round.medium, className)}
      >
        <span aria-hidden="true" style={{ background: color }} className={cn("size-5 border border-black/15 dark:border-white/20", round.knob)} />
        <span id={`${own}-text`} className="flex-1">{color}</span>
        <svg viewBox="0 0 16 16" className="size-4 text-muted-foreground" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M4 6l4 4 4-4" /></svg>
      </button>
      {name && <input type="hidden" name={name} value={color} disabled={disabled} />}
      <div
        ref={popup}
        id={`${own}-popup`}
        role="dialog"
        aria-label={label ?? labels.code}
        popover="manual"
        onKeyDown={(e) => {
          if (e.key !== "Escape") return
          e.preventDefault()
          e.stopPropagation()
          setOpen(false)
        }}
        onBlur={(e) => {
          const next = e.relatedTarget as Node | null
          if (open && next && !e.currentTarget.contains(next) && !findAnchor(own)?.contains(next)) setOpen(false)
        }}
        className={cn("inset-auto m-0 h-auto overflow-visible border border-border bg-background p-3 text-foreground shadow-lg outline-none [&:not(:popover-open)]:hidden", round.card)}
      >
        <ColorPanel value={color} onValueChange={setColor} swatches={swatches} labels={labels} shape={shape} />
      </div>
    </>
  )
}
