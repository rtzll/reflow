# Testing

Tests say what a component does in terms a user would notice: its roles, states, focus and values, and its layout and motion where those are the point. They run the same way on a fast laptop and on a busy CI runner. A test that only passes when the machine is quick is a broken test.

## Layers

- **Server tests** (`*.test.ts`) run in Node: the catalog's HTTP rendering, API prop-table alignment, stylesheet layers, and data such as icon sets, motion tokens and highlighting.
- **Browser tests** (`*.test.browser.tsx`) mount a component in a real browser without the stylesheet. Behaviour goes here: keyboard and focus, form values and resets, state after an action.
- **End-to-end tests** (`apps/web/test/*.test.e2e.ts`) drive the showcase in Playwright. Use them only for what needs CSS and real input: layout, geometry, pointer and touch gestures, motion, and pages working together.

Each test checks one behaviour, with its own setup, and its name says which. Prefer state and roles over pixels. Where geometry is the point, compare with a tolerance of a pixel or two, not exact values.

## Opening pages

End-to-end tests open pages only through `open(page, url)` from `apps/web/test/showcase-router.ts`. It waits until the page has hydrated, so no test acts on markup before its scripts are wired. `tools/check-tests.test.ts` fails the run if a test calls `page.goto` directly.

`open()` emulates reduced motion, so a test of behaviour is not timed against animations. A test of the motion itself passes `{ motion: true }`. Pass `{ hydrate: false }` only to check the server's HTML before scripts run.

## Motion

Never sample frames over real time: a busy machine skips frames, so a sample taken "at 120ms" can land anywhere. Freeze the motion and seek it instead, with `apps/web/test/motion.ts`:

```ts
await open(page, '/docs/drawer', { motion: true })
await holdMotion(page) // pause each animation that starts from now on
await trigger.click()
await seekMotion(panel, 0.25) // the panel's animations, a quarter of the way through
// measure, seek again, measure…
await releaseMotion(page) // let them finish
```

`seekMotion` waits for the element's own animations, including those on its pseudo-elements, to start. Springs cover most of their distance early, so check a point such as 0.2 rather than the middle. Where motion drives behaviour, such as an autoplay fill that moves to the next slide when it ends, `finishMotion(element)` skips it to its end.

## Timers

For behaviour on a timer, such as streaming, resets and delays, install Playwright's fake clock before opening the page and move it on yourself:

```ts
await page.clock.install()
await open(page, '/docs/thinking-steps', { motion: true })
await pauseClock(page) // from apps/web/test/clock.ts: only runFor() moves time now
await page.clock.runFor(1500)
```

On a fake clock, exact times are fine: the ThinkingSteps test expects steps at exactly 400, 1800, 3200 and 4200ms. On the real clock, never assert milliseconds. Don't use `waitForTimeout` to wait for something to happen. A short one is acceptable only to give something the chance to happen wrongly, such as a menu that must stay open.

## Running tests

```sh
pnpm verify               # lint, format, types, pnpm test and the package check
pnpm test                 # build, then the unit, server, browser and end-to-end suites
pnpm test:unit            # tool and create-command tests; needs no build
pnpm test:browser         # server and browser tests, after pnpm build:web
pnpm test:e2e             # end-to-end tests on the built showcase, after pnpm build:web
./apps/web/node_modules/.bin/remix test --type e2e apps/web/test/drawer.test.e2e.ts
```

`pnpm test:run` runs those three suites without building. The final command runs one file against a development server.

Before pushing, run the suites your change touches. CI runs the required checks on Linux. End-to-end tests run three at a time without retries.

## Browser exploration

