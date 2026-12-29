"use client"

import {
  Dialog,
  DialogBody,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogTitle,
  DialogTrigger,
  type DialogContentProps,
} from "@/components/ui/dialog"

/** A sheet from the bottom of the screen that can be dragged away. */
export function DrawerContent({ size = "md", ...props }: Omit<DialogContentProps, "placement" | "draggable">) {
  return <DialogContent size={size} placement="bottom" draggable {...props} />
}

// The rest is Dialog under names that match.
export {
  Dialog as Drawer,
  DialogBody as DrawerBody,
  DialogClose as DrawerClose,
  DialogDescription as DrawerDescription,
  DialogFooter as DrawerFooter,
  DialogTitle as DrawerTitle,
  DialogTrigger as DrawerTrigger,
}
