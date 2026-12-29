"use client"

import * as React from "react"
import { FeelContext, feels, safeFeel, ShapeContext, type Feel, type FeelName, type ShapeName } from "@/lib/feel"

/** Wrap your app once. Every component inside shares the same feel and corners. */
export function FeelProvider({
  feel = "bouncy",
  shape = "rounded",
  children,
}: {
  feel?: FeelName | Feel
  shape?: ShapeName
  children: React.ReactNode
}) {
  const { response, bounce, squash } = (typeof feel === "string" ? feels[feel] : feel) ?? feels.bouncy
  const value = React.useMemo(() => safeFeel({ response, bounce, squash }), [response, bounce, squash])
  return (
    <FeelContext.Provider value={value}>
      <ShapeContext.Provider value={shape}>{children}</ShapeContext.Provider>
    </FeelContext.Provider>
  )
}
