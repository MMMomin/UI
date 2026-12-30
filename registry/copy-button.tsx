"use client"

import { Button, type ButtonProps } from "@/components/ui/button"
import { useCopy } from "@/lib/copy"

export type CopyButtonProps = Omit<ButtonProps, "status" | "children" | "value"> & {
  /** The text to copy, or a function that returns it when pressed. */
  value: string | (() => string)
  labels?: { copy: string; copied: string; failed: string }
  onCopied?: () => void
}

/** Use size="icon" or "icon-sm" for the picture alone. */
export function CopyButton({
  value,
  labels = { copy: "Copy", copied: "Copied", failed: "Couldn't copy" },
  onCopied,
  variant = "outline",
  size = "md",
  onClick,
  ...props
}: CopyButtonProps) {
  const { state, copy } = useCopy()
  const iconOnly = size === "icon" || size === "icon-sm"
  const word = { idle: labels.copy, copied: labels.copied, failed: labels.failed }[state]
  const picture = (
    <svg viewBox="0 0 16 16" className="size-4" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <rect x="5.5" y="5.5" width="8" height="8" rx="1.75" />
      <path d="M10.5 3.25A1.25 1.25 0 0 0 9.25 2.5h-5A1.75 1.75 0 0 0 2.5 4.25v5a1.25 1.25 0 0 0 .75 1.25" />
    </svg>
  )
  return (
    <Button
      aria-label={iconOnly ? word : undefined}
      {...props}
      variant={variant}
      size={size}
      status={{ idle: "idle", copied: "success", failed: "error" }[state] as ButtonProps["status"]}
      onClick={async (e) => {
        onClick?.(e)
        if (e.defaultPrevented) return
        if (await copy(typeof value === "function" ? value() : value)) onCopied?.()
      }}
    >
      {iconOnly ? picture : (
        <>
          {state === "idle" && picture}
          {word}
        </>
      )}
    </Button>
  )
}
