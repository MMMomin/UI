"use client"

import * as React from "react"
import { cn } from "@/lib/utils"
import { useShape, useSpring, type ShapeName } from "@/lib/feel"

export type SkeletonProps = React.ComponentProps<"div"> & {
  /** With children: grey while true, then the children spring in. */
  loading?: boolean
  shape?: ShapeName
}

/**
 * A grey placeholder. On its own, size it with classes.
 * Around children, it takes their size, so nothing jumps when the real content arrives.
 */
export function Skeleton({ loading = true, shape, className, children, ...props }: SkeletonProps) {
  const round = useShape(shape)
  const inner = React.useRef<HTMLDivElement>(null)
  const show = useSpring(loading ? 0 : 1, (v) => {
    if (!inner.current) return
    inner.current.style.opacity = `${Math.max(0, Math.min(1, v))}`
    inner.current.style.scale = v === 1 ? "" : `${0.96 + 0.04 * v}`
  })
  React.useEffect(() => show.to(loading ? 0 : 1), [loading, show])
  const grey = cn("animate-pulse bg-muted motion-reduce:animate-none", round.small)

  if (children === undefined) return <div aria-hidden="true" {...props} className={cn(grey, className)} />
  return (
    <div {...props} aria-busy={loading || undefined} className={cn("relative", className)}>
      <div ref={inner} inert={loading} style={{ opacity: loading ? 0 : 1 }}>
        {children}
      </div>
      {loading && <div aria-hidden="true" className={cn("absolute inset-0", grey)} />}
    </div>
  )
}
