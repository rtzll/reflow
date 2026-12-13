import { always, eventually, next } from '@antithesishq/bombadil'
import { actions, extract, weighted } from '@antithesishq/bombadil/browser'
import { clicks, escaped, keys, ready, reveal } from './actions.ts'

export * from '@antithesishq/bombadil/browser/defaults/properties'

const repo = extract(({ document }) => {
  const panel =
    document.querySelector('.repo-workspace .rf-tab[aria-selected="true"]')?.textContent ?? ''
  const count = Number(panel.match(/\d+/)?.[0] ?? 0)
  const file = document
    .querySelector('[data-tree-value][aria-selected="true"]')
    ?.getAttribute('data-tree-value')
  const entries = [...document.querySelectorAll('.rf-merge-queue-item')]
  const advance = document.querySelector<HTMLButtonElement>('.repo-queue-toolbar button')
  const filter = document.querySelector<HTMLInputElement>('.repo-commits-bar input')
  const date = document
    .querySelector('.repo-commits-bar button')
    ?.textContent.trim()
    .split(' ')
    .at(-1)
  const days = [...document.querySelectorAll('.rf-activity-heatmap-cell title')]
  const expected = days
    .filter((day) => !date || day.textContent.endsWith(date))
    .reduce((sum, day) => sum + parseInt(day.textContent, 10), 0)
  const rows = [...document.querySelectorAll('.repo-commit-row')]
  const selected = Number(document.querySelector('.rf-floating-action-bar-badge')?.textContent ?? 0)
  const focus = document.activeElement
  return {
    panel,
    fileMatches: !file || file === document.querySelector('.rf-code-browser-filename')?.textContent,
    train:
      entries.length === count &&
      advance?.disabled === (count === 0) &&
      entries.every(
        (entry, i) =>
          entry.getAttribute('data-status') ===
          (i === 0 ? 'merging' : i === 1 ? 'testing' : 'queued'),
      ),
    history:
      days.length > 0 &&
      (filter?.value ? count <= expected : count === expected) &&
      (date
        ? rows.length === count &&
          rows.every((row) => row.querySelector('.repo-commit-meta')?.textContent.includes(date))
        : rows.length <= count),
    checked: rows.filter((row) => row.querySelector('input:checked')).length,
    marks: rows.every(
      (row) => row.hasAttribute('data-selected') === !!row.querySelector('input:checked'),
    ),
    selected,
    filtering: !!filter && focus === filter,
    query: filter?.value ?? '',
    checkbox: !!focus?.matches('.repo-commit-check'),
    navigating: !!focus?.matches(
      '[data-tree-value], .rf-activity-heatmap-canvas, .repo-workspace .rf-tab',
    ),
    dialog: !!document.querySelector('.rf-dialog[data-state="open"]'),
  }
})

export const repositoryLoads = eventually(() => ready.current && !!repo.current.panel).within(
  5,
  'seconds',
)
export const selectionMatchesFile = always(() => repo.current.fileMatches)
export const trainCanAdvance = always(
  () => !repo.current.panel.startsWith('Merge queue') || repo.current.train,
)
export const historyMatchesHeatmap = always(
  () => !repo.current.panel.startsWith('Commits') || repo.current.history,
)
export const selectionCoversVisibleChecks = always(
  () => repo.current.marks && repo.current.selected >= repo.current.checked,
)
export const escapeClearsSelection = always(
  () => !repo.current.checkbox || next(() => !escaped.current || !repo.current.selected),
)

const search = actions(() =>
  ['Mina', 'VirtualList', 'zz'].map((value) => ({
    TypeText: { text: { CharSet: [{ Literal: value }] } },
  })),
)
export const waitForPage = actions(() => ['Wait']).when(() => !ready.current)
export const explore = weighted([
  [10, clicks('.repo-workspace .rf-tab[aria-selected="false"]')],
  [
    10,
    clicks('.repo-pane .rf-tree-row, .rf-code-browser-actions [aria-pressed], .rf-code-browser-ln'),
  ],
  [9, keys('Left', 'Right', 'Up', 'Down', 'Enter').when(() => repo.current.navigating)],
  [8, clicks('.repo-queue-toolbar button:enabled, .rf-merge-queue-item [aria-label^="Remove "]')],
  [8, clicks('.repo-release-card .rf-reaction-pill')],
  [12, clicks('.rf-activity-heatmap-cell, .repo-commits-bar button')],
  [8, clicks('.repo-commits-bar input')],
  [25, search.when(() => repo.current.filtering && !repo.current.query)],
  [12, clicks('.repo-commit-check')],
  [15, clicks('.repo-workspace .rf-floating-action-bar button')],
  [
    18,
    keys('Escape').when(
      () => repo.current.checkbox || repo.current.dialog || repo.current.filtering,
    ),
  ],
  [2, clicks('.repo-header-actions > button:last-of-type')],
  [5, reveal('.repo-workspace .rf-tabs-list')],
  [
    6,
    actions(() => [reveal('.repo-release-card')]).when(() =>
      repo.current.panel.startsWith('Merge queue'),
    ),
  ],
  [
    6,
    actions(() => [reveal('.repo-commits-stage'), reveal('.repo-commits-bar')]).when(() =>
      repo.current.panel.startsWith('Commits'),
    ),
  ],
]).when(ready)
