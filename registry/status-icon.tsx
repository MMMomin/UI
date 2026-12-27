"use client"

import * as React from "react"
import { cn } from "@/lib/utils"
import { useSpring } from "@/lib/feel"

export type Status = "loading" | "success" | "error" | "warning" | "info"

const marks: Record<Exclude<Status, "loading">, string> = {
  success: "M3.5 8.5l3 3 6-7",
  error: "M4.5 4.5l7 7M11.5 4.5l-7 7",
  warning: "M8 3.5v5.5M8 12.4v.1",
  info: "M8 7v5.5M8 3.6v.1",
}

/** Pops in on the current feel. Give it `key={status}` so each change pops again. */
export function StatusIcon({ status, className }: { status: Status; className?: string }) {
  const el = React.useRef<SVGSVGElement>(null)
  const pop = useSpring(1, (v) => {
    if (el.current) el.current.style.scale = `${Math.max(0, v)}`
  })
  React.useLayoutEffect(() => {
    pop.jump(0.3)
    pop.to(1)
  }, [pop])

  return (
    <svg
      ref={el}
      viewBox="0 0 16 16"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className={cn("size-[1.15em] shrink-0", className)}
    >
      {status === "loading" ? (
        <g className="origin-center animate-spin">
          <circle cx="8" cy="8" r="6" opacity="0.25" />
          <path d="M8 2a6 6 0 0 1 6 6" />
        </g>
      ) : (
        <path d={marks[status]} />
      )}
    </svg>
  )
}
