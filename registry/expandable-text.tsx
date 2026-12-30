"use client"

import * as React from "react"
import { cn } from "@/lib/utils"
import { useSpring } from "@/lib/feel"

export type ExpandableTextProps = React.ComponentProps<"div"> & {
  /** Lines to show while it is closed. */
  lines?: number
  defaultOpen?: boolean
  moreLabel?: string
  lessLabel?: string
}

/** Shows the first lines, and springs open for the rest. Short text gets no button. */
export function ExpandableText({ lines = 3, defaultOpen = false, moreLabel = "Show more", lessLabel = "Show less", className, children, ...props }: ExpandableTextProps) {
  const id = React.useId()
  const outer = React.useRef<HTMLDivElement>(null)
  const inner = React.useRef<HTMLDivElement>(null)
  const [open, setOpen] = React.useState(defaultOpen)
  const [long, setLong] = React.useState(false)
  const short = React.useRef(0)

  // 0 = closed, 1 = all of it. At rest and open, the height is free again.
  const room = useSpring(defaultOpen ? 1 : 0, (v, velocity) => {
    const [box, text] = [outer.current, inner.current]
    if (!box || !text) return
    const all = text.offsetHeight
    box.style.height = velocity === 0 && v === 1 ? "auto" : `${Math.max(0, short.current + (all - short.current) * v)}px`
    box.style.setProperty("--fade", `${Math.round(Math.max(0, Math.min(1, 1 - v)) * 100)}%`)
  })
  React.useLayoutEffect(() => {
    const text = inner.current
    if (!text) return
    const measure = () => {
      const line = parseFloat(getComputedStyle(text).lineHeight) || 20
      short.current = Math.min(text.offsetHeight, Math.round(line * lines))
      setLong(text.offsetHeight > short.current + line * 0.5)
      if (room.velocity === 0) room.jump(room.target)
    }
    measure()
    const watch = new ResizeObserver(measure)
    watch.observe(text)
    return () => watch.disconnect()
  }, [lines, room])
  const flip = () => {
    setOpen(!open)
    room.to(open ? 0 : 1, open ? 1.6 : 1)
  }
  return (
    <div {...props} className={cn("w-full text-sm leading-6", className)}>
      <div
        ref={outer}
        id={`${id}-text`}
        // Tabbing to a link in the hidden part opens it.
        onFocus={(e) => { if (long && !open && e.target.getBoundingClientRect().top > outer.current!.getBoundingClientRect().bottom - 8) flip() }}
        style={long ? { maskImage: "linear-gradient(to bottom, #000 calc(100% - 2.2em * var(--fade, 100) / 100%), transparent calc(100% + 0.6em))" } : undefined}
        className="overflow-hidden"
      >
        <div ref={inner}>{children}</div>
      </div>
      {long && (
        <button type="button" aria-expanded={open} aria-controls={`${id}-text`} onClick={flip} className="mt-1 cursor-pointer rounded-sm font-semibold text-primary underline-offset-4 outline-none hover:underline focus-visible:ring-2 focus-visible:ring-ring">
          {open ? lessLabel : moreLabel}
        </button>
      )}
    </div>
  )
}
