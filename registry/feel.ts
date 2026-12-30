"use client"

import * as React from "react"

/** response: seconds per swing, bounce: 0-0.7, squash: 0-1. Pass your own numbers to FeelProvider for anything in between. */
export type Feel = { response: number; bounce: number; squash: number }

export const feels = {
  bouncy: { response: 0.38, bounce: 0.45, squash: 0.7 },
  crisp: { response: 0.22, bounce: 0, squash: 0 },
} satisfies Record<string, Feel>

export type FeelName = keyof typeof feels

export const FeelContext = React.createContext<Feel>(feels.bouncy)
export const useFeel = () => React.useContext(FeelContext)

/** Corners. "rounded" follows the radius of your theme. */
export const shapes = {
  sharp: { small: "rounded-none", medium: "rounded-none", large: "rounded-none", card: "rounded-none", panel: "rounded-none", knob: "rounded-none" },
  rounded: { small: "rounded-md", medium: "rounded-lg", large: "rounded-lg", card: "rounded-lg", panel: "rounded-xl", knob: "rounded-sm" },
  full: { small: "rounded-full", medium: "rounded-full", large: "rounded-full", card: "rounded-[24px]", panel: "rounded-[28px]", knob: "rounded-full" },
}

export type ShapeName = keyof typeof shapes

export const ShapeContext = React.createContext<ShapeName>("rounded")

/** The corners for the current shape, unless this one component asks for another. */
export function useShape(own?: ShapeName) {
  const shared = React.useContext(ShapeContext)
  return shapes[own ?? shared]
}

export const prefersReducedMotion = () =>
  typeof window !== "undefined" &&
  window.matchMedia("(prefers-reduced-motion: reduce)").matches

/** Keeps custom numbers inside the range where springs settle. */
export function safeFeel({ response, bounce, squash }: Feel): Feel {
  const limit = (n: number, low: number, high: number, fallback: number) =>
    Number.isFinite(n) ? Math.min(high, Math.max(low, n)) : fallback
  return {
    response: limit(response, 0.05, 2, 0.38),
    bounce: limit(bounce, 0, 0.9, 0),
    squash: limit(squash, 0, 1, 0),
  }
}

type Draw = (value: number, velocity: number, feel: Feel) => void

/** A spring that keeps its velocity when the target changes mid-flight. */
export class Spring {
  value: number
  target: number
  velocity = 0
  private feel: Feel = feels.bouncy
  private draw: Draw = () => {}
  private precision: number
  private stiffness = 1
  private raf = 0
  private last = 0

  constructor(value: number, precision: number) {
    this.value = value
    this.target = value
    this.precision = precision
  }
  configure(feel: Feel, draw: Draw) {
    this.feel = feel
    this.draw = draw
  }
  /** Head for a new target. Higher stiffness gets there faster. */
  to(target: number, stiffness = 1) {
    if (prefersReducedMotion()) return this.jump(target)
    this.target = target
    this.stiffness = stiffness
    if (this.raf) return
    this.last = performance.now()
    this.raf = requestAnimationFrame(this.tick)
  }
  /** Go somewhere at once, without moving through the space between. */
  jump(value: number) {
    this.stop()
    this.value = this.target = value
    this.velocity = 0
    this.draw(value, 0, this.feel)
  }
  /** Shift the current position but keep the speed. */
  nudge(offset: number) {
    this.value += offset
    this.draw(this.value, this.velocity, this.feel)
  }
  /** Add speed, for a tap or a flick. */
  kick(velocity: number) {
    this.velocity += velocity
  }
  stop() {
    cancelAnimationFrame(this.raf)
    this.raf = 0
  }
  private tick = (now: number) => {
    const { response, bounce } = this.feel
    const k = ((2 * Math.PI) / response) ** 2 * this.stiffness
    const c = ((4 * Math.PI * (1 - bounce)) / response) * Math.sqrt(this.stiffness)
    const elapsed = Math.min(0.064, Math.max(0, now - this.last) / 1000)
    this.last = now
    const steps = Math.max(1, Math.ceil(elapsed / 0.004))
    const dt = elapsed / steps
    for (let i = 0; i < steps; i++) {
      this.velocity += (-k * (this.value - this.target) - c * this.velocity) * dt
      this.value += this.velocity * dt
    }
    const settled =
      Math.abs(this.value - this.target) < this.precision &&
      Math.abs(this.velocity) < this.precision * 20
    if (settled) {
      this.value = this.target
      this.velocity = 0
      this.raf = 0
    } else {
      this.raf = requestAnimationFrame(this.tick)
    }
    this.draw(this.value, this.velocity, this.feel)
  }
}

/** A spring that follows the current feel. `draw` runs on every frame. */
export function useSpring(initial: number, draw: Draw, precision = 0.001) {
  const feel = useFeel()
  const [spring] = React.useState(() => new Spring(initial, precision))
  React.useLayoutEffect(() => spring.configure(feel, draw))
  React.useEffect(() => () => spring.stop(), [spring])
  return spring
}

/** The same spring as a CSS timing function, for transition or element.animate(). */
export function springCurve(feel: Feel) {
  const { response, bounce } = safeFeel(feel)
  const k = ((2 * Math.PI) / response) ** 2
  const c = (4 * Math.PI * (1 - bounce)) / response
  const points = [0]
  let [x, v] = [0, 0]
  let settled = 0
  // Follow it in steps of 1 ms until it rests, at most three seconds.
  for (let i = 1; i <= 3000; i++) {
    v += (-k * (x - 1) - c * v) * 0.001
    x += v * 0.001
    points.push(x)
    if (Math.abs(x - 1) > 0.002) settled = i
  }
  const duration = Math.min(3000, settled + 10)
  const steps = 40
  const at = Array.from({ length: steps + 1 }, (_, i) => (i === steps ? 1 : Number(points[Math.round((i / steps) * duration)].toFixed(3))))
  return { duration, easing: `linear(${at.join(", ")})` }
}
