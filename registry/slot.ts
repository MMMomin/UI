import * as React from "react"

type Props = Record<string, unknown>
type Handler = (...args: unknown[]) => void

const joined = new Set(["data-anchor", "aria-describedby", "className"])

/** Adds one set of props to another. Handlers both run, anchors and class names add up. */
function merge(base: Props, extra: object) {
  const out = { ...base }
  for (const [key, value] of Object.entries(extra)) {
    const old = base[key]
    if (value === undefined) continue
    if (/^on[A-Z]/.test(key) && typeof old === "function" && typeof value === "function") {
      const [first, second] = [old as Handler, value as Handler]
      out[key] = (...args: unknown[]) => {
        first(...args)
        second(...args)
      }
    } else if (joined.has(key) && typeof old === "string" && typeof value === "string") {
      out[key] = `${old} ${value}`
    } else out[key] = value
  }
  return out
}

/** Gives one element extra props, so a tooltip can wrap a trigger that wraps a button. */
export function slot(child: React.ReactElement, ...sets: object[]) {
  return React.cloneElement(child, sets.reduce(merge, { ...(child.props as Props) }))
}
