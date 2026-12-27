export type ToastType = "default" | "success" | "error" | "warning" | "info" | "loading"

export type ToastOptions = {
  type?: ToastType
  description?: string
  /** One button, for example Undo. Pressing it also closes the notification. */
  action?: { label: string; onClick: () => void }
  /** Milliseconds. Use Infinity to keep it until someone closes it. */
  duration?: number
}

export type ToastItem = Required<Pick<ToastOptions, "type" | "duration">> &
  Omit<ToastOptions, "type" | "duration"> & {
    id: number
    message: string
    /** 0 while showing, then the side it leaves by: -1 left, 1 right */
    leaving: -1 | 0 | 1
  }

const LIMIT = 3
let items: ToastItem[] = []
let nextId = 1
const listeners = new Set<() => void>()

function commit(next: ToastItem[]) {
  items = next
  listeners.forEach((listener) => listener())
}

const lasting = (type: ToastType) => (type === "loading" ? Infinity : type === "error" ? 8000 : 5000)

function show(message: string, options: ToastOptions = {}) {
  const id = nextId++
  const type = options.type ?? "default"
  commit([...items, { ...options, id, message, type, duration: options.duration ?? lasting(type), leaving: 0 }])
  const showing = items.filter((item) => !item.leaving)
  if (showing.length > LIMIT) dismissToast(showing[0].id)
  return id
}

/** Turn a notification that is already showing into another one, in place. */
function update(id: number, message: string, options: ToastOptions = {}) {
  if (!items.some((item) => item.id === id && !item.leaving)) return show(message, options)
  const type = options.type ?? "default"
  commit(
    items.map((item) =>
      item.id === id ? { ...options, id, message, type, duration: options.duration ?? lasting(type), leaving: 0 } : item
    )
  )
  return id
}

type Text<T> = string | ((value: T) => string)
const read = <T,>(text: Text<T>, value: T) => (typeof text === "string" ? text : text(value))

const typed = (type: ToastType) => (message: string, options?: Omit<ToastOptions, "type">) =>
  show(message, { ...options, type })

/** Show a notification from anywhere. Needs one <Toaster /> on the page. */
export const toast = Object.assign(show, {
  success: typed("success"),
  error: typed("error"),
  warning: typed("warning"),
  info: typed("info"),
  loading: typed("loading"),
  update,
  /** Follows a promise: loading first, then success or error in the same notification. */
  promise<T>(work: Promise<T>, text: { loading: string; success: Text<T>; error: Text<unknown> }) {
    const id = show(text.loading, { type: "loading" })
    work.then(
      (value) => update(id, read(text.success, value), { type: "success" }),
      (reason: unknown) => update(id, read(text.error, reason), { type: "error" })
    )
    return work
  },
  dismiss: (id: number) => dismissToast(id),
})

export function dismissToast(id: number, side: -1 | 1 = 1) {
  commit(items.map((item) => (item.id === id && !item.leaving ? { ...item, leaving: side } : item)))
}

export const removeToast = (id: number) => commit(items.filter((item) => item.id !== id))
export const getToasts = () => items
export function subscribeToToasts(listener: () => void) {
  listeners.add(listener)
  return () => void listeners.delete(listener)
}
