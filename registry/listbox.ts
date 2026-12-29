"use client"

import * as React from "react"
import { useSpring } from "@/lib/feel"

const findOptions = (box: HTMLElement | null) => [
  ...(box?.querySelectorAll<HTMLElement>('[role="option"]:not([aria-disabled="true"])') ?? []),
]

/**
 * The active option of a searchable list, and one highlight that stretches between options.
 * `box` is the positioned element around the options. Its parent is the one that scrolls.
 */
export function useListbox(box: React.RefObject<HTMLElement | null>, shown: boolean) {
  const bar = React.useRef<HTMLSpanElement>(null)
  const placed = React.useRef(false)
  const limit = React.useRef(Infinity)
  const [active, setActive] = React.useState<string | null>(null)
  const [count, setCount] = React.useState(0)
  const [, refresh] = React.useReducer((n: number) => n + 1, 0)

  // The two edges are separate springs.
  const top = useSpring(0, (v) => bar.current?.style.setProperty("--top", `${Math.max(2, v)}px`), 0.05)
  const bottom = useSpring(0, (v) => bar.current?.style.setProperty("--bottom", `${Math.min(limit.current, v)}px`), 0.05)

  // Options can arrive later, for example from a search on a server.
  React.useEffect(() => {
    if (!shown || !box.current) return
    const watch = new MutationObserver(refresh)
    watch.observe(box.current, { childList: true, subtree: true })
    return () => watch.disconnect()
  }, [shown, box])

  // Runs after every render, because filtering moves options that stay active.
  // It only sets state when the options changed, so it settles after one more pass.
  /* eslint-disable react-hooks/exhaustive-deps, react-hooks/set-state-in-effect */
  React.useLayoutEffect(() => {
    const all = shown ? findOptions(box.current) : []
    if (all.length !== count) setCount(all.length)
    const item = all.find((option) => option.id === active)
    bar.current?.toggleAttribute("data-on", !!item)
    if (!item) {
      placed.current = false
      if (all[0]) setActive(all[0].id)
      return
    }
    const last = all[all.length - 1]
    limit.current = last.offsetTop + last.offsetHeight + 2
    const [a, b] = [item.offsetTop, item.offsetTop + item.offsetHeight]
    if (!placed.current) {
      top.jump(a)
      bottom.jump(b)
    } else if (a !== top.target || b !== bottom.target) {
      const down = a > top.target
      top.to(a, down ? 1.4 : 2.6)
      bottom.to(b, down ? 2.6 : 1.4)
    }
    placed.current = true
  })
  /* eslint-enable react-hooks/exhaustive-deps, react-hooks/set-state-in-effect */

  // Scrolls the list only, never the page.
  React.useLayoutEffect(() => {
    const item = active ? document.getElementById(active) : null
    const view = box.current?.parentElement
    if (!shown || !item || !view) return
    const [from, to] = [item.offsetTop - 28, item.offsetTop + item.offsetHeight + 6]
    if (from < view.scrollTop) view.scrollTo(0, from)
    else if (to > view.scrollTop + view.clientHeight) view.scrollTo(0, to - view.clientHeight)
  }, [active, shown, box])

  /** Handles the up and down arrows. Returns true when it used the key. */
  const move = (key: string) => {
    if (key !== "ArrowDown" && key !== "ArrowUp") return false
    const all = findOptions(box.current)
    const i = all.findIndex((option) => option.id === active)
    const next = key === "ArrowDown" ? (all[i + 1] ?? all[0]) : all.at(i < 0 ? -1 : i - 1)
    if (next) setActive(next.id)
    return true
  }
  const press = () => (active ? document.getElementById(active)?.click() : undefined)

  return { bar, active, setActive, count, move, press }
}

/** Every word that was typed has to appear somewhere. */
export const matches = (query: string, text: string) => {
  const words = query.toLowerCase().split(/\s+/).filter(Boolean)
  const full = text.toLowerCase()
  return words.every((word) => full.includes(word))
}
