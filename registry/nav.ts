"use client"

import * as React from "react"
import { useFeel, useSpring } from "@/lib/feel"

type GlideOptions = {
  /** What the highlight moves inside. It needs position: relative. */
  box: React.RefObject<HTMLElement | null>
  /** The highlight. It gets its start and end as --a and --b. */
  mark: React.RefObject<HTMLElement | null>
  axis: "x" | "y"
  /** The element to sit behind. None hides the highlight. */
  find: () => Element | null | undefined
}

/** A highlight that stretches from one element to the next. Call the result when the target may have changed. */
export function useGlide({ box, mark, axis, find }: GlideOptions) {
  const { squash } = useFeel()
  const edge = (name: string) => (v: number) => mark.current?.style.setProperty(name, `${v}px`)
  // Two springs: the edge in front leaves first, and the one behind catches up.
  const start = useSpring(0, edge("--a"), 0.05)
  const end = useSpring(0, edge("--b"), 0.05)
  const seen = React.useRef(false)
  const latest = React.useRef(find)
  React.useLayoutEffect(() => {
    latest.current = find
  })

  const move = React.useCallback((animate: boolean) => {
    const [host, bar, to] = [box.current, mark.current, latest.current()]
    if (!host || !bar) return
    const at = to?.getBoundingClientRect()
    if (!at?.width || !at.height) {
      bar.style.opacity = "0"
      seen.current = false
      return
    }
    const from = host.getBoundingClientRect()
    const a = axis === "x" ? at.left - from.left - host.clientLeft + host.scrollLeft : at.top - from.top - host.clientTop + host.scrollTop
    const b = a + (axis === "x" ? at.width : at.height)
    bar.style.opacity = "1"
    if (!animate || !seen.current) {
      if (a !== start.target || b !== end.target || !seen.current) {
        start.jump(a)
        end.jump(b)
      }
    } else if (a !== start.target || b !== end.target) {
      const [front, back] = [1 + 1.4 * squash, 1 - 0.45 * squash]
      const forward = a > start.target
      start.to(a, forward ? back : front)
      end.to(b, forward ? front : back)
    }
    seen.current = true
  }, [axis, box, mark, squash, start, end])

  // Fonts, labels and folding groups move things later, so it follows them.
  React.useEffect(() => {
    if (!box.current) return
    const watch = new ResizeObserver(() => move(false))
    watch.observe(box.current)
    for (const child of box.current.children) watch.observe(child)
    return () => watch.disconnect()
  }, [box, move])

  return move
}

/** True while someone scrolls down, false once they turn back. For bars that make room. */
export function useScrollHide(enabled: boolean, scroller?: React.RefObject<HTMLElement | null>) {
  const [hidden, setHidden] = React.useState(false)
  React.useEffect(() => {
    if (!enabled) return
    const el = scroller?.current
    const page = el ?? document.documentElement
    const source = el ?? window
    let last = page.scrollTop
    let run = 0
    const scroll = () => {
      // Phones let a page bounce past its ends. That isn't a change of direction.
      const now = Math.max(0, Math.min(page.scrollHeight - page.clientHeight, page.scrollTop))
      const step = now - last
      last = now
      run = Math.sign(step) === Math.sign(run) ? run + step : step
      if (now < 8 || run < -12) setHidden(false)
      else if (run > 24) setHidden(true)
    }
    source.addEventListener("scroll", scroll, { passive: true })
    return () => source.removeEventListener("scroll", scroll)
  }, [enabled, scroller])
  const show = React.useCallback(() => setHidden(false), [])
  return [enabled && hidden, show] as const
}
