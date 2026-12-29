"use client"

import * as React from "react"
import { cn } from "@/lib/utils"
import { useShape, useSpring, type ShapeName } from "@/lib/feel"

const noChange = () => () => {}
const isMac = () => /Mac|iPhone|iPad/.test(navigator.platform)

const marks: Record<string, string> = { shift: "⇧", enter: "↵", backspace: "⌫", delete: "⌦", escape: "Esc", tab: "⇥", up: "↑", down: "↓", left: "←", right: "→", space: "Space" }
const events: Record<string, string> = { up: "arrowup", down: "arrowdown", left: "arrowleft", right: "arrowright", space: " " }
const heights = { sm: "h-5 min-w-5 px-1 text-[11px]", md: "h-7 min-w-7 px-1.5 text-xs" }

export type KbdProps = Omit<React.ComponentProps<"span">, "children"> & {
  /** Joined with +, for example "mod+shift+k". mod is ⌘ on a Mac and Ctrl elsewhere. */
  keys: string
  size?: keyof typeof heights
  /** Sinks when the real key is pressed. */
  live?: boolean
  shape?: ShapeName
}

/** Shows which keys to press. It doesn't set up the shortcut itself. */
export function Kbd({ keys, size = "sm", live = false, shape, className, ...props }: KbdProps) {
  const mac = React.useSyncExternalStore(noChange, isMac, () => false)
  return (
    <span {...props} className={cn("inline-flex items-center gap-1 align-middle", className)}>
      {keys.toLowerCase().split("+").map((key) => {
        const label = key === "mod" ? (mac ? "⌘" : "Ctrl") : key === "alt" ? (mac ? "⌥" : "Alt") : key === "ctrl" ? (mac ? "⌃" : "Ctrl") : (marks[key] ?? key.toUpperCase())
        const event = key === "mod" ? (mac ? "meta" : "control") : key === "ctrl" ? "control" : (events[key] ?? key)
        return <Cap key={key} label={label} event={event} size={size} live={live} shape={shape} />
      })}
    </span>
  )
}

function Cap({ label, event, size, live, shape }: { label: string; event: string; size: keyof typeof heights; live: boolean; shape?: ShapeName }) {
  const round = useShape(shape)
  const el = React.useRef<HTMLElement>(null)
  const sink = useSpring(0, (v) => {
    if (!el.current) return
    el.current.style.translate = v ? `0 ${v * 2}px` : ""
    el.current.style.setProperty("--depth", `${Math.max(0, 2 - v * 2)}px`)
  })
  React.useEffect(() => {
    if (!live) return
    const down = (e: KeyboardEvent) => { if (e.key.toLowerCase() === event) sink.to(1, 2.5) }
    const up = (e: KeyboardEvent) => { if (e.key.toLowerCase() === event || e.key === "Meta") sink.to(0) }
    const release = () => sink.to(0)
    window.addEventListener("keydown", down)
    window.addEventListener("keyup", up)
    window.addEventListener("blur", release)
    return () => {
      window.removeEventListener("keydown", down)
      window.removeEventListener("keyup", up)
      window.removeEventListener("blur", release)
    }
  }, [live, event, sink])
  return (
    <kbd
      ref={el}
      style={{ "--depth": "2px", boxShadow: "0 var(--depth) 0 var(--border, currentColor)" } as React.CSSProperties}
      className={cn("inline-grid place-items-center border border-border bg-background font-sans font-semibold text-muted-foreground", heights[size], "leading-none", round.knob === "rounded-full" ? "rounded-md" : round.knob)}
    >
      {label}
    </kbd>
  )
}
