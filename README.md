# MMMomin UI

66 free React components with natural spring motion, for shadcn/ui projects. Every state is finished, and one command adds the code to your project.

**[See every component, with docs and code](https://mmmomin.github.io/UI/)**

## Install

You need a React project set up with [shadcn/ui](https://ui.shadcn.com/docs/installation) and Tailwind CSS v4. Then add what you want by name:

```bash
npx shadcn@latest add MMMomin/ui/button
```

Several at once work too:

```bash
npx shadcn@latest add MMMomin/ui/dialog MMMomin/ui/table MMMomin/ui/toast
```

There are 66 components:

| Group | Names |
| --- | --- |
| Buttons | `button`, `button-group`, `copy-button`, `hold-button`, `toggle-group`, `theme-switcher` |
| Forms | `input`, `number-input`, `input-otp`, `tag-input`, `inline-edit`, `select`, `combobox`, `checkbox`, `radio-group`, `switch`, `slider`, `rating`, `date-picker`, `time-picker`, `color-picker`, `file-upload`, `signature-pad` |
| Content | `table`, `card`, `carousel`, `avatar`, `badge`, `accordion`, `collapsible`, `timeline`, `code-block`, `kbd`, `separator` |
| Text and numbers | `animated-number`, `text-effect`, `expandable-text` |
| Gestures | `sortable-list`, `swipe-actions`, `pull-to-refresh`, `image-compare`, `resizable` |
| Navigation | `navbar`, `sidebar`, `bottom-nav`, `command`, `tabs`, `breadcrumb`, `pagination`, `stepper`, `tree-view` |
| Feedback | `alert`, `toast`, `progress`, `spinner`, `skeleton`, `empty`, `reactions` |
| Popups | `dropdown-menu`, `context-menu`, `popover`, `hover-card`, `dialog`, `drawer`, `action-sheet`, `tooltip` |

The code lands in your project, uses your theme colors, and is yours to edit. If you already have a shadcn component with the same name, the CLI asks before replacing it.

## Pick a color

One command changes every color in your `globals.css`, for light and dark:

```bash
npx shadcn@latest add MMMomin/ui/theme-violet
```

There is one for each kind of product: `theme-blue` (tech), `theme-navy` (finance), `theme-violet` (AI), `theme-teal` (health), `theme-green` (nature), `theme-orange` (food), `theme-red` (shops), `theme-pink` (beauty) and `theme-black` (fashion). For your own brand color, use the [Color themes page](https://mmmomin.github.io/UI/#theme) and copy the result.

## Pick a feel

Components are bouncy by default. To change all of them, wrap your app once:

```tsx
import { FeelProvider } from "@/components/ui/feel-provider"

<FeelProvider feel="crisp">
  <App />
</FeelProvider>
```

| Feel | How it moves |
| --- | --- |
| `bouncy` | Squashes, stretches and overshoots a little. The default. |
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

Every component has a page on [the site](https://mmmomin.github.io/UI/) with its options, states, keyboard keys and notes on when to use it. The same pages are in [`docs`](docs) as plain text, which is handy for AI tools.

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
- Triggers nest. Wrap a `DropdownMenuTrigger` or `DialogTrigger` in a `Tooltip` to add a hint.
- For demos, `setSpringPace(0.25)` from `@/lib/feel` slows every spring down.

## License

MIT
