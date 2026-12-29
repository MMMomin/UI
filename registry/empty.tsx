"use client"

import * as React from "react"
import { cn } from "@/lib/utils"
import { useShape, useSpring, type ShapeName } from "@/lib/feel"

export type EmptyProps = Omit<React.ComponentProps<"div">, "title"> & {
  /** A small picture. It springs in when the empty state appears. */
  icon?: React.ReactNode
  title: React.ReactNode
  /** What will show up here, or what to try. */
  description?: React.ReactNode
  /** Buttons or links under the text. */
  action?: React.ReactNode
  /** Draws a dashed frame around it. */
  framed?: boolean
  shape?: ShapeName
}

/** Takes the place of a list that has nothing in it. */
export function Empty({ icon, title, description, action, framed = false, shape, className, ...props }: EmptyProps) {
  const round = useShape(shape)
  const el = React.useRef<HTMLDivElement>(null)
  const pop = useSpring(1, (v) => {
    if (!el.current) return
    el.current.style.scale = v === 1 ? "" : `${Math.max(0, v)}`
    el.current.style.rotate = v === 1 ? "" : `${(1 - v) * -14}deg`
  })
  React.useLayoutEffect(() => {
    pop.jump(0.5)
    pop.to(1)
  }, [pop])
  return (
    <div {...props} className={cn("grid w-full justify-items-center px-6 py-10 text-center", framed && ["border border-dashed border-input", round.panel], className)}>
      {icon && (
        <div ref={el} aria-hidden="true" className={cn("mb-4 grid size-12 place-items-center bg-muted text-muted-foreground [&_svg]:size-6", round.medium)}>
          {icon}
        </div>
      )}
      <p className="font-semibold text-balance text-foreground">{title}</p>
      {description && <p className="mt-1 max-w-sm text-sm text-pretty text-muted-foreground">{description}</p>}
      {action && <div className="mt-5 flex flex-wrap justify-center gap-2">{action}</div>}
    </div>
  )
}
