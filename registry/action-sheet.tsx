"use client"

import * as React from "react"
import { cn } from "@/lib/utils"
import { useShape } from "@/lib/feel"
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogTitle, DialogTrigger, type DialogContentProps } from "@/components/ui/dialog"

// Opening, closing and the trigger are the ones from Dialog.
export { Dialog as ActionSheet, DialogTrigger as ActionSheetTrigger }

export type ActionSheetContentProps = Omit<DialogContentProps, "placement" | "draggable" | "size" | "title" | "showClose"> & {
  /** What the actions are about. Screen readers read it first. */
  title: React.ReactNode
  description?: React.ReactNode
  cancelLabel?: string
}

/** A short list of things to do, from the bottom of the screen. Drag it down to put it away. */
export function ActionSheetContent({ title, description, cancelLabel = "Cancel", shape, className, children, ...props }: ActionSheetContentProps) {
  const round = useShape(shape)
  const block = cn("overflow-hidden border border-border bg-background shadow-xl", round.panel)
  const step = (e: React.KeyboardEvent<HTMLDivElement>) => {
    const to = { ArrowDown: 1, ArrowUp: -1 }[e.key]
    if (!to && e.key !== "Home" && e.key !== "End") return
    const all = [...e.currentTarget.querySelectorAll<HTMLElement>("button:not(:disabled)")]
    const now = all.indexOf(document.activeElement as HTMLElement)
    e.preventDefault()
    if (to) all[(now + to + all.length) % all.length]?.focus()
    else (e.key === "Home" ? all[0] : all[all.length - 1])?.focus()
  }
  return (
    <DialogContent
      size="md"
      placement="bottom"
      draggable
      shape={shape}
      {...props}
      className={cn("max-w-md overflow-visible border-0 bg-transparent p-3 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] shadow-none [&>span:first-child]:hidden", className)}
    >
      <div onKeyDown={step} className="grid gap-2">
        <div className={block}>
          <div className="border-b border-border px-5 py-3.5 text-center">
            <DialogTitle className="text-sm">{title}</DialogTitle>
            {description && <DialogDescription className="mt-0.5 text-[13px]">{description}</DialogDescription>}
          </div>
          <div className="divide-y divide-border">{children}</div>
        </div>
        <DialogClose>
          <button type="button" className={cn(block, "h-13 w-full cursor-pointer touch-manipulation text-base font-semibold outline-none transition-colors hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset active:bg-muted")}>{cancelLabel}</button>
        </DialogClose>
      </div>
    </DialogContent>
  )
}

export type ActionSheetItemProps = Omit<React.ComponentProps<"button">, "onSelect"> & {
  icon?: React.ReactNode
  /** Red, for something that is lost for good. Put it last. */
  destructive?: boolean
  onSelect?: () => void
}

/** Runs its action and closes the sheet. */
export function ActionSheetItem({ icon, destructive, onSelect, className, children, ...props }: ActionSheetItemProps) {
  return (
    <DialogClose>
      <button
        type="button"
        {...props}
        onClick={(e) => {
          props.onClick?.(e)
          if (!e.defaultPrevented) onSelect?.()
        }}
        className={cn(
          "flex h-13 w-full cursor-pointer touch-manipulation items-center gap-3 px-5 text-left text-base outline-none transition-colors hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset active:bg-muted disabled:pointer-events-none disabled:opacity-40 [&>svg]:size-5 [&>svg]:shrink-0",
          destructive ? "font-medium text-destructive dark:text-[color-mix(in_oklab,var(--destructive)_55%,white)]" : "[&>svg]:text-muted-foreground",
          className
        )}
      >
        {icon}
        <span className="min-w-0 flex-1 truncate">{children}</span>
      </button>
    </DialogClose>
  )
}
