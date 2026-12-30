"use client"

import * as React from "react"
import { cn } from "@/lib/utils"
import { useSpring, type ShapeName } from "@/lib/feel"
import { useTheme, type Theme } from "@/lib/theme"
import { Button } from "@/components/ui/button"
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs"

const pictures: Record<Theme, string> = {
  light: "M8 10.75a2.75 2.75 0 1 0 0-5.5 2.75 2.75 0 0 0 0 5.5zM8 1.75v1.25M8 13v1.25M1.75 8H3M13 8h1.25M3.6 3.6l.9.900M11.5 11.5l.9.900M12.4 3.6l-.9.900M4.5 11.5l-.9.900",
  dark: "M13.5 9.75A6 6 0 0 1 6.25 2.5a6 6 0 1 0 7.25 7.25z",
  system: "M2.25 3h11.5v8H2.25zM6 13.5h4M8 11v2.5",
}

export type ThemeSwitcherProps = {
  /** Three choices side by side, or one button that turns between light and dark. */
  variant?: "tabs" | "button"
  /** Shows the words next to the pictures. */
  showLabels?: boolean
  size?: "sm" | "md"
  labels?: Record<Theme, string> & { group: string; flip: string }
  shape?: ShapeName
  className?: string
}

const words = { light: "Light", dark: "Dark", system: "System", group: "Theme", flip: "Switch between light and dark" }

/** Light, dark, or whatever the device uses. The choice is kept for the next visit. */
export function ThemeSwitcher({ variant = "tabs", showLabels = false, size = "md", labels = words, shape, className }: ThemeSwitcherProps) {
  const { theme, shown, setTheme } = useTheme()
  if (variant === "button")
    return (
      <Button size={size === "sm" ? "icon-sm" : "icon"} variant="ghost" shape={shape} aria-label={labels.flip} onClick={() => setTheme(shown === "dark" ? "light" : "dark")} className={className}>
        <SunMoon dark={shown === "dark"} />
      </Button>
    )
  return (
    <Tabs value={theme} onValueChange={(next) => setTheme(next as Theme)} className={cn("w-fit", className)}>
      <TabsList size={size} shape={shape} aria-label={labels.group}>
        {(["light", "dark", "system"] as const).map((name) => (
          <TabsTrigger key={name} value={name} aria-label={labels[name]}>
            <svg viewBox="0 0 16 16" className="size-4" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={pictures[name]} /></svg>
            {showLabels && labels[name]}
          </TabsTrigger>
        ))}
      </TabsList>
    </Tabs>
  )
}

/** One picture that turns from a sun into a moon: the rays pull in while a shadow slides over. */
function SunMoon({ dark }: { dark: boolean }) {
  const id = React.useId()
  const rays = React.useRef<SVGGElement>(null)
  const disc = React.useRef<SVGCircleElement>(null)
  const shadow = React.useRef<SVGCircleElement>(null)
  const turn = useSpring(dark ? 1 : 0, (v) => {
    if (rays.current) {
      rays.current.style.scale = `${Math.max(0, 1 - v)}`
      rays.current.style.rotate = `${v * 60}deg`
    }
    disc.current?.setAttribute("r", `${3.2 + 2.6 * v}`)
    shadow.current?.setAttribute("cx", `${16 - 5.2 * v}`)
    shadow.current?.setAttribute("cy", `${0 + 5.2 * v}`)
  })
  React.useEffect(() => turn.to(dark ? 1 : 0), [dark, turn])
  const [start] = React.useState(dark ? 1 : 0)
  return (
    <svg viewBox="0 0 16 16" className="size-[1.15rem]" aria-hidden="true">
      <mask id={id}><rect width="16" height="16" fill="#fff" /><circle ref={shadow} cx={16 - 5.2 * start} cy={5.2 * start} r="5" fill="#000" /></mask>
      <circle ref={disc} cx="8" cy="8" r={3.2 + 2.6 * start} fill="currentColor" mask={`url(#${id})`} />
      <g ref={rays} style={{ scale: `${1 - start}` }} className="origin-center" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round"><path d="M8 1v1.5M8 13.5V15M1 8h1.5M13.5 8H15M3.05 3.05l1.06 1.06M11.89 11.89l1.06 1.06M12.95 3.05l-1.06 1.06M4.11 11.89l-1.06 1.06" /></g>
    </svg>
  )
}