Use [Bombadil](https://antithesishq.github.io/bombadil/) to try different orders of interactions. This optional check runs separately from CI and `pnpm check:fast`. It needs Chrome or Chromium on Apple silicon macOS or Linux (x64 or arm64).

```sh
pnpm test:explore
pnpm test:explore --suite issues --mobile
pnpm test:explore --suite overlays --duration 2m --keep-trace
pnpm test:explore --suite review --duration 30s
pnpm test:explore --suite markdown-editor --mobile --duration 20s
```

Each run builds the showcase once and starts a local Worker. Each suite gets a fresh headless browser with showcase sound muted. The default run gives each suite six seconds so its five-second page load check can finish. Running one suite with `--suite` gives it a minute. `--duration` overrides the time per suite. `--mobile` starts the browser at 390 × 844.

### Apps and workflows

Use `--suite` with `issues`, `overlays`, `calendar`, `chat`, `data-table`, `admin`, `analytics`, `ci`, `repo` or `review`.

- [Issues](../apps/web/test/bombadil/issues.ts) mixes selection, filtering, moves, Undo, quick creation and triage. It checks for duplicate IDs, lost issues, mismatched counts and selections, and Escape handling in the detail dialog’s label menu.
- [Overlays](../apps/web/test/bombadil/overlays.ts) opens nested drawers, interrupts transitions and dismisses panels by keyboard or backdrop. It checks the backdrop stack, focus containment and focus return after Escape.
- [Calendar](../apps/web/test/bombadil/calendar.ts) creates and edits events, moves them with the keyboard and drags their resize handles. It checks the selected event against its details and verifies that appointments survive reloads, including those starting between time slots.
- [Chat](../apps/web/test/bombadil/chat.ts) switches conversations, types drafts, sends messages, stops replies and revisits threads through browser history. It checks the open conversation against its URL, sidebar entry and saved draft.
- [Data Table](../apps/web/test/bombadil/data-table.ts) filters and sorts the team directory, changes pages and page sizes, and selects rows by mouse and keyboard. It checks the result count, row order and which selections survive a view change.
- [Admin](../apps/web/test/bombadil/admin.ts) creates, hides and revokes demo keys, edits settings and member roles, and checks the key count, secret banner and audit history.
- [Analytics](../apps/web/test/bombadil/analytics.ts) changes date ranges and event filters, inspects events and navigates browser history. It checks totals against the chart and source breakdown, and event rows against the URL.
- [CI](../apps/web/test/bombadil/ci.ts) switches runs and jobs, filters logs, opens artifacts and reruns the failed build. It checks run history, job details, file previews and rerun completion.
- [Repository Hub](../apps/web/test/bombadil/repo.ts) browses files, removes and merges queue entries, filters commits by day and search text, and checks the active file, queue order and bulk selection.
- [Review](../apps/web/test/bombadil/review.ts) filters and navigates diffs, marks files viewed, edits threads and submits simulated reviews. It checks the minimap, progress, merge readiness and saved state after reloads.

### Component suites

Pass the linked name to `--suite`. Modified keyboard shortcuts dispatch a keydown event to the focused control. The other keys use Bombadil’s browser input.

- [`combobox`](../apps/web/test/bombadil/combobox.ts) creates options, removes chips and checks that Escape preserves the selection.
- [`kanban-board`](../apps/web/test/bombadil/kanban-board.ts) moves cards by drag and keyboard, collapses columns and checks card IDs and column totals.
- [`date-picker`](../apps/web/test/bombadil/date-picker.ts) checks booked days, range continuity, presets and keyboard focus.
- [`trigger-menu`](../apps/web/test/bombadil/trigger-menu.ts) tries mentions and slash commands in InputMessage. Enter should insert a suggestion before sending a message.
- [`time-grid`](../apps/web/test/bombadil/time-grid.ts) edits studio bookings and checks for overlaps, lost bookings after a rejection and incorrect time announcements.
- [`resizable-group`](../apps/web/test/bombadil/resizable-group.ts) resizes and collapses Repository Hub panes. It switches between desktop and mobile layouts during each run to check separator values and pane accessibility.
- [`color-picker`](../apps/web/test/bombadil/color-picker.ts) edits channels, changes formats and cancels edits while checking the color and opacity.
- [`markdown-editor`](../apps/web/test/bombadil/markdown-editor.ts) switches between Write, Preview and Split, formats selections and submits replies while checking draft text.
- [`dropdown`](../apps/web/test/bombadil/dropdown.ts) searches, creates and toggles options and checks selection counts and submenu links.
- [`context-menu`](../apps/web/test/bombadil/context-menu.ts) opens file actions from the keyboard, checks focus return and compares the selected file with the preview. It navigates the Copy submenu without using the clipboard.
- [`toaster`](../apps/web/test/bombadil/toaster.ts) stacks and dismisses notifications, checks keyboard focus and waits for simulated uploads to settle.
- [`ask-user-questions`](../apps/web/test/bombadil/ask-user-questions.ts) checks controlled answers against parent state, single and multiple choices, custom text and validation.
- [`filter-bar`](../apps/web/test/bombadil/filter-bar.ts) types partial filters, chooses suggestions and switches presets. It checks chip uniqueness, input focus and matching results.
- [`command-menu`](../apps/web/test/bombadil/command-menu.ts) searches inline and modal menus, moves the highlight and checks Escape and focus return. It skips command execution to avoid navigation and clipboard writes.
- [`slider`](../apps/web/test/bombadil/slider.ts) drags thumbs, uses the keyboard and edits readouts. It checks range ordering, non-uniform stops and cancellation.
- [`time-field`](../apps/web/test/bombadil/time-field.ts) types times and chooses slots in linked start and end fields. It checks available options, durations and cancellation.
- [`key-value-editor`](../apps/web/test/bombadil/key-value-editor.ts) adds, edits, masks and removes rows. It checks duplicate warnings and row order after a simulated multi-line paste that leaves the system clipboard untouched.
- [`otp-input`](../apps/web/test/bombadil/otp-input.ts) replaces digits, moves between cells and simulates partial and full pastes. It checks focus and compares the cells with the example’s completion message.
- [`tag-input`](../apps/web/test/bombadil/tag-input.ts) commits drafts, pastes several tags and removes chips. It checks the form values, duplicate handling, tag limit and focus after removal.
- [`virtual-list`](../apps/web/test/bombadil/virtual-list.ts) alternates wheel scrolling with jumps to the first, middle and last rows. It checks row positions, viewport coverage and the number of mounted rows.

### Replaying a failure

The first violation stops the run. Failures keep a trace with screenshots in `.cache/bombadil/`. Use `--keep-trace` to save a passing run too. Use the printed commands with the original filename so replay restores the suite and viewport.

```sh
pnpm exec bombadil browser inspect .cache/bombadil/issues.mobile.1234567890.bin
pnpm test:explore --reproduce .cache/bombadil/issues.mobile.1234567890.bin
```

Replay can diverge when timing changes. Use the trace to turn a confirmed bug into a focused regression test.

## When a test flakes

1. Reproduce it: `pnpm test:stress apps/web/test/<file>.test.e2e.ts --runs 10` runs the file ten times, five at once, which loads the machine like a CI runner.
2. Decide whether the component or the test is wrong. A component bug gets fixed in the component, with a test that would have caught it.
3. Fix the cause in the test. Usually it acts before hydration, depends on real time, or shares state with another test.
4. Never add waits or retries to make a failure go away.

## Before a release

`pnpm test:linux` runs the suite in Playwright's Linux image for the pinned version, as CI does, through Docker (start OrbStack with `orb start`). Pass e2e files to run only those. Linux renders fonts and schedules frames differently from macOS, so run it before a release; CI stays the gate for every push.
