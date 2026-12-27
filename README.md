# MMMomin UI

React components that move like something you could squeeze. Pick a feel once and every component follows it.

## Install

You need a React project set up with [shadcn/ui](https://ui.shadcn.com/docs/installation) and Tailwind CSS v4. Then add what you want:

```bash
npx shadcn add MMMomin/ui/button
npx shadcn add MMMomin/ui/input
npx shadcn add MMMomin/ui/checkbox
npx shadcn add MMMomin/ui/switch
npx shadcn add MMMomin/ui/slider
npx shadcn add MMMomin/ui/date-picker
npx shadcn add MMMomin/ui/tabs
npx shadcn add MMMomin/ui/accordion
npx shadcn add MMMomin/ui/dropdown-menu
npx shadcn add MMMomin/ui/dialog
npx shadcn add MMMomin/ui/tooltip
npx shadcn add MMMomin/ui/toast
```

The code lands in your project, uses your theme colors, and is yours to edit. If you already have a shadcn component with the same name, the CLI asks before replacing it.

## Pick a feel

Components are bouncy by default. To change all of them, wrap your app once:

```tsx
import { FeelProvider } from "@/components/ui/feel-provider"

<FeelProvider feel="soft">
  <App />
</FeelProvider>
```

| Feel | How it moves |
| --- | --- |
| `bouncy` | Squashes, stretches and overshoots a little. The default. |
| `soft` | Slow to settle, with no bounce. |
| `crisp` | Fast and flat, for tools people use all day. |

The same provider sets the corners of every component:

```tsx
<FeelProvider feel="bouncy" shape="full">
```

`shape` is `sharp`, `rounded` (the default, which follows your theme's radius) or `full`. Most components also take their own `shape`.

You can also pass your own numbers for the feel:

```tsx
<FeelProvider feel={{ response: 0.38, bounce: 0.45, squash: 0.7 }}>
```

## Use

```tsx
import { Button } from "@/components/ui/button"
import {
  Dialog, DialogClose, DialogContent, DialogDescription, DialogFooter, DialogTitle, DialogTrigger,
} from "@/components/ui/dialog"
import { Toaster } from "@/components/ui/toaster"
import { toast } from "@/lib/toast"

export function Example() {
  return (
    <>
      <Dialog>
        <DialogTrigger><Button variant="outline">Delete project</Button></DialogTrigger>
        <DialogContent>
          <DialogTitle>Delete this project?</DialogTitle>
          <DialogDescription>It will be gone for good.</DialogDescription>
          <DialogFooter>
            <DialogClose><Button variant="outline">Keep it</Button></DialogClose>
            <DialogClose>
              <Button variant="destructive" onClick={() => toast("Project deleted")}>Delete</Button>
            </DialogClose>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      <Toaster />
    </>
  )
}
```

Put one `<Toaster />` on the page, then call `toast()` from anywhere.

## Options

| Component | What you can set |
| --- | --- |
| Button | `variant`: primary, secondary, outline, ghost, link, destructive. `size`: sm, md, lg, icon, icon-sm. `status`: idle, loading, success, error. `disabled`. |
| Switch | `size`: sm, md. `loading`, `aria-invalid`, `disabled`. Add a `name` to send it with a form. |
| TabsList | `variant`: pill, underline. `size`: sm, md. `orientation`: horizontal, vertical. Single tabs can be `disabled`. |
| DialogContent | `placement`: center, bottom, left, right. `size`: sm, md, lg. `showClose`. `dismissible={false}` while work is under way. |
| Toaster | `position`: bottom-right, bottom-center, top-right, top-center. |
| Input, Textarea | `size`: sm, md, lg. `status`: idle, loading, success. `start` and `end` content. Wrap in `Field` for a label, hint and error. |
| Checkbox | `indeterminate`, `aria-invalid`, `disabled`. `size`: sm, md. |
| Slider | One or two values. `marks`, `formatValue`, `disabled`. `size`: sm, md. |
| DatePicker, DateRangePicker | `min`, `max`, `isDisabled`, `locale`, `weekStartsOn`. `size`: sm, md, lg. |
| Accordion | `variant`: lines, cards. `multiple`, `keepOne`. Single items can be `disabled`. |
| DropdownMenu | Plain, checkbox and radio items, groups, shortcuts, `destructive`, `keepOpen`. |
| Tooltip | `side`, `align`, `delay`. |

```tsx
<Button status={saving ? "loading" : "idle"}>Save</Button>

toast.success("Invite sent")
toast("Project archived", { action: { label: "Undo", onClick: restore } })
toast.promise(exportRows(), {
  loading: "Exporting",
  success: "Export ready",
  error: "Export failed",
})
```

Notification types: `success`, `error`, `warning`, `info` and `loading`.

## Good to know

- Motion can be interrupted. Change your mind halfway and it turns around without a jump.
- People who ask their system for reduced motion get none.
- No animation library is installed.

## License

MIT
