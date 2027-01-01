# Example apps

The Apps section demonstrates a complete task with seeded data. Each workspace has a URL under `/apps`, uses the rounded radius preset, and provides a link back to the app directory. Other appearance settings follow the visitor's showcase preferences.

| Workspace | First workflow |
| --- | --- |
| `/apps/issues` | Filter cycle issues by status or assignee, switch between board and list, and move a selection together. |
| `/apps/chat` | Start a conversation, choose a slash skill, stop a simulated reply, and return to the draft using Back or a saved conversation URL. Attach files or a voice note, pin or delete conversations from the sidebar, jump between questions with the outline, and copy or retry a reply. |
| `/apps/calendar` | Create a timed event in a week, move it to another day, and change its duration using pointer or keyboard. Show overlapping events in one timezone. |
| `/apps/analytics` | Follow the busiest day to its chart, open the events behind the spike, inspect a payload, and reopen the filtered log from its URL. |
| `/apps/review` | Inspect zero-flash SSR multi-file diffs and `@pierre/trees` `FileTree`, render Pele Mermaid architecture diagrams in PR descriptions and review threads, filter files, mark files viewed, reply to and resolve inline review threads with code suggestions, inspect ANSI CI logs in a drawer, and submit a review. |
| `/apps/ci` | Inspect a failing CI run across a Blacksmith-style job DAG (`PipelineGraph`), runner CPU/memory/cache `MetricCard` + `Sparkline` telemetry, Datadog-style grouped ANSI logs (`LogViewer`) with severity histogram and structured fields, critical-path `Waterfall`, build artifact `FileTree` previews (`DiffView` / `CodeBlock`), `StatusStrip` run history, and one-click failed-job re-runs. |
| `/apps/admin` | Reveal, copy, create, rotate, and revoke scoped API keys, update workspace security settings, manage team RBAC roles, and inspect live-recorded JSON payloads in the audit log (`ObjectInspector` + `Timeline`). |
| `/apps/repo` | Browse repository files in a 3-pane `ResizableGroup` with `CodeBrowser` line anchors and git-blame heat, advance or dequeue PRs in `MergeQueue`, react to release notes with `ReactionBar`, filter 120 virtualized commits (`VirtualList`) from `ActivityHeatmap`, and bulk cherry-pick via `FloatingActionBar` and `ShortcutSheet`. |

Each app owns its entry, fixtures and stylesheet in `apps/web/app/public/apps/<slug>/`. Register the app in the directory with its name, description and workspace renderer. The server passes the request query string to `render(search)`. Use a Remix client entry for interactive content and pass serializable props across that boundary.

Cover each workflow in `apps/web/test/app-<slug>.test.e2e.ts`. Put app-specific controls beside their first use. Coordinate public Reflow API changes with the other apps and give each shared change one owner, a design note, and focused tests.

In Chat, a new message anchors near the top of the transcript as its reply streams. The `/proof` skill offers to append its completed checklist to the current draft. Approving preserves existing draft text. Skipping keeps the draft as written. Both answers are saved with the conversation.

Analytics shows daily activity as a stacked chart of studio edits and media imports. The event log keeps the Event column visible on narrow screens. Its request URL controls server filtering, sorting and pagination, with six records per page.

## Standalone templates

