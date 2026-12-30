"use client"

import * as React from "react"
import { cn } from "@/lib/utils"
import { shapes, useShape, useSpring, type ShapeName } from "@/lib/feel"
import { StatusIcon } from "@/components/ui/status-icon"

type StepState = {
  i: number
  value: number
  last: boolean
  vertical: boolean
  size: "sm" | "md"
  corner: string
  pick?: (step: number) => void
}
const StepContext = React.createContext<StepState | null>(null)

export type StepperProps = Omit<React.ComponentProps<"ol">, "onChange"> & {
  /** The current step, starting at 0. The number of steps means all are done. */
  value: number
  /** With it, finished steps can be pressed to go back. */
  onValueChange?: (value: number) => void
  orientation?: "horizontal" | "vertical"
  size?: "sm" | "md"
  shape?: ShapeName
}

/** Shows how far along someone is. Give it Step children. */
export function Stepper({ value, onValueChange, orientation = "horizontal", size = "md", shape, className, children, ...props }: StepperProps) {
  const round = useShape(shape)
  const steps = React.Children.toArray(children).filter((child) => React.isValidElement(child))
  const vertical = orientation === "vertical"
  // Steps read best as circles. Only sharp makes them square.
  const corner = round === shapes.sharp ? "rounded-none" : "rounded-full"
  return (
    <ol {...props} className={cn("flex w-full", vertical ? "flex-col" : "gap-2", className)}>
      {steps.map((step, i) => (
        <StepContext.Provider key={i} value={{ i, value, last: i === steps.length - 1, vertical, size, corner, pick: onValueChange }}>
          {step}
        </StepContext.Provider>
      ))}
    </ol>
  )
}

export type StepProps = Omit<React.ComponentProps<"li">, "title"> & {
  title: React.ReactNode
  description?: React.ReactNode
  /** Replaces the number. Finished steps still show a check. */
  icon?: React.ReactNode
  /** For the current step: work under way, or something to fix. */
  status?: "loading" | "error"
}

export function Step({ title, description, icon, status, className, ...props }: StepProps) {
  const step = React.useContext(StepContext)
  if (!step) throw new Error("<Step> must be used inside <Stepper>.")
  const { i, value, last, vertical, size, corner, pick } = step
  const done = i < value
  const current = i === value
  const mark = done ? "success" : current ? status : undefined

  const dot = React.useRef<HTMLSpanElement>(null)
  const line = React.useRef<HTMLSpanElement>(null)
  const pop = useSpring(1, (v) => {
    if (dot.current) dot.current.style.scale = v === 1 ? "" : `${v}`
  })
  const fill = useSpring(done ? 1 : 0, (v) => {
    const part = Math.max(0, Math.min(1, v))
    if (line.current) line.current.style.scale = vertical ? `1 ${part}` : `${part} 1`
  })
  const before = React.useRef(value)
  React.useEffect(() => {
    if (before.current === value) return
    before.current = value
    fill.to(done ? 1 : 0)
    if (!current) return
    // The circle swells as the line reaches it.
    const wait = setTimeout(() => {
      pop.kick(4)
      pop.to(1)
    }, 120)
    return () => clearTimeout(wait)
  }, [value, done, current, fill, pop])
  const shake = useSpring(0, (v) => {
    if (dot.current) dot.current.style.translate = v ? `${v}px` : ""
  }, 0.05)
  React.useEffect(() => {
    if (status !== "error" || !current) return
    shake.kick(240)
    shake.to(0)
  }, [status, current, shake])

  const [start] = React.useState(done ? 1 : 0)
  const small = size === "sm"
  const body = (
    <>
      <span
        ref={dot}
        aria-hidden="true"
        className={cn(
          "relative z-10 grid shrink-0 place-items-center border-2 font-semibold tabular-nums transition-colors",
          small ? "size-6 text-xs" : "size-8 text-sm",
          corner,
          done ? "border-primary bg-primary text-primary-foreground" : current ? "border-primary bg-background text-primary" : "border-input bg-background text-muted-foreground",
          mark === "error" && "border-destructive bg-destructive text-white"
        )}
      >
        {mark ? <StatusIcon key={mark} status={mark} className="size-4" /> : (icon ?? i + 1)}
      </span>
      <span className={cn("grid min-w-0 gap-0.5 text-left", vertical ? (small ? "pt-0.5" : "pt-1.5") : "pt-2 pr-2")}>
        <span className={cn("leading-snug font-semibold", small ? "text-xs" : "text-sm", !done && !current && "text-muted-foreground")}>{title}</span>
        {description && <span className={cn("text-xs text-muted-foreground", !vertical && "max-sm:hidden")}>{description}</span>}
        <span className="sr-only">{done ? "Done" : mark === "error" ? "Needs attention" : mark === "loading" ? "In progress" : ""}</span>
      </span>
    </>
  )
  const layout = cn("flex min-w-0", vertical ? "items-start gap-3" : "flex-col items-start", vertical && !last && "pb-6")
  const half = small ? 11 : 15

  return (
    <li {...props} aria-current={current ? "step" : undefined} className={cn("relative min-w-0", !vertical && (last ? "shrink-0" : "flex-1"), className)}>
      {!last && (
        <span
          aria-hidden="true"
          style={vertical ? { left: half, top: half * 2 + 2, bottom: 0 } : { top: half, left: half * 2 + 10, right: 0 }}
          className={cn("absolute overflow-hidden bg-input", vertical ? "w-0.5" : "h-0.5")}
        >
          <span ref={line} style={{ scale: vertical ? `1 ${start}` : `${start} 1` }} className={cn("block size-full bg-primary", vertical ? "origin-top" : "origin-left")} />
        </span>
      )}
      {pick && done ? (
        <button type="button" onClick={() => pick(i)} className={cn(layout, "cursor-pointer rounded-md outline-none hover:[&>span:last-child]:underline focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background")}>
          {body}
        </button>
      ) : (
        <div className={layout}>{body}</div>
      )}
    </li>
  )
}
