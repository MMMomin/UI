"use client"

import * as React from "react"
import { prefersReducedMotion, useFeel, useSpring } from "@/lib/feel"

export type Side = "top" | "bottom" | "left" | "right"
export type Align = "start" | "center" | "end"

const opposite = { top: "bottom", bottom: "top", left: "right", right: "left" } as const
const EDGE = 8
const clamp = (value: number, low: number, high: number) => Math.max(low, Math.min(high, value))

/** The element a popup belongs to. Its trigger lists the id in data-anchor. */
export const findAnchor = (id: string) => document.querySelector<HTMLElement>(`[data-anchor~="${id}"]`)

/** Puts the box next to its anchor, flips it when there's no room, and keeps it on screen. */
function place(box: HTMLElement, anchor: HTMLElement, side: Side, align: Align, gap: number) {
  const a = anchor.getBoundingClientRect()
  const [w, h] = [box.offsetWidth, box.offsetHeight]
  const [pageW, pageH] = [document.documentElement.clientWidth, window.innerHeight]
  const room = { top: a.top, bottom: pageH - a.bottom, left: a.left, right: pageW - a.right }
  const vertical = side === "top" || side === "bottom"
  const need = (vertical ? h : w) + gap + EDGE
  const at = room[side] < need && room[opposite[side]] > room[side] ? opposite[side] : side

  const along = (start: number, size: number, own: number) =>
    align === "start" ? start : align === "end" ? start + size - own : start + (size - own) / 2
  const left = clamp(
    vertical ? along(a.left, a.width, w) : at === "left" ? a.left - gap - w : a.right + gap,
    EDGE,
    Math.max(EDGE, pageW - w - EDGE)
  )
  const top = clamp(
    vertical ? (at === "top" ? a.top - gap - h : a.bottom + gap) : along(a.top, a.height, h),
    EDGE,
    Math.max(EDGE, pageH - h - EDGE)
  )

  // The point on the box that is closest to the anchor. It grows from there.
  const x = vertical ? clamp(a.left + a.width / 2 - left, 0, w) : at === "left" ? w : 0
  const y = vertical ? (at === "top" ? h : 0) : clamp(a.top + a.height / 2 - top, 0, h)
  box.dataset.side = at
  box.style.left = `${left}px`
  box.style.top = `${top}px`
  box.style.transformOrigin = `${x}px ${y}px`
  box.style.setProperty("--anchor-x", `${x}px`)
  box.style.setProperty("--anchor-y", `${y}px`)
}

type PopupOptions = {
  id: string
  open: boolean
  popupRef: React.RefObject<HTMLElement | null>
  side?: Side
  align?: Align
  gap?: number
}

/** Shows an element with popover="manual" beside its anchor and springs it open. */
export function usePopup({ id, open, popupRef, side = "bottom", align = "start", gap = 6 }: PopupOptions) {
  const { squash } = useFeel()
  const scale = useSpring(1, (v) => {
    if (popupRef.current) popupRef.current.style.scale = `${v}`
  }, 0.0005)

  React.useLayoutEffect(() => {
    const box = popupRef.current
    if (!box) return
    const quick = prefersReducedMotion() ? 0 : 1

    if (!open) {
      if (!box.matches(":popover-open")) return
      scale.to(0.95, 2.5)
      const fade = box.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 110 * quick, fill: "forwards" })
      fade.onfinish = () => box.hidePopover()
      return
    }

    box.getAnimations().forEach((animation) => animation.cancel())
    if (!box.matches(":popover-open")) box.showPopover()
    const update = () => {
      const anchor = findAnchor(id)
      if (anchor) place(box, anchor, side, align, gap)
    }
    update()
    scale.jump(0.92 - 0.2 * squash)
    scale.to(1)
    box.animate([{ opacity: 0 }, { opacity: 1 }], 110 * quick)

    window.addEventListener("scroll", update, true)
    window.addEventListener("resize", update)
    const size = new ResizeObserver(update)
    size.observe(box)
    const owner = findAnchor(id)
    if (owner) size.observe(owner)
    return () => {
      window.removeEventListener("scroll", update, true)
      window.removeEventListener("resize", update)
      size.disconnect()
    }
    // squash only shapes the entrance, so changing it must not replay the effect
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, id, side, align, gap, popupRef, scale])
}

/** Closes a popup when someone presses anywhere outside it and its trigger. */
export function useOutsidePress(id: string, open: boolean, popupRef: React.RefObject<HTMLElement | null>, close: () => void) {
  const latest = React.useRef(close)
  React.useEffect(() => {
    latest.current = close
  })
  React.useEffect(() => {
    if (!open) return
    const press = (e: PointerEvent) => {
      const target = e.target as Node
      if (!popupRef.current?.contains(target) && !findAnchor(id)?.contains(target)) latest.current()
    }
    document.addEventListener("pointerdown", press, true)
    return () => document.removeEventListener("pointerdown", press, true)
  }, [open, id, popupRef])
}
