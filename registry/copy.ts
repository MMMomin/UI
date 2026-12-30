"use client"

import * as React from "react"

/** Puts text on the clipboard. Says whether it worked, also on pages without a secure connection. */
export async function copyText(text: string) {
  try {
    await navigator.clipboard.writeText(text)
    return true
  } catch {
    // The older way, for http pages and frames that block the clipboard.
    const area = document.createElement("textarea")
    const back = document.activeElement as HTMLElement | null
    area.value = text
    area.readOnly = true
    area.style.cssText = "position:fixed;opacity:0"
    document.body.append(area)
    area.select()
    let done = false
    try {
      done = document.execCommand("copy")
    } catch { /* it stays false */ }
    area.remove()
    back?.focus({ preventScroll: true })
    return done
  }
}

/** Keeps "copied" or "failed" for a moment, then goes back to idle. */
export function useCopy(rest = 1600) {
  const [state, setState] = React.useState<"idle" | "copied" | "failed">("idle")
  const timer = React.useRef(0)
  React.useEffect(() => () => clearTimeout(timer.current), [])
  const copy = async (text: string) => {
    const done = await copyText(text)
    setState(done ? "copied" : "failed")
    clearTimeout(timer.current)
    timer.current = window.setTimeout(() => setState("idle"), rest)
    return done
  }
  return { state, copy }
}
