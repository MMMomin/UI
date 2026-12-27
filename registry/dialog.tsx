"use client"

import * as React from "react"
import { cn } from "@/lib/utils"
import { prefersReducedMotion, shapes, useFeel, useShape, useSpring, type ShapeName } from "@/lib/feel"

type DialogState = {
  id: string
  open: boolean
  setOpen: (open: boolean) => void
  originRef: React.RefObject<HTMLElement | null>
}
const DialogContext = React.createContext<DialogState | null>(null)
function useDialog() {
  const context = React.useContext(DialogContext)
  if (!context) throw new Error("Dialog parts must be used inside <Dialog>.")
  return context
}

export function Dialog({
  open,
  defaultOpen = false,
  onOpenChange,
  children,
}: {
  open?: boolean
  defaultOpen?: boolean
  onOpenChange?: (open: boolean) => void
  children: React.ReactNode
}) {
  const id = React.useId()
  const [inner, setInner] = React.useState(defaultOpen)
  const originRef = React.useRef<HTMLElement>(null)
  const setOpen = (next: boolean) => {
    if (open === undefined) setInner(next)
    onOpenChange?.(next)
  }
  return (
    <DialogContext.Provider value={{ id, open: open ?? inner, setOpen, originRef }}>
      {children}
    </DialogContext.Provider>
  )
}

type Clickable = { onClick?: React.MouseEventHandler<HTMLElement> }

/** Wrap a single button. The dialog grows out of it. */
export function DialogTrigger({ children }: { children: React.ReactElement<Clickable> }) {
  const { setOpen, originRef } = useDialog()
  const onClick: React.MouseEventHandler<HTMLElement> = (e) => {
    children.props.onClick?.(e)
    if (e.defaultPrevented) return
    originRef.current = e.currentTarget
    setOpen(true)
  }
  return React.cloneElement(children, { onClick })
}

/** Wrap a single button that closes the dialog. */
export function DialogClose({ children }: { children: React.ReactElement<Clickable> }) {
  const { setOpen } = useDialog()
  const onClick: React.MouseEventHandler<HTMLElement> = (e) => {
    children.props.onClick?.(e)
    if (!e.defaultPrevented) setOpen(false)
  }
  return React.cloneElement(children, { onClick })
}

const widths = { sm: "max-w-sm", md: "max-w-lg", lg: "max-w-3xl" }

const places = {
  center: { page: "place-items-center p-4", panel: "max-h-full border" },
  bottom: { page: "items-end justify-items-center", panel: "max-h-[90%] origin-bottom rounded-t-2xl border-t" },
  right: { page: "items-stretch justify-items-end", panel: "h-full origin-right rounded-l-2xl border-l" },
  left: { page: "items-stretch justify-items-start", panel: "h-full origin-left rounded-r-2xl border-r" },
}

export type DialogContentProps = React.ComponentProps<"div"> & {
  size?: keyof typeof widths
  /** Center grows out of the trigger. The others slide in as sheets. */
  placement?: keyof typeof places
  /** Set to false while work is under way. Escape and outside clicks then bounce off. */
  dismissible?: boolean
  showClose?: boolean
  /** Corners for this dialog only. Set them for all components on FeelProvider. */
  shape?: ShapeName
  closeLabel?: string
}

