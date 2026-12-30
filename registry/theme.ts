"use client"

import * as React from "react"

export type Theme = "light" | "dark" | "system"

const KEY = "theme"
const listeners = new Set<() => void>()
const system = () => (window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light")

function saved(): Theme | null {
  try {
    const value = localStorage.getItem(KEY)
    return value === "light" || value === "dark" || value === "system" ? value : null
  } catch {
    return null // storage can be blocked
  }
}
let chosen: Theme | null = null

/** What is on the page now, after working out "system". */
function shown(): "light" | "dark" {
  const root = document.documentElement
  const set = root.dataset.theme
  if (set === "light" || set === "dark") return set
  return root.classList.contains("dark") ? "dark" : system()
}

/** Sets both the .dark class that shadcn/ui uses and a data-theme attribute. */
export function applyTheme(theme: Theme) {
  const next = theme === "system" ? system() : theme
  const root = document.documentElement
  root.classList.toggle("dark", next === "dark")
  root.dataset.theme = next
  root.style.colorScheme = next
}

export function setTheme(theme: Theme) {
  chosen = theme
  try {
    localStorage.setItem(KEY, theme)
  } catch { /* storage can be blocked */ }
  applyTheme(theme)
  listeners.forEach((run) => run())
}

function subscribe(run: () => void) {
  listeners.add(run)
  const media = window.matchMedia("(prefers-color-scheme: dark)")
  const change = () => {
    if ((chosen ?? saved()) === "system") applyTheme("system")
    run()
  }
  media.addEventListener("change", change)
  return () => {
    listeners.delete(run)
    media.removeEventListener("change", change)
  }
}

/** theme is what someone picked. shown is light or dark, whichever is on the page. */
export function useTheme() {
  const theme = React.useSyncExternalStore<Theme>(subscribe, () => chosen ?? saved() ?? "system", () => "system")
  const now = React.useSyncExternalStore(subscribe, shown, () => "light" as const)
  // A choice from an earlier visit. Until someone picks, the page is left as it is.
  React.useEffect(() => {
    const before = saved()
    if (before) applyTheme(before)
    listeners.forEach((run) => run())
  }, [])
  return { theme, shown: now, setTheme }
}