Choose **Create an app** on `/apps` or run `pnpm create @rtzll/reflow my-app --template chat`. Then `cd my-app` and run `pnpm dev`. Each project has its own README, source, styles and `pnpm check`. All support the [appearance options](../packages/create-reflow/README.md#start-with-your-design).

| Template | What you get | First edit |
| --- | --- | --- |
| `chat` | A small reading-time assistant using `ChatLayout`, `ChatMessage`, `ToolCalls` and `InputMessage`. It streams a real local calculation over `POST /reply`. The larger showcase includes additional conversations, skills and voice notes. | Replace the `reply()` async generator in `app/actions/reply.ts`. Keep credentials on the server, forward cancellation and yield `tool` and `text` events. |
| `issues` | The showcase board and list with multi-selection, drag and drop and undo. | Edit `app/public/issue-tracker.tsx` and replace the sample issues. |
| `admin` | The showcase console with simulated keys, settings, roles and audit events. | Edit `app/public/workspace.tsx`. Use only fictitious data in the fixtures. |
| `review` | The showcase diff viewer, tree, comments and checks with pre-rendered sample changes. | Replace sample inputs in `app/actions/workspace.tsx` and scope drafts to each revision. |

Chat sends the current message and up to three text or Markdown files to the app server. Each file is limited to 64 KiB. Conversation history stays in memory. The other templates use sample data and local interactions. Production authentication, authorization, provider billing and persistent storage are up to your app.

## Moving issues between statuses

In Board or List, drag a ticket between two others to open a gap. Drop there to reorder within a status or move to another group. Both layouts share the same issue order, including after a move into an empty group. Releasing outside a valid target cancels the move.

Click or tap a ticket to open it. Use its checkbox or Command/Ctrl-click to toggle individual tickets. Select the first ticket, then Shift-click the last ticket to select the range. Shift-click a closer ticket to shorten the range. With a row focused, X or Space toggles it and Ctrl+A (⌘A on Mac) selects all visible issues. Drag any selected issue to move the set together in reading order. The grabbed ticket leads the drag preview. Up to two more selected titles peek out beneath it, and a badge gives the total. After a drop, the tickets stay selected and focus follows the grabbed ticket. Drag any of them again or use **Move to** to change their status together. Dragging an unselected issue moves that issue alone and preserves the selection.

The **Move to** menu uses the same operation. Tap ticket checkboxes to select a group and open the menu, or press Space to select, Tab to reach the actions, and Enter to open the menu. Menu moves continue keyboard navigation at the next stationary ticket. Each move updates cycle progress and assignee workload and announces the destination.

Use **Undo** after a move to restore each affected ticket’s previous status and position. This works for a selection spanning several groups and for moves made from the context menu. On narrow screens, **Cycle overview** opens the progress and workload filters above the tickets.

The Issue tracker registers Atlassian’s element adapter when its rows and groups mount and releases each registration on unmount. The adapter loads with the Issue tracker. Its production chunk measured 26.5 kB minified or 8.4 kB gzipped. The source-mode asset server bundles the same adapter into an ES module for the browser. [Pragmatic drag and drop](https://atlassian.design/components/pragmatic-drag-and-drop/core-package) · [Atlassian accessibility guidance](https://atlassian.design/components/pragmatic-drag-and-drop/accessibility-guidelines)

Calendar uses TimeGrid with fifteen-minute increments. The app supplies the week, event data and editor. The grid handles overlap, pointer previews and keyboard changes. The editor's **All day** option replaces the times with a number of days, and a timed event may run up to 24 hours, continuing past midnight into the next day. [TimeGrid design note](time-grid.md)

## App polish and acceptance checks

| App | Change | How to judge it |
| --- | --- | --- |
| Chat | Each conversation has a `?thread=` URL. Drafts and local transcripts live in the browser profile where they were written. | Type in one conversation, open another, press Back, then refresh. The original conversation opens with the draft intact and the caret ready to type. |
| Issues | The cycle summary starts collapsed on phones. Undo reverses the latest move in board or list view. | Open the board on a phone and find a ticket without scrolling. Move two tickets from different statuses together. Undo restores each to its own status. |
| Calendar | Moving or resizing an event shows its proposed day and time range beside the pointer. Accepted changes are saved in this browser. Undo restores the previous slot. | Drag across a day boundary and read the destination time before releasing. Escape leaves the original event in place. Undo reverses a drop, and refreshing preserves an accepted edit. |
| Analytics | The chart counts events by source for the selected dates. Each leading source links to its rows, keeping the date range and sort in the URL. | Select October 14 and follow **media imports** in the chart’s explanation. The log contains 19 of the day’s 24 events. Inspect a payload and close it with focus back on the same row. |
| Code review | Diffs, `@pierre/trees` `FileTree`, and Pele Mermaid `Diagram`s arrive pre-rendered with zero fallback flash; inline `CommentThread`s slot directly into diff lines and CI checks open searchable ANSI `Terminal` logs in a `Drawer`. | Open `/apps/review`, filter to zero matches and clear from `EmptyState`, mark a file viewed, apply a suggestion and reply inline, open a CI check log, and submit an approval to see `Timeline` update. |
| CI pipelines | `PipelineGraph` DAG, runner telemetry strip, failure callout, Datadog-style `LogViewer` (histogram, regex/facet chips, structured field drawers), `Waterfall`, and per-artifact `FileTree` previews stay synced across tabs and run switches. | Open `/apps/ci`, inspect structured fields on the failing line, click **Filter errors**, switch jobs via the DAG, jump to a span in **Waterfall**, preview a `.css` artifact in **Suites & artifacts**, switch runs in `StatusStrip`, and click **Re-run failed jobs**. |
| Admin console | API secrets stay masked until explicitly revealed (`aria-pressed`), creating/rotating/revoking keys, changing RBAC roles, and saving workspace settings all append real events into the live Audit Log (`ObjectInspector` + `Timeline`). | Open `/apps/admin`, reveal and hide a key secret, create a scoped key via the dialog, rotate and revoke a key through `AlertDialog`, switch to **Team & access** to update a member's role, then open **Audit log** and inspect the recorded JSON payload. |
| Repository hub | 3-pane `ResizableGroup` switches files into `CodeBrowser`, `MergeQueue` advances or dequeues PRs with toast confirmation, `ActivityHeatmap` filters the `VirtualList` commit log, and `FloatingActionBar` handles batch cherry-pick. | Open `/apps/repo`, switch files in the tree, open **Merge queue** to advance the train and toggle a release reaction, open **Commits** to filter and select commits for cherry-pick, and press `?` to open `ShortcutSheet`. |

Run each workflow with a keyboard and on a physical phone. Repeat with reduced motion enabled, and try Back, refresh, and cancellation halfway through the task.
