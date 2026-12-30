"use client"

import * as React from "react"
import { cn } from "@/lib/utils"
import { ShapeContext, useSpring, type ShapeName } from "@/lib/feel"

const sizes = {
  xs: "size-6 text-[10px]",
  sm: "size-8 text-xs",
  md: "size-10 text-sm",
  lg: "size-12 text-base",
  xl: "size-16 text-xl",
}
const dots = { online: "bg-emerald-500", away: "bg-amber-400", busy: "bg-red-500", offline: "bg-muted-foreground/50" }

type Look = { size?: keyof typeof sizes; shape?: ShapeName }
const GroupContext = React.createContext<Look | null>(null)

/** Square for sharp, a circle for everything else. */
function useCorner(own?: ShapeName, group?: ShapeName) {
  const shared = React.useContext(ShapeContext)
  return (own ?? group ?? shared) === "sharp" ? "rounded-none" : "rounded-full"
}

const initials = (name = "") =>
  name.split(/\s+/).filter(Boolean).slice(0, 2).map((word) => [...word][0]).join("").toUpperCase()

export type AvatarProps = Omit<React.ComponentProps<"span">, "children"> &
  Look & {
    /** The picture. Without it, or if it fails to load, the initials show. */
    src?: string
    /** The person's name. It is read out, and its initials are the fallback. */
    name?: string
    status?: keyof typeof dots
    /** A small picture at the corner, for example a check for a verified person. Say what it means in name. */
    badge?: React.ReactNode
  }

export function Avatar({ src, name, size, shape, status, badge, className, ...props }: AvatarProps) {
  const group = React.useContext(GroupContext)
  const corner = useCorner(shape, group?.shape)
  const el = React.useRef<HTMLSpanElement>(null)
  const img = React.useRef<HTMLImageElement>(null)
  const [failed, setFailed] = React.useState<string | null>(null)

  const show = useSpring(1, (v) => {
    if (!img.current) return
    img.current.style.scale = `${0.8 + 0.2 * v}`
    img.current.style.opacity = `${Math.max(0, Math.min(1, v * 1.5))}`
  })
  // In a group, the one under the pointer steps forward.
  const lift = useSpring(0, (v) => {
    if (el.current) el.current.style.translate = v ? `0 ${-4 * v}px` : ""
  })
  const hover = group && {
    onPointerEnter: (e: React.PointerEvent) => { if (e.pointerType === "mouse") lift.to(1) },
    onPointerLeave: () => lift.to(0),
  }

  return (
    <span
      role="img"
      aria-label={status && name ? `${name}, ${status}` : name}
      {...hover}
      {...props}
      ref={el}
      className={cn(
        "relative inline-grid shrink-0 place-items-center bg-muted font-semibold text-muted-foreground select-none",
        sizes[size ?? group?.size ?? "md"],
        corner,
        group && "-ml-2 ring-2 ring-background first:ml-0 hover:z-10",
        className
      )}
    >
      <span aria-hidden="true">{initials(name)}</span>
      {src && failed !== src && (
        <img
          ref={img}
          src={src}
          alt=""
          draggable={false}
          onLoad={() => {
            show.jump(0)
            show.to(1)
          }}
          onError={() => setFailed(src)}
          className={cn("absolute inset-0 size-full object-cover", corner)}
        />
      )}
      {badge && <span aria-hidden="true" className="absolute -right-0.5 -bottom-0.5 grid size-[42%] min-w-3.5 place-items-center rounded-full bg-background [&>svg]:size-full">{badge}</span>}
      {status && !badge && (
        <span aria-hidden="true" className={cn("absolute right-0 bottom-0 size-[28%] min-w-2 rounded-full ring-2 ring-background", dots[status])} />
      )}
    </span>
  )
}

export type AvatarGroupProps = React.ComponentProps<"div"> & Look & {
  /** Show this many, then a count of the rest. */
  max?: number
}

export function AvatarGroup({ max, size = "md", shape, className, children, ...props }: AvatarGroupProps) {
  const corner = useCorner(shape)
  const all = React.Children.toArray(children)
  const shown = max === undefined ? all : all.slice(0, max)
  const rest = all.length - shown.length
  return (
    <GroupContext.Provider value={{ size, shape }}>
      <div {...props} role="group" className={cn("flex items-center", className)}>
        {shown}
        {rest > 0 && (
          <span
            role="img"
            aria-label={`${rest} more`}
            className={cn("relative -ml-2 inline-grid shrink-0 place-items-center bg-muted font-semibold text-foreground ring-2 ring-background", sizes[size], corner)}
          >
            +{rest}
          </span>
        )}
      </div>
    </GroupContext.Provider>
  )
}
