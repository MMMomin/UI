"use client"

import * as React from "react"
import { cn } from "@/lib/utils"
import { useShape, useSpring, type ShapeName } from "@/lib/feel"
import { useField } from "@/lib/field"

const NS = "http://www.w3.org/2000/svg"
const [WIDTH, HEIGHT] = [600, 200]

export type SignaturePadProps = Omit<React.ComponentProps<"div">, "onChange" | "children"> & {
  /** Gets the drawing as an SVG image address after every stroke, or null when it is empty. */
  onValueChange?: (image: string | null) => void
  /** Sent with a form. */
  name?: string
  disabled?: boolean
  shape?: ShapeName
  labels?: { pad: string; hint: string; undo: string; clear: string; empty: string; signed: string }
}

const words = { pad: "Signature", hint: "Sign here", undo: "Undo", clear: "Clear", empty: "Nothing signed yet", signed: "Signed" }

/** Draw with a finger, a pen or a mouse. Slow lines are thicker, like ink. */
export function SignaturePad({ onValueChange, name, disabled, shape, labels = words, className, ...props }: SignaturePadProps) {
  const field = useField()
  const round = useShape(shape)
  const svg = React.useRef<SVGSVGElement>(null)
  const ink = React.useRef<SVGGElement>(null)
  const line = React.useRef<{ group: SVGGElement; x: number; y: number; midX: number; midY: number; width: number; at: number } | null>(null)
  const [strokes, setStrokes] = React.useState(0)
  const [image, setImage] = React.useState("")

  const wipe = useSpring(1, (v) => {
    if (!ink.current) return
    ink.current.style.opacity = `${Math.max(0, Math.min(1, v))}`
    ink.current.style.scale = `${0.9 + 0.1 * v}`
  })

  const report = () => {
    const group = ink.current
    if (!group) return
    const count = group.childElementCount
    setStrokes(count)
    const next = count
      ? `data:image/svg+xml;utf8,${encodeURIComponent(`<svg xmlns="${NS}" viewBox="0 0 ${WIDTH} ${HEIGHT}" color="#111" fill="none" stroke="currentColor" stroke-linecap="round">${group.innerHTML}</svg>`)}`
      : null
    setImage(next ?? "")
    onValueChange?.(next)
  }
  const at = (e: { clientX: number; clientY: number }) => {
    const box = svg.current!.getBoundingClientRect()
    return [((e.clientX - box.left) / box.width) * WIDTH, ((e.clientY - box.top) / box.height) * HEIGHT]
  }
  const mark = (group: SVGGElement, d: string, width: number) => {
    const path = document.createElementNS(NS, "path")
    path.setAttribute("d", d)
    path.setAttribute("stroke-width", width.toFixed(2))
    group.append(path)
  }
  const n = (value: number) => value.toFixed(1)

  const move = (e: React.PointerEvent) => {
    const now = line.current
    if (!now) return
    // Every point the pen went through, not only the last one.
    const points = e.nativeEvent.getCoalescedEvents?.() ?? []
    for (const point of points.length ? points : [e.nativeEvent]) {
      const [x, y] = at(point)
      const far = Math.hypot(x - now.x, y - now.y)
      if (far < 1.2) continue
      const speed = far / Math.max(1, point.timeStamp - now.at)
      const width = now.width + (Math.max(1.6, 5 - speed * 1.5) - now.width) * 0.3
      const [midX, midY] = [(now.x + x) / 2, (now.y + y) / 2]
      mark(now.group, `M${n(now.midX)} ${n(now.midY)}Q${n(now.x)} ${n(now.y)} ${n(midX)} ${n(midY)}`, width)
      Object.assign(now, { x, y, midX, midY, width, at: point.timeStamp })
    }
  }
  const finish = () => {
    const now = line.current
    if (!now) return
    line.current = null
    // A tap leaves a dot. It is also the i in a name.
    mark(now.group, now.group.childElementCount ? `M${n(now.midX)} ${n(now.midY)}L${n(now.x)} ${n(now.y)}` : `M${n(now.x)} ${n(now.y)}l0 0.1`, now.group.childElementCount ? now.width : 5)
    report()
  }
  const small = cn("cursor-pointer px-2 py-1 text-xs font-semibold text-muted-foreground outline-none hover:bg-muted hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring disabled:invisible", round.small)

  return (
    <div
      {...props}
      role="group"
      aria-label={props["aria-label"] ?? (field.labelId ? undefined : labels.pad)}
      aria-labelledby={props["aria-label"] ? undefined : field.labelId}
      aria-describedby={field.describedBy}
      className={cn("relative w-full overflow-hidden border border-input bg-background text-foreground", round.card, disabled && "pointer-events-none opacity-50", field.invalid && "border-destructive", className)}
    >
      <svg
        ref={svg}
        viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
        role="img"
        aria-label={strokes ? labels.signed : labels.empty}
        fill="none"
        stroke="currentColor"
        strokeLinecap="round"
        className="block aspect-[3/1] w-full cursor-crosshair touch-none select-none"
        onPointerDown={(e) => {
          if (e.button !== 0 || line.current) return
          e.currentTarget.setPointerCapture(e.pointerId)
          wipe.jump(1)
          const [x, y] = at(e)
          const group = document.createElementNS(NS, "g")
          ink.current!.append(group)
          line.current = { group, x, y, midX: x, midY: y, width: 3.5, at: e.timeStamp }
          setStrokes((count) => count + 1)
        }}
        onPointerMove={move}
        onPointerUp={finish}
        onPointerCancel={finish}
      >
        <path d="M40 150H560" strokeWidth="1.5" strokeDasharray="2 6" className="stroke-input" />
        <g ref={ink} className="origin-center [transform-box:fill-box]" />
      </svg>
      {!strokes && <span aria-hidden="true" className="pointer-events-none absolute inset-0 grid place-items-center text-sm text-muted-foreground">{labels.hint}</span>}
      <div className="absolute top-1.5 right-1.5 flex gap-0.5">
        <button type="button" disabled={!strokes} onClick={() => { ink.current?.lastElementChild?.remove(); report() }} className={small}>{labels.undo}</button>
        <button
          type="button"
          disabled={!strokes}
          onClick={() => {
            wipe.to(0, 3)
            window.setTimeout(() => {
              ink.current?.replaceChildren()
              wipe.jump(1)
              report()
            }, 160)
          }}
          className={small}
        >
          {labels.clear}
        </button>
      </div>
      {name && <input type="hidden" name={name} value={image} disabled={disabled} />}
    </div>
  )
}