export function DialogContent({
  size = "sm",
  placement = "center",
  dismissible = true,
  showClose = false,
  shape,
  closeLabel = "Close",
  className,
  children,
  ...props
}: DialogContentProps) {
  const { id, open, setOpen, originRef } = useDialog()
  const { squash } = useFeel()
  const round = useShape(shape)
  const root = React.useRef<HTMLDialogElement>(null)
  const overlay = React.useRef<HTMLDivElement>(null)
  const panel = React.useRef<HTMLDivElement>(null)

  // A sheet that overshoots stretches instead of lifting off its edge.
  const x = useSpring(0, (v) => {
    const past = placement === "right" ? -v : placement === "left" ? v : 0
    const over = past > 0 && panel.current ? past / panel.current.offsetWidth : 0
    panel.current?.style.setProperty("--x", `${over ? 0 : v}px`)
    panel.current?.style.setProperty("--kx", `${1 + over}`)
  }, 0.05)
  const y = useSpring(0, (v) => {
    const over = placement === "bottom" && v < 0 && panel.current ? -v / panel.current.offsetHeight : 0
    panel.current?.style.setProperty("--y", `${over ? 0 : v}px`)
    panel.current?.style.setProperty("--ky", `${1 + over}`)
  }, 0.05)
  const scale = useSpring(1, (v) => panel.current?.style.setProperty("--s", `${v}`), 0.0005)

  // Native <dialog> gives us the focus trap, the inert page and focus return.
  React.useLayoutEffect(() => {
    const dialog = root.current
    const box = panel.current
    const shade = overlay.current
    if (!dialog || !box || !shade) return
    const quick = prefersReducedMotion() ? 0 : 1

    if (open) {
      for (const el of [box, shade]) el.getAnimations().forEach((a) => a.cancel())
      if (!dialog.open) dialog.showModal()
      x.jump(0)
      y.jump(0)
      scale.jump(1)
      if (placement === "bottom") y.jump(box.offsetHeight * 0.6)
      else if (placement === "right") x.jump(box.offsetWidth * 0.6)
      else if (placement === "left") x.jump(box.offsetWidth * -0.6)
      else {
        const to = box.getBoundingClientRect()
        const from = originRef.current?.getBoundingClientRect()
        if (from) {
          x.jump((from.left + from.width / 2 - to.left - to.width / 2) * 0.3)
          y.jump((from.top + from.height / 2 - to.top - to.height / 2) * 0.3)
        }
        scale.jump(0.9 - 0.22 * squash)
      }
      x.to(0)
      y.to(0)
      scale.to(1)
      box.animate([{ opacity: 0 }, { opacity: 1 }], 130 * quick)
      shade.animate([{ opacity: 0 }, { opacity: 1 }], 220 * quick)
    } else if (dialog.open) {
      // Leaving is quicker than arriving, and never bounces.
      if (placement === "bottom") y.to(box.offsetHeight, 1.5)
      else if (placement === "right") x.to(box.offsetWidth, 1.5)
      else if (placement === "left") x.to(-box.offsetWidth, 1.5)
      else scale.to(0.93, 2.5)
      const options = { duration: 160 * quick, fill: "forwards" } as const
      shade.animate([{ opacity: 1 }, { opacity: 0 }], options)
      const fade = box.animate([{ opacity: 1 }, { opacity: 0 }], options)
      fade.onfinish = () => dialog.close()
    }
    // the rest only shapes the entrance, so changing it must not replay the effect
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open])

  React.useEffect(() => {
    if (!open) return
    const page = document.documentElement
    const { overflow, paddingRight } = page.style
    const bar = window.innerWidth - page.clientWidth
    page.style.overflow = "hidden"
    if (bar) page.style.paddingRight = `${bar}px`
    return () => {
      page.style.overflow = overflow
      page.style.paddingRight = paddingRight
    }
  }, [open])

  const dismiss = () => {
    if (dismissible) return setOpen(false)
    scale.kick(0.7)
    scale.to(1)
  }

  return (
    <dialog
      ref={root}
      aria-labelledby={`${id}-title`}
      aria-describedby={`${id}-description`}
      onKeyDown={(e) => {
        // Handled here because browsers force a dialog shut on the second Escape.
        if (e.key !== "Escape") return
        e.preventDefault()
        dismiss()
      }}
      onCancel={(e) => { e.preventDefault(); dismiss() }}
      onClose={() => { if (open) setOpen(false) }}
      className={cn(
        "fixed inset-0 m-0 size-full max-h-none max-w-none overflow-hidden bg-transparent text-foreground backdrop:bg-transparent open:grid",
        places[placement].page
      )}
    >
      <div ref={overlay} onClick={dismiss} className="absolute inset-0 bg-black/50" />
      <div
        ref={panel}
        {...props}
        style={{
          transform: "translate(var(--x, 0), var(--y, 0)) scale(var(--s, 1)) scale(var(--kx, 1), var(--ky, 1))",
          ...props.style,
        }}
        className={cn(
          "relative w-full overflow-y-auto border-border bg-background p-6 shadow-2xl",
          widths[size],
          places[placement].panel,
          (placement === "center" || round === shapes.sharp) && round.panel,
          className
        )}
      >
        {children}
        {showClose && (
          <button
            type="button"
            aria-label={closeLabel}
            onClick={dismiss}
            className={cn("absolute top-4 right-4 grid size-8 cursor-pointer place-items-center text-muted-foreground outline-none hover:bg-muted hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring", round.small)}
          >
            <svg width="12" height="12" viewBox="0 0 12 12" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" aria-hidden="true">
              <path d="M2 2l8 8M10 2l-8 8" />
            </svg>
          </button>
        )}
      </div>
    </dialog>
  )
}

export function DialogTitle({ className, ...props }: React.ComponentProps<"h2">) {
  const { id } = useDialog()
  return <h2 {...props} id={`${id}-title`} className={cn("text-lg font-semibold text-balance", className)} />
}

export function DialogDescription({ className, ...props }: React.ComponentProps<"p">) {
  const { id } = useDialog()
  return <p {...props} id={`${id}-description`} className={cn("mt-2 text-sm text-muted-foreground", className)} />
}

/** Scrolls on its own, so the title and footer stay in view. */
export function DialogBody({ className, ...props }: React.ComponentProps<"div">) {
  return <div tabIndex={0} {...props} className={cn("mt-4 max-h-[45vh] overflow-y-auto text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring", className)} />
}

export function DialogFooter({ className, ...props }: React.ComponentProps<"div">) {
  return <div {...props} className={cn("mt-6 flex justify-end gap-2.5", className)} />
}
