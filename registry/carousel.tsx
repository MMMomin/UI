"use client"

import * as React from "react"
import { cn } from "@/lib/utils"
import { prefersReducedMotion, useShape, useSpring, type ShapeName } from "@/lib/feel"

export type CarouselProps = Omit<React.ComponentProps<"section">, "onChange"> & {
  /** The slide in view, starting at 0. */
  index?: number
  defaultIndex?: number
  onIndexChange?: (index: number) => void
  /** Slides side by side. */
  perView?: number
  /** Slides never get narrower than this, so fewer fit on a phone. In pixels. */
  minSlideWidth?: number
  gap?: number
  arrows?: boolean
  dots?: boolean
  /** Milliseconds on each slide before moving on. Adds a pause button. It waits while someone hovers, drags or tabs into it. */
  autoPlay?: number
  shape?: ShapeName
  /** Names for screen readers. */
  labels?: { previous: string; next: string; slide: (n: number, count: number) => string; play?: string; pause?: string }
}

/** Each child is a slide. Drag it, flick it, or use the arrows. Give it a name with aria-label. */
export function Carousel({
  index,
  defaultIndex = 0,
  onIndexChange,
  perView = 1,
  minSlideWidth = 220,
  gap = 16,
  arrows = true,
  dots = true,
  autoPlay,
  shape,
  labels = { previous: "Previous slide", next: "Next slide", slide: (n, count) => `Slide ${n} of ${count}` },
  className,
  children,
  ...props
}: CarouselProps) {
  const round = useShape(shape)
  const slides = React.Children.toArray(children)
  const view = React.useRef<HTMLDivElement>(null)
  const track = React.useRef<HTMLDivElement>(null)
  const bar = React.useRef<HTMLSpanElement>(null)
  const drag = React.useRef<{ x: number; from: number; last: number; at: number; speed: number; on: boolean } | null>(null)
  const dragged = React.useRef(false)
  const [inner, setInner] = React.useState(defaultIndex)
  const [stops, setStops] = React.useState(slides.length)
  const at = Math.max(0, Math.min(stops - 1, index ?? inner))

  const x = useSpring(0, (v) => {
    if (track.current) track.current.style.translate = `${-v}px`
  }, 0.05)

  /** Where the track can rest. The last ones share a place when several slides fit. */
  const places = () => {
    if (!view.current || !track.current) return [0]
    const end = Math.max(0, track.current.scrollWidth - view.current.clientWidth)
    const all = [...track.current.children].map((slide) => Math.min(end, (slide as HTMLElement).offsetLeft))
    return all.filter((place, i) => i === 0 || place > all[i - 1] + 1)
  }

  const latest = React.useRef(at)
  React.useLayoutEffect(() => {
    latest.current = at
  })
  React.useLayoutEffect(() => {
    const measure = () => {
      const all = places()
      setStops(all.length)
      x.jump(all[Math.min(latest.current, all.length - 1)])
    }
    measure()
    const watch = new ResizeObserver(measure)
    if (view.current) watch.observe(view.current)
    return () => watch.disconnect()
  }, [slides.length, perView, minSlideWidth, gap, x])

  React.useEffect(() => {
    if (!drag.current) x.to(places()[at] ?? 0)
  }, [at, x])

  const go = (next: number) => {
    const to = Math.max(0, Math.min(stops - 1, next))
    x.to(places()[to] ?? 0) // also springs back when it stays where it was
    if (to === at) return
    if (index === undefined) setInner(to)
    onIndexChange?.(to)
  }
  const nudge = (direction: 1 | -1) => {
    if (at + direction < 0 || at + direction >= stops) x.kick(direction * 500) // nothing there: a small bump
    go(at + direction)
  }

  // Sideways scrolling on a trackpad moves one slide at a time.
  const step = React.useRef(nudge)
  React.useEffect(() => {
    step.current = nudge
  })
  React.useEffect(() => {
    const el = view.current
    if (!el) return
    let rest = 0
    let armed = true
    const wheel = (e: WheelEvent) => {
      if (Math.abs(e.deltaX) <= Math.abs(e.deltaY)) return
      e.preventDefault()
      clearTimeout(rest)
      rest = window.setTimeout(() => { armed = true }, 120)
      if (!armed || Math.abs(e.deltaX) < 12) return
      armed = false
      step.current(e.deltaX > 0 ? 1 : -1)
    }
    el.addEventListener("wheel", wheel, { passive: false })
    return () => {
      clearTimeout(rest)
      el.removeEventListener("wheel", wheel)
    }
  }, [])

  // With reduced motion on, it only plays when someone asks for it.
  const [playing, setPlaying] = React.useState(() => !!autoPlay && !prefersReducedMotion())
  const [held, setHeld] = React.useState(false)
  const advance = React.useRef(() => {})
  React.useEffect(() => {
    advance.current = () => go(at + 1 >= stops ? 0 : at + 1)
  })
  React.useEffect(() => {
    if (!autoPlay || !playing || held || stops < 2) return
    const timer = setInterval(() => { if (!document.hidden && !drag.current) advance.current() }, autoPlay)
    return () => clearInterval(timer)
  }, [autoPlay, playing, held, stops, at])

  const move = (e: React.PointerEvent<HTMLDivElement>) => {
    const d = drag.current
    if (!d) return
    if (!d.on) {
      if (Math.abs(e.clientX - d.x) < 6) return
      d.on = true
      d.x = e.clientX
      d.from = x.value
      dragged.current = true
      x.stop()
      e.currentTarget.setPointerCapture(e.pointerId)
    }
    const seconds = Math.max(0.004, (e.timeStamp - d.at) / 1000)
    d.speed = d.speed * 0.6 + (-(e.clientX - d.last) / seconds) * 0.4
    d.last = e.clientX
    d.at = e.timeStamp
    const all = places()
    const to = d.from - (e.clientX - d.x)
    const end = all[all.length - 1]
    // Past either end it follows less and less.
    x.jump(to < 0 ? -Math.sqrt(-to) * 5 : to > end ? end + Math.sqrt(to - end) * 5 : to)
  }
  const drop = (e: React.PointerEvent<HTMLDivElement>) => {
    const d = drag.current
    drag.current = null
    if (!d?.on) return
    const speed = e.timeStamp - d.at > 80 ? 0 : d.speed // held still before letting go
    const all = places()
    const aim = x.value + speed * 0.18
    let to = all.reduce((best, place, i) => (Math.abs(place - aim) < Math.abs(all[best] - aim) ? i : best), 0)
    if (to === at && Math.abs(speed) > 350) to = at + Math.sign(speed)
    x.kick(speed) // it keeps the speed of the hand
    go(to)
  }

  // The marker's two edges are separate springs.
  const left = useSpring(at * 16, (v) => bar.current?.style.setProperty("--left", `${Math.max(0, v)}px`), 0.05)
  const right = useSpring(at * 16 + 8, (v) => bar.current?.style.setProperty("--right", `${Math.min(stops * 16 - 8, v)}px`), 0.05)
  React.useEffect(() => {
    const forward = at * 16 > left.target
    left.to(at * 16, forward ? 1.2 : 2.6)
    right.to(at * 16 + 8, forward ? 2.6 : 1.2)
  }, [at, stops, left, right])

  const arrow = (direction: 1 | -1) => (
    <button
      type="button"
      aria-label={direction < 0 ? labels.previous : labels.next}
      aria-disabled={at + direction < 0 || at + direction >= stops || undefined}
      onClick={() => nudge(direction)}
      className={cn("grid size-9 cursor-pointer place-items-center border border-input bg-background text-foreground outline-none transition-colors hover:border-foreground/40 focus-visible:ring-2 focus-visible:ring-ring aria-disabled:opacity-40", round.small)}
    >
      <svg viewBox="0 0 16 16" className="size-4" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d={direction < 0 ? "M10 3.5L5.5 8l4.5 4.5" : "M6 3.5L10.5 8 6 12.5"} />
      </svg>
    </button>
  )

  return (
    <section
      {...props}
      aria-roledescription="carousel"
      onPointerEnter={(e) => { props.onPointerEnter?.(e); if (e.pointerType === "mouse") setHeld(true) }}
      onPointerLeave={(e) => { props.onPointerLeave?.(e); setHeld(false) }}
      onFocus={(e) => { props.onFocus?.(e); if (e.target.matches(":focus-visible")) setHeld(true) }}
      onBlur={(e) => { props.onBlur?.(e); setHeld(false) }}
      className={cn("grid w-full min-w-0 gap-4", className)}
    >
      <div
        ref={view}
        tabIndex={0}
        role="group"
        aria-label={labels.slide(at + 1, stops)}
        onKeyDown={(e) => {
          if (e.target !== e.currentTarget) return
          const to = { ArrowLeft: at - 1, ArrowRight: at + 1, Home: 0, End: stops - 1 }[e.key]
          if (to === undefined) return
          e.preventDefault()
          if (e.key.startsWith("Arrow")) nudge(to > at ? 1 : -1)
          else go(to)
        }}
        onPointerDown={(e) => {
          dragged.current = false
          if (e.button !== 0) return
          drag.current = { x: e.clientX, from: x.value, last: e.clientX, at: e.timeStamp, speed: 0, on: false }
        }}
        onPointerMove={move}
        onPointerUp={drop}
        onPointerCancel={drop}
        onPointerLeave={(e) => { if (!drag.current?.on) drop(e) }}
        onClickCapture={(e) => {
          if (!dragged.current) return
          e.preventDefault()
          e.stopPropagation()
        }}
        onDragStart={(e) => e.preventDefault()}
        className={cn("cursor-grab touch-pan-y overflow-hidden outline-none focus-visible:ring-2 focus-visible:ring-ring active:cursor-grabbing", round.card)}
      >
        <div ref={track} className="relative flex select-none" style={{ gap }}>
          {slides.map((slide, i) => (
            <div
              key={i}
              role="group"
              aria-roledescription="slide"
              aria-label={`${i + 1} / ${slides.length}`}
              onFocus={() => {
                // Tabbing into a slide that is out of view brings it in.
                if (view.current) view.current.scrollLeft = 0
                const from = (track.current?.children[i] as HTMLElement | undefined)?.offsetLeft ?? 0
                const place = places().findLastIndex((p) => p <= from)
                if (Math.abs(place - at) >= perView || place < at) go(place)
              }}
              className="min-w-0 shrink-0"
              style={{ flexBasis: `max(min(100%, ${minSlideWidth}px), calc((100% - ${(perView - 1) * gap}px) / ${perView}))` }}
            >
              {slide}
            </div>
          ))}
        </div>
      </div>
      {(arrows || dots) && stops > 1 && (
        <div className="flex items-center justify-center gap-4">
          {arrows && arrow(-1)}
          {dots && (
            <div className="relative -mr-2 flex">
              {Array.from({ length: stops }, (_, i) => (
                <button
                  key={i}
                  type="button"
                  aria-label={labels.slide(i + 1, stops)}
                  aria-current={i === at || undefined}
                  onClick={() => go(i)}
                  className="group/dot relative -mr-2 h-6 w-6 cursor-pointer outline-none -translate-x-2"
                >
                  <span className="absolute top-2 left-2 size-2 rounded-full bg-input transition-colors group-hover/dot:bg-muted-foreground group-focus-visible/dot:ring-2 group-focus-visible/dot:ring-ring group-focus-visible/dot:ring-offset-2 group-focus-visible/dot:ring-offset-background" />
                </button>
              ))}
              <span ref={bar} aria-hidden="true" className="pointer-events-none absolute top-2 left-0 h-2 w-[max(6px,calc(var(--right)-var(--left)))] translate-x-(--left) rounded-full bg-primary" style={{ "--left": `${at * 16}px`, "--right": `${at * 16 + 8}px` } as React.CSSProperties} />
            </div>
          )}
          {arrows && arrow(1)}
          {autoPlay && (
            <button
              type="button"
              aria-label={playing ? (labels.pause ?? "Pause") : (labels.play ?? "Play")}
              onClick={() => setPlaying(!playing)}
              className={cn("grid size-9 cursor-pointer place-items-center text-muted-foreground outline-none hover:bg-muted hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring", round.small)}
            >
              <svg viewBox="0 0 16 16" className="size-4" fill="currentColor" aria-hidden="true">
                {playing ? <path d="M4.5 3h2.25v10H4.5zM9.25 3h2.25v10H9.25z" /> : <path d="M5 2.75v10.5L13 8z" />}
              </svg>
            </button>
          )}
        </div>
      )}
    </section>
  )
}
