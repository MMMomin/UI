"use client"

import * as React from "react"
import { cn } from "@/lib/utils"
import { useSpring } from "@/lib/feel"

export type AnimatedNumberProps = Omit<React.ComponentProps<"span">, "children"> & {
  value: number
  /** How to write it, for example { style: "currency", currency: "USD" }. */
  format?: Intl.NumberFormatOptions
  locale?: string
  /** Reads changes out loud. Leave it off for numbers that change all the time. */
  announce?: boolean
}

/** Digits roll to their new value, up when it grows and down when it shrinks. */
export function AnimatedNumber({ value, format, locale = "en-US", announce = false, className, ...props }: AnimatedNumberProps) {
  const parts = new Intl.NumberFormat(locale, format).formatToParts(value)
  const text = parts.map((part) => part.value).join("")
  const [last, setLast] = React.useState({ value, way: 1 })
  if (last.value !== value) setLast({ value, way: value > last.value ? 1 : -1 })
  // Counted from the decimal point, so a digit keeps its place when the number gets longer.
  const signs = [...text]
  const point = parts.findIndex((part) => part.type === "decimal")
  const anchor = point < 0 ? signs.length : parts.slice(0, point).reduce((sum, part) => sum + part.value.length, 0)
  return (
    <span {...props} className={cn("inline-flex leading-none whitespace-pre tabular-nums", className)}>
      <span className="sr-only" aria-live={announce ? "polite" : undefined}>{text}</span>
      {signs.map((sign, i) =>
        /\d/.test(sign)
          ? <Digit key={`d${i - anchor}`} digit={Number(sign)} way={last.way} />
          : <span key={`s${i - anchor}`} aria-hidden="true" className="leading-[1.2]">{sign}</span>
      )}
    </span>
  )
}

const ten = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9]

function Digit({ digit, way }: { digit: number; way: number }) {
  const strip = React.useRef<HTMLSpanElement>(null)
  // Goes past 9 and below 0, so 9 to 10 rolls on instead of all the way back.
  const goal = React.useRef(digit)
  const draw = (v: number) => {
    const cells = strip.current?.children
    if (!cells) return
    for (const n of ten) {
      const away = ((((n - v) % 10) + 15) % 10) - 5
      const cell = cells[n] as HTMLElement
      cell.style.transform = `translateY(${away * 100}%)`
      cell.style.visibility = Math.abs(away) < 1 ? "visible" : "hidden"
    }
  }
  const roll = useSpring(digit, draw)
  React.useEffect(() => {
    const at = ((goal.current % 10) + 10) % 10
    if (at === digit) return
    const up = (digit - at + 10) % 10
    goal.current += way > 0 ? up : up - 10
    roll.to(goal.current)
  }, [digit, way, roll])
  const [start] = React.useState(digit)
  return (
    <span aria-hidden="true" className="relative inline-block h-[1.2em] overflow-hidden leading-[1.2] [mask-image:linear-gradient(transparent,#000_12%,#000_88%,transparent)]">
      <span className="invisible">0</span>
      <span ref={strip} className="absolute inset-0">
        {ten.map((n) => <span key={n} style={{ transform: `translateY(${(n - start) * 100}%)`, visibility: n === start ? "visible" : "hidden" }} className="absolute inset-0 text-center">{n}</span>)}
      </span>
    </span>
  )
}
