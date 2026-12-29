import * as React from "react"
import { cn } from "@/lib/utils"

/** Joins buttons into one. Triggers of menus and popovers can sit in it too. */
export function ButtonGroup({
  orientation = "horizontal",
  className,
  ...props
}: React.ComponentProps<"div"> & { orientation?: "horizontal" | "vertical" }) {
  return (
    <div
      {...props}
      role="group"
      className={cn(
        "inline-flex w-fit [&>button]:relative [&>button:focus-visible]:z-20 [&>button:hover]:z-10",
        // Outlined buttons share one line. Filled ones get a thin gap.
        orientation === "horizontal"
          ? "[&>button:has(~button)>span]:rounded-r-none [&>button~button>span]:ml-px [&>button~button>span]:rounded-l-none [&>button~button>span.border]:-ml-px"
          : "flex-col [&>button:has(~button)>span]:rounded-b-none [&>button~button>span]:mt-px [&>button~button>span]:rounded-t-none [&>button~button>span.border]:-mt-px",
        className
      )}
    />
  )
}
