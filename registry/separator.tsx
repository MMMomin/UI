import * as React from "react"
import { cn } from "@/lib/utils"

export type SeparatorProps = React.ComponentProps<"div"> & {
  /** A vertical one takes the height of its row. */
  orientation?: "horizontal" | "vertical"
}

/** A thin line. Words inside it sit in the middle of the line. */
export function Separator({ orientation = "horizontal", className, children, ...props }: SeparatorProps) {
  if (orientation === "vertical")
    return <div {...props} role="separator" aria-orientation="vertical" className={cn("w-px shrink-0 self-stretch bg-border", className)} />
  if (children === undefined) return <div {...props} role="separator" className={cn("h-px w-full shrink-0 bg-border", className)} />
  // Separators hide what is inside them from screen readers, so this one is plain text between two lines.
  return (
    <div {...props} className={cn("flex w-full items-center gap-3 text-xs text-muted-foreground before:h-px before:flex-1 before:bg-border after:h-px after:flex-1 after:bg-border", className)}>
      {children}
    </div>
  )
}
