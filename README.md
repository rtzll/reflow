# Reflow

Reflow is a native Remix 3 UI library. It brings spring motion, shared hover highlights, and keyboard-friendly controls to Remix’s component model. The showcase includes interactive examples, playgrounds, and copyable usage code. [Inspired by Fluid Functionalism](https://github.com/mickadesign/fluid-functionalism)

Reflow is in early development and tracks unstable Remix APIs. [npm package](https://www.npmjs.com/package/@rtzll/reflow) · [GitHub releases](https://github.com/rtzll/reflow/releases)

## Install

```sh
pnpm add --save-exact @rtzll/reflow@0.26.0 remix@3.5.0
```

Reflow includes `@remix-run/ui@0.16.0`. See the [integration guide](docs/integration.md) for compatibility, styles, and browser setup.

## Try it

Use Node 26 LTS (26.15.1 or later) and pnpm 12.31.0. Run these commands from this checkout.

```sh
pnpm install --frozen-lockfile
pnpm dev
```

Open the address printed in the terminal. The gallery is at `/`, component docs at `/docs`, and example apps at `/apps`. Each docs page has a **View as Markdown** link. Start at `/llms.txt` for the index, or append `.md` to a docs URL, such as `/docs/drawer.md`.

Use the **Sound effects** switch or the speaker button to mute the showcase. Your choice carries across the gallery, docs, and example apps.

To test the production website locally on Cloudflare's runtime, run `pnpm preview:web` and open the address printed in the terminal. [Website build and deployment](docs/deployment.md)

## Start a fresh app

Choose **Appearance → Use this design** in the [showcase](https://reflow.christianrotzoll.com/) to copy a command with your theme, export HTML and CSS, or get an agent prompt. For example, `pnpm create @rtzll/reflow my-app --template auth --accent violet --shape pill --density compact` starts a sign-up demo. [Templates and appearance flags](packages/create-reflow/README.md)

For the default settings workspace:

```sh
pnpm create @rtzll/reflow my-app
cd my-app
pnpm dev
```

Open the address printed by `pnpm dev`. The app is a settings page with a sidebar, appearance controls, a notification form, and a dialog. It needs Node 26.15.1 or later in the 26.x line and pnpm 12. To try local changes to Reflow in the same app, see the [clean install guide](docs/development.md#try-a-clean-install).

### Start from an application

```sh
pnpm create @rtzll/reflow my-chat --template chat
cd my-chat
pnpm dev
```

Paste a passage or attach a text file. The server counts words and streams a reading-time estimate. Stop, retry or queue a message. Replace `reply()` in `app/actions/reply.ts` to connect a provider. The demo needs no API key.

You can also start from the [issue tracker, admin console or code review workspace](docs/example-apps.md#standalone-templates). Choose **Create an app** on the [Apps page](https://reflow.christianrotzoll.com/apps) to copy a command.

## Use a component

```tsx
import { Dialog } from '@rtzll/reflow'
import { clientEntry } from 'remix/component'

export const Example = clientEntry(import.meta.url, function Example() {
  return () => (
    <Dialog title="Welcome" trigger="Open dialog">
      <p>Your first Reflow component.</p>
    </Dialog>
  )
})
```

Load `@rtzll/reflow/styles.css` in the page and enable Remix’s browser runtime. The starter includes both; for an existing app, follow the [integration guide](docs/integration.md).

Theme, density, accent, shape, typography, and hover behavior are configurable through attributes and CSS variables. [Customization](docs/customization.md)

## Components

- **Forms** · `Button`, `Checkbox`, `CheckboxGroup`, `Combobox`, `EstimatePill`, `Field`, `FileInput`, `FilterBar`, `InlineEdit`, `InlinePropertyPicker`, `Input`, `InputCopy`, `InputGroup`, `KeyValueEditor`, `LabelChip`, `LabelPicker`, `NumberField`, `OtpInput`, `PasswordInput`, `QuickCreateBar`, `RadioGroup`, `SegmentedControl`, `Select`, `Slider`, `SplitButton`, `Switch`, `TagInput`, `Textarea`
- **Date and color** · `Calendar`, `ColorPicker`, `DatePicker`, `RelativeTime`, `RoadmapTimeline`, `TimeField`, `TimeGrid`
- **Navigation and disclosure** · `Accordion`, `Breadcrumb`, `Carousel`, `CarouselDots`, `DiffMinimap`, `FileTree`, `Pagination`, `Resizable`, `ResizableGroup`, `SavedViewTabs`, `Sidebar`, `Stepper`, `Tabs`, `Toolbar`, `TopNav`, `Tree`, `VirtualList`
- **Menus and overlays** · `AlertDialog`, `CommandMenu`, `ContextMenu`, `Dialog`, `Drawer`, `Dropdown`, `FloatingActionBar`, `HoverCard`, `Lightbox`, `Popover`, `ShortcutSheet`, `Tooltip`, `ViewOptionsPopover`
- **Display and feedback** · `ActivityHeatmap`, `Avatar`, `AvatarGroup`, `Badge`, `Banner`, `BarChart`, `Card`, `CodeBlock`, `CodeBrowser`, `CopyChip`, `CycleOverview`, `DataTable`, `Diagram`, `DiffStat`, `DonutChart`, `RoutedDataTable`, `EmptyState`, `GroupedList`, `KanbanBoard`, `Kbd`, `LineChart`, `LogViewer`, `Markdown`, `MatrixGrid`, `MergeQueue`, `MergeReadiness`, `MetadataList`, `MetricCard`, `NotificationCenter`, `ObjectInspector`, `PipelineGraph`, `PriorityIndicator`, `Progress`, `ProgressRing`, `ProportionBar`, `RelationList`, `SizeDelta`, `Skeleton`, `Sparkline`, `Spinner`, `StackGraph`, `StatusIcon`, `StatusStrip`, `SubIssueList`, `Table`, `Terminal`, `TestReport`, `Timeline`, `Toaster`, `TriageQueue`, `Waterfall`
- **Conversation** · `AskUserQuestions`, `ChatLayout`, `ChatMessage`, `ChatOutline`, `Citation`, `CommentThread`, `Confirmation`, `DiffView`, `FileChanges`, `FileThumbnail`, `InputMessage`, `MarkdownEditor`, `QueuedStack`, `ReactionBar`, `TaskList`, `ThinkingIndicator`, `ThinkingSteps`, `ToolCalls`, `TriggerMenu`

Browse the [component catalog and roadmap](docs/components.md) and [usage examples](apps/web/app/public/examples.tsx) directly in the repository, or run the showcase and visit `/docs` for props, examples, and playgrounds.

Keyboard navigation, focus management, form behavior, reduced motion, server rendering, and hydration are part of the implementation and regression checks. See [verification](docs/development.md#verification) and the [known gap and deliberate differences](docs/scope.md#relationship-to-fluid-functionalism).

## Use and change Reflow

- Use the installed types and component docs for props and examples. For integrating Reflow into an app, see the [Reflow skill](skills/reflow/SKILL.md) and the [starter settings page](examples/starter/app/public/settings.tsx).
- Run `pnpm check` and `pnpm test` for library changes. [Development guide](docs/development.md) · [Scope](docs/scope.md) · [Components](docs/components.md)

[MIT license](LICENSE) · [Third-party notices](packages/reflow/NOTICE)
