"use client"

import * as React from "react"
import { cn } from "@/lib/utils"
import { useShape, useSpring, type ShapeName } from "@/lib/feel"
import { StatusIcon } from "@/components/ui/status-icon"

const tones = {
  primary: { rest: "bg-primary/10 text-foreground", full: "bg-primary text-primary-foreground" },
  destructive: { rest: "bg-destructive/10 text-red-800 dark:bg-destructive/20 dark:text-red-300", full: "bg-destructive text-white" },
}
const sizes = { sm: "h-8 px-3 text-xs", md: "h-10 px-5 text-sm", lg: "h-12 px-7 text-base" }

export type HoldButtonProps = Omit<React.ComponentProps<"button">, "children"> & {
  children: React.ReactNode
  /** Runs once it has been held long enough. */
  onConfirm: () => void
  /** Milliseconds to hold. */
  duration?: number
  /** Shown for a moment afterwards. */
  doneLabel?: React.ReactNode
  /** Shown when it is pressed without holding, by a screen reader for example. A second press then confirms. */
  againLabel?: string
  tone?: keyof typeof tones
  size?: keyof typeof sizes
  shape?: ShapeName
}

/** Fills while it is held. Let go early and the color springs back. */
export function HoldButton({
  children,
  onConfirm,
  duration = 900,
  doneLabel = "Done",
  againLabel = "Press again to confirm",
  tone = "destructive",
  size = "md",
  shape,
  className,
  ...props
}: HoldButtonProps) {
  const round = useShape(shape)
  const root = React.useRef<HTMLButtonElement>(null)
  const cover = React.useRef<HTMLSpanElement>(null)
  const [step, setStep] = React.useState<"rest" | "again" | "done">("rest")
  const holding = React.useRef(false)
  const frame = React.useRef(0)
  const timer = React.useRef(0)
  React.useEffect(() => () => {
    cancelAnimationFrame(frame.current)
    clearTimeout(timer.current)
  }, [])

  const fill = useSpring(0, (v) => {
    if (cover.current) cover.current.style.clipPath = `inset(0 ${100 - Math.max(0, Math.min(1, v)) * 100}% 0 0)`
  })
  const press = useSpring(0, (v, _velocity, feel) => {
    if (root.current) root.current.style.scale = `${1 - v * (0.03 - 0.07 * feel.squash)} ${1 - v * (0.03 + 0.07 * feel.squash)}`
  })

  const later = (ms: number) => {
    clearTimeout(timer.current)
    timer.current = window.setTimeout(() => {
      setStep("rest")
      fill.to(0, 1.5)
    }, ms)
  }
  const confirm = () => {
    holding.current = false
    cancelAnimationFrame(frame.current)
    fill.to(1, 3)
    press.kick(-8)
    press.to(0)
    setStep("done")
    later(1400)
    onConfirm()
  }
  const begin = () => {
    if (holding.current || step === "done") return
    holding.current = true
    press.to(1, 1.6)
    const from = Math.max(0, fill.value)
    const start = performance.now()
    fill.stop()
    const run = (now: number) => {
      const part = Math.min(1, from + (now - start) / duration)
      fill.jump(part)
      if (part >= 1) confirm()
      else frame.current = requestAnimationFrame(run)
    }
    frame.current = requestAnimationFrame(run)
  }
  const cancel = () => {
    if (!holding.current) return
    holding.current = false
    cancelAnimationFrame(frame.current)
    press.to(0)
    fill.to(0, 1.2)
  }

  const label = (
    <span className="inline-flex items-center gap-2">
      {step === "done" && <StatusIcon status="success" />}
      {step === "done" ? doneLabel : step === "again" ? againLabel : children}
    </span>
  )
  const face = "absolute inset-0 flex items-center justify-center font-semibold whitespace-nowrap"

  return (
    <button
      type="button"
      {...props}
      ref={root}
      onPointerDown={(e) => {
        props.onPointerDown?.(e)
        if (e.button !== 0) return
        e.currentTarget.setPointerCapture(e.pointerId)
        begin()
      }}
      onPointerUp={(e) => { props.onPointerUp?.(e); cancel() }}
      onPointerCancel={(e) => { props.onPointerCancel?.(e); cancel() }}
      onContextMenu={(e) => { props.onContextMenu?.(e); if (holding.current) e.preventDefault() }}
      onKeyDown={(e) => {
        props.onKeyDown?.(e)
        if (e.key !== " " && e.key !== "Enter") return
        e.preventDefault() // so holding a key doesn't press it over and over
        if (!e.repeat) begin()
      }}
      onKeyUp={(e) => { props.onKeyUp?.(e); if (e.key === " " || e.key === "Enter") { e.preventDefault(); cancel() } }}
      onBlur={(e) => { props.onBlur?.(e); cancel() }}
      onClick={(e) => {
        props.onClick?.(e)
        // Assistive tools press without holding. They get a second press instead.
        if (e.detail !== 0 || step === "done") return
        if (step === "again") confirm()
        else {
          setStep("again")
          later(4000)
        }
      }}
      className={cn(
        "relative inline-flex shrink-0 cursor-pointer touch-none items-center justify-center overflow-hidden font-semibold whitespace-nowrap outline-none select-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background disabled:pointer-events-none disabled:opacity-50",
        sizes[size],
        size === "sm" ? round.small : size === "md" ? round.medium : round.large,
        tones[tone].rest,
        className
      )}
    >
      {/* The longest label holds the width. */}
      <span aria-hidden="true" className="invisible grid [&>*]:col-start-1 [&>*]:row-start-1">
        <span>{children}</span>
        <span className="pl-6">{doneLabel}</span>
        {step === "again" && <span>{againLabel}</span>}
      </span>
      <span className={face}>{label}</span>
      <span ref={cover} aria-hidden="true" style={{ clipPath: "inset(0 100% 0 0)" }} className={cn(face, tones[tone].full)}>{label}</span>
      <span role="status" className="sr-only">{step === "again" ? againLabel : step === "done" ? doneLabel : ""}</span>
    </button>
  )
}
