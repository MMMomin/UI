"use client"

import * as React from "react"
import { cn } from "@/lib/utils"
import { useShape, useSpring, type ShapeName } from "@/lib/feel"
import { AnimatedNumber } from "@/components/ui/animated-number"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"

export type Reaction = {
  emoji: string
  /** What it means, for screen readers. */
  label: string
  count: number
  /** You picked this one. */
  mine?: boolean
}

export type ReactionsProps = Omit<React.ComponentProps<"div">, "onToggle"> & {
  /** All that can be picked. Those with a count above zero are shown. */
  items: Reaction[]
  /** Change the count and mine yourself, then pass the new items. */
  onToggle: (emoji: string) => void
  addLabel?: string
  shape?: ShapeName
}

/** Emoji with a count. A new one hops and throws a few copies of itself. */
export function Reactions({ items, onToggle, addLabel = "Add a reaction", shape, className, ...props }: ReactionsProps) {
  const round = useShape(shape)
  const [open, setOpen] = React.useState(false)
  const pill = cn("inline-flex h-8 cursor-pointer items-center gap-1.5 border px-2.5 text-sm outline-none transition-colors focus-visible:ring-2 focus-visible:ring-ring", round.small)
  return (
    <div {...props} className={cn("flex flex-wrap items-center gap-1.5", className)}>
      {items.filter((item) => item.count > 0).map((item) => (
        <Chip key={item.emoji} item={item} onToggle={() => onToggle(item.emoji)} className={cn(pill, item.mine ? "border-primary bg-primary/10 font-semibold text-[color-mix(in_oklab,var(--primary)_75%,var(--foreground))]" : "border-border bg-background hover:bg-muted")} />
      ))}
      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger>
          <button type="button" aria-label={addLabel} className={cn(pill, "border-border bg-background px-2 text-muted-foreground hover:bg-muted hover:text-foreground")}>
            <svg viewBox="0 0 16 16" className="size-4" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" aria-hidden="true"><path d="M13.2 7.6A5.7 5.7 0 1 1 8.4 2.8M5.6 9.2c1 1.6 3.3 1.7 4.5.200M6 6.4v.1M9.3 6.4v.1M12.5 1.5v4M10.5 3.5h4" /></svg>
          </button>
        </PopoverTrigger>
        <PopoverContent side="top" aria-label={addLabel} shape={shape} className="w-auto p-1.5">
          <div className="flex gap-0.5">
            {items.map((item, i) => (
              <Pick key={item.emoji} item={item} open={open} turn={i} onPick={() => { onToggle(item.emoji); setOpen(false) }} />
            ))}
          </div>
        </PopoverContent>
      </Popover>
    </div>
  )
}

/** Each emoji in the picker arrives just after the one before it, and swells under the pointer. */
function Pick({ item, open, turn, onPick }: { item: Reaction; open: boolean; turn: number; onPick: () => void }) {
  const el = React.useRef<HTMLSpanElement>(null)
  const size = useSpring(1, (v) => {
    if (el.current) el.current.style.scale = `${Math.max(0, v)}`
  })
  React.useLayoutEffect(() => {
    if (!open) return
    size.jump(0)
    const timer = setTimeout(() => size.to(1), 40 + turn * 35)
    return () => clearTimeout(timer)
  }, [open, turn, size])
  return (
    <button
      type="button"
      aria-label={item.label}
      aria-pressed={!!item.mine}
      onPointerEnter={(e) => { if (e.pointerType === "mouse") size.to(1.35) }}
      onPointerLeave={() => size.to(1)}
      onClick={onPick}
      className="grid size-9 cursor-pointer place-items-center rounded-md text-xl outline-none focus-visible:ring-2 focus-visible:ring-ring aria-pressed:bg-primary/10"
    >
      <span ref={el} aria-hidden="true">{item.emoji}</span>
    </button>
  )
}

function Chip({ item, onToggle, className }: { item: Reaction; onToggle: () => void; className: string }) {
  const face = React.useRef<HTMLSpanElement>(null)
  const sky = React.useRef<HTMLSpanElement>(null)
  const hop = useSpring(1, (v, velocity, feel) => {
    const lean = Math.max(-0.25, Math.min(0.25, velocity * 0.02)) * feel.squash
    if (face.current) face.current.style.scale = `${Math.max(0, v - lean)} ${Math.max(0, v + lean)}`
  })
  const mine = !!item.mine
  const was = React.useRef<boolean | null>(null)
  React.useEffect(() => {
    // A pill that shows up because you picked it hops as well.
    const fresh = mine && was.current !== true && (was.current === false || document.activeElement !== document.body)
    const first = was.current === null
    was.current = mine
    if (!fresh || (first && item.count !== 1)) return
    hop.jump(0.4)
    hop.to(1)
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return
    for (let i = 0; i < 6; i++) {
      const copy = document.createElement("span")
      copy.textContent = item.emoji
      copy.className = "absolute inset-0 grid place-items-center"
      sky.current?.append(copy)
      const side = (i - 2.5) * 13 + (Math.random() - 0.5) * 8
      const up = 34 + Math.random() * 26
      copy.animate(
        [
          { transform: "translate(0, 0) scale(.5)", opacity: 1 },
          { transform: `translate(${side * 0.8}px, ${-up}px) scale(${0.7 + Math.random() * 0.4}) rotate(${side}deg)`, opacity: 1, offset: 0.55 },
          { transform: `translate(${side}px, ${-up + 18}px) scale(.4) rotate(${side * 1.6}deg)`, opacity: 0 },
        ],
        { duration: 620 + Math.random() * 240, easing: "cubic-bezier(.2,.7,.3,1)" }
      ).onfinish = () => copy.remove()
    }
  }, [mine, item.count, item.emoji, hop])
  return (
    <button type="button" aria-pressed={mine} aria-label={`${item.label}, ${item.count}`} onClick={onToggle} className={className}>
      <span aria-hidden="true" className="relative">
        <span ref={face} className="block">{item.emoji}</span>
        <span ref={sky} className="pointer-events-none absolute inset-0" />
      </span>
      <AnimatedNumber value={item.count} aria-hidden="true" />
    </button>
  )
}
