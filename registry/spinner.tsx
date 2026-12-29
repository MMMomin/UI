import * as React from "react"
import { cn } from "@/lib/utils"

const sizes = { sm: "text-base", md: "text-2xl", lg: "text-4xl" }

export type SpinnerProps = Omit<React.ComponentProps<"span">, "children"> & {
  variant?: "ring" | "dots"
  size?: keyof typeof sizes
  /** Read out by screen readers. */
  label?: string
}

/** Takes the text color. Size it with `size`, or with any text size class. */
export function Spinner({ variant = "ring", size = "md", label = "Loading", className, ...props }: SpinnerProps) {
  return (
    <span {...props} role="status" className={cn("inline-flex", sizes[size], className)}>
      <span className="sr-only">{label}</span>
      {variant === "ring" ? (
        <svg viewBox="0 0 16 16" className="size-[1em] animate-spin motion-reduce:animate-pulse" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
          <circle cx="8" cy="8" r="6" opacity="0.2" />
          <path d="M8 2a6 6 0 0 1 6 6" />
        </svg>
      ) : (
        <span aria-hidden="true" className="flex h-[1em] items-center gap-[0.18em]">
          {[0, 1, 2].map((i) => (
            <span key={i} style={{ animationDelay: `${i * 130 - 400}ms` }} className="size-[0.26em] animate-bounce rounded-full bg-current motion-reduce:animate-pulse" />
          ))}
        </span>
      )}
    </span>
  )
}
