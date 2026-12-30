"use client"

import * as React from "react"
import { cn } from "@/lib/utils"
import { useShape, type ShapeName } from "@/lib/feel"
import { CopyButton } from "@/components/ui/copy-button"
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs"

const colors = {
  comment: "text-muted-foreground italic",
  string: "text-emerald-700 dark:text-emerald-300",
  keyword: "text-violet-700 dark:text-violet-300",
  number: "text-orange-700 dark:text-orange-300",
  tag: "text-blue-700 dark:text-blue-300",
}
const keywords = "as async await break case catch class const continue def default delete do else elif enum export extends false finally fn for from function if implements import in instanceof interface let lambda new null None not or and of package pass private public raise return self static struct super switch this throw true True False try type typeof undefined use var void while with yield"
const found = new RegExp(
  [
    String.raw`(?<comment>\/\*[\s\S]*?\*\/|(?<![:\w])\/\/[^\n]*|(?<=^|\n|\s)#(?![\da-fA-F]{3,8}\b)[^\n]*|<!--[\s\S]*?-->)`,
    String.raw`(?<string>"(?:\\.|[^"\\\n])*"|'(?:\\.|[^'\\\n])*'|\x60(?:\\.|[^\x60\\])*\x60)`,
    String.raw`(?<tag><\/?[A-Za-z][\w.-]*|(?<![=\-\s])\/?>|(?<=\s)\/>)`,
    String.raw`(?<keyword>\b(?:${keywords.replaceAll(" ", "|")})\b)`,
    String.raw`(?<number>\b\d[\d_.]*\b)`,
  ].join("|"),
  "g"
)

/** A light touch of color for most languages. For exact highlighting, pass your own nodes as children. */
function paint(code: string) {
  const out: React.ReactNode[] = []
  let at = 0
  for (const match of code.matchAll(found)) {
    const [name, text] = Object.entries(match.groups ?? {}).find(([, value]) => value !== undefined) ?? []
    if (!name || text === undefined) continue
    out.push(code.slice(at, match.index), <span key={match.index} className={colors[name as keyof typeof colors]}>{text}</span>)
    at = match.index + text.length
  }
  out.push(code.slice(at))
  return out
}

export type CodeFile = { name: string; code: string }

export type CodeBlockProps = Omit<React.ComponentProps<"figure">, "title"> & {
  /** The code, or several files that become tabs. */
  code: string | CodeFile[]
  /** A file name, for a single piece of code. */
  title?: string
  lineNumbers?: boolean
  /** Lines to point at, counted from 1. */
  highlight?: number[]
  /** Scrolls when it is taller than this many pixels. */
  maxHeight?: number
  copyLabels?: React.ComponentProps<typeof CopyButton>["labels"]
  /** Your own highlighted nodes, in place of the simple colors. */
  children?: React.ReactNode
  shape?: ShapeName
}

export function CodeBlock({ code, title, lineNumbers = false, highlight = [], maxHeight, copyLabels, shape, className, children, ...props }: CodeBlockProps) {
  const round = useShape(shape)
  const files = typeof code === "string" ? [{ name: title ?? "", code }] : code
  const [name, setName] = React.useState(files[0]?.name)
  const file = files.find((one) => one.name === name) ?? files[0]
  const text = file.code.replace(/^\n+|\s+$/g, "")
  const lines = text.split("\n").length
  const bare = files.length < 2 && !title
  const copy = <CopyButton size="icon-sm" variant="ghost" value={text} labels={copyLabels} />
  return (
    <figure {...props} className={cn("relative w-full min-w-0 overflow-hidden border border-border bg-background text-sm", round.card, className)}>
      {!bare && (
        <figcaption className="flex min-h-11 items-center justify-between gap-3 border-b border-border py-1 pr-1.5 pl-3.5 has-[[role=tablist]]:pl-1.5">
          {files.length > 1 ? (
            <Tabs value={file.name} onValueChange={setName} className="min-w-0">
              <TabsList size="sm">{files.map((one) => <TabsTrigger key={one.name} value={one.name}>{one.name}</TabsTrigger>)}</TabsList>
            </Tabs>
          ) : <span className="truncate font-mono text-xs">{title}</span>}
          {copy}
        </figcaption>
      )}
      {bare && <div className="absolute top-1.5 right-1.5 z-10 rounded-md bg-background">{copy}</div>}
      <div tabIndex={0} role="region" aria-label={file.name || "Code"} style={{ maxHeight }} className="overflow-auto outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset">
        <div className="relative w-max min-w-full py-3.5 font-mono text-[13px] leading-6">
          {highlight.map((line) => <span key={line} aria-hidden="true" style={{ top: 14 + (line - 1) * 24 }} className="absolute inset-x-0 h-6 border-l-2 border-primary bg-primary/10" />)}
          <div className="relative flex">
            {lineNumbers && <span aria-hidden="true" className="shrink-0 pl-4 text-right text-muted-foreground select-none whitespace-pre">{Array.from({ length: lines }, (_, i) => i + 1).join("\n")}</span>}
            <pre className={cn("px-4", bare && "pr-14")}><code>{children ?? paint(text)}</code></pre>
          </div>
        </div>
      </div>
    </figure>
  )
}
