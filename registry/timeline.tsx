"use client"

import * as React from "react"
import { cn } from "@/lib/utils"
import { useSpring } from "@/lib/feel"
import { StatusIcon } from "@/components/ui/status-icon"

export type TimelineProps = React.ComponentProps<"ol"> & {
  /** Dots pop in one by one the first time they are seen. */
  animated?: boolean
}
const TimelineContext = React.createContext(true)

/** What happened, in order. */
export function Timeline({ animated = true, className, ...props }: TimelineProps) {
  return (
    <TimelineContext.Provider value={animated}>
      <ol {...props} className={cn("grid w-full text-sm", className)} />
    </TimelineContext.Provider>
  )
}

const marks = {
  done: "border-primary bg-primary text-primary-foreground",
  current: "border-primary bg-background text-primary",
  next: "border-input bg-background text-muted-foreground",
  failed: "border-destructive bg-destructive text-white",
}

export type TimelineItemProps = Omit<React.ComponentProps<"li">, "title"> & {
  title: React.ReactNode
  /** When it happened. */
  time?: React.ReactNode
  /** Replaces the dot. */
  icon?: React.ReactNode
  status?: keyof typeof marks
}

export function TimelineItem({ title, time, icon, status = "done", className, children, ...props }: TimelineItemProps) {
  const animated = React.useContext(TimelineContext)
  const el = React.useRef<HTMLLIElement>(null)
  const dot = React.useRef<HTMLSpanElement>(null)
  const line = React.useRef<HTMLSpanElement>(null)
  const pop = useSpring(1, (v) => {
    if (dot.current) dot.current.style.scale = v === 1 ? "" : `${Math.max(0, v)}`
  })
  const grow = useSpring(1, (v) => {
    if (line.current) line.current.style.scale = v === 1 ? "" : `1 ${Math.max(0, Math.min(1, v))}`
  })
  React.useLayoutEffect(() => {
    const item = el.current
    if (!animated || !item) return
    let timer = 0
    pop.jump(0)
    grow.jump(0)
    const watch = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return
      watch.disconnect()
      // Later ones wait their turn when several come into view together.
      const turn = [...(item.parentElement?.children ?? [])].indexOf(item)
      timer = window.setTimeout(() => {
        pop.to(1)
        grow.to(1, 0.7)
      }, Math.min(turn, 8) * 90)
    }, { threshold: 0.3 })
    watch.observe(item)
    return () => {
      watch.disconnect()
      clearTimeout(timer)
      pop.jump(1)
      grow.jump(1)
    }
  }, [animated, pop, grow])
  return (
    <li {...props} ref={el} aria-current={status === "current" ? "step" : undefined} className={cn("group/moment relative grid grid-cols-[28px_minmax(0,1fr)] gap-x-3 pb-6 last:pb-0", className)}>
      <span ref={line} aria-hidden="true" className={cn("absolute top-8 bottom-1 left-[13px] w-0.5 origin-top rounded-full group-last/moment:hidden", status === "done" ? "bg-primary/40" : "bg-border")} />
      <span ref={dot} aria-hidden="true" className={cn("grid size-7 place-items-center rounded-full border-2 [&>svg]:size-3.5", marks[status])}>
        {icon ?? (status === "done" ? <StatusIcon status="success" /> : status === "failed" ? <StatusIcon status="error" /> : <span className="size-2 rounded-full bg-current" />)}
      </span>
      <div className="min-w-0 pt-1">
        <div className="flex flex-wrap items-baseline justify-between gap-x-4">
          <p className={cn("font-semibold", status === "next" && "text-muted-foreground")}>{title}</p>
          {time && <span className="text-xs text-muted-foreground">{time}</span>}
        </div>
        {children && <div className="mt-1 text-muted-foreground">{children}</div>}
      </div>
    </li>
  )
}
