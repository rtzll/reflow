import { always, eventually, next } from '@antithesishq/bombadil'
import { actions, extract, weighted } from '@antithesishq/bombadil/browser'
import { clicks, escaped, keys, ready, reveal } from './actions.ts'

export * from '@antithesishq/bombadil/browser/defaults/properties'

const board = extract(({ document }) => {
  const rows = [...document.querySelectorAll('.issues-collection [data-issue-id]')]
  const selected = document.querySelector('.issues-actions [role="toolbar"] strong')
  const title = document.querySelector<HTMLInputElement>('.rf-quick-create-input')
  return {
    ids: rows.map((row) => row.getAttribute('data-issue-id')),
    count: Number(document.querySelector('.issues-board-title .issues-count')?.textContent),
    total: Number(
      document.querySelector('.issues-saved-views .rf-saved-view-tab-count')?.textContent,
    ),
    checked: rows.filter((row) => row.getAttribute('aria-selected') === 'true').length,
    selection: selected ? parseInt(selected.textContent, 10) : 0,
    focused: !!document.activeElement?.matches('[data-issue-id]'),
    typing: !!title && document.activeElement === title && !title.value,
    menu: !!document.querySelector('.issues-actions [aria-expanded="true"]'),
  }
})

export const boardLoads = eventually(() => ready.current && board.current.ids.length > 0).within(
  5,
  'seconds',
)
export const uniqueIssues = always(
  () => new Set(board.current.ids).size === board.current.ids.length,
)
export const visibleCount = always(() => board.current.count === board.current.ids.length)
export const visibleSelection = always(() => board.current.checked === board.current.selection)

// This workspace can create and accept issues but has no delete action.
// The All issues count must survive Undo, even when a filter hides the new issue.
export const noLostIssues = always(() => {
  const { total } = board.current
  return next(() => board.current.total >= total)
})

const labels = '.rf-dialog[data-state="open"] .rf-label-picker button[aria-haspopup="menu"]'
const detail = extract(({ document }) => {
  const trigger = document.querySelector(labels)
  const expanded = trigger?.getAttribute('aria-expanded') === 'true'
  return {
    open: !!document.querySelector('.rf-dialog[data-state="open"]'),
    expanded,
    closing:
      !expanded && !!document.activeElement?.closest('.rf-label-picker .rf-dropdown-surface'),
    focused: document.activeElement === trigger,
  }
})

export const escapeClosesOnlyLabels = always(() => {
  if (!detail.current.expanded) return true
  return next(() => {
    if (!escaped.current) return true
    // The trigger collapses immediately. Focus returns after the menu's exit transition.
    const { open, expanded } = detail.current
    return (
      open &&
      !expanded &&
      eventually(() => detail.current.open && detail.current.focused).within(2, 'seconds')
    )
  })
})

const typeTitle = actions(() => [{ TypeText: { text: { Regexp: 'Map [a-z]{3,8}' } } }])
const create = clicks('.rf-quick-create button[type="submit"]:enabled')
const undo = clicks('.issues-move-notice button')
const move = clicks('.issues-actions button[aria-haspopup="menu"]')
const choose = clicks('.issues-actions [role="menuitem"]:not([aria-disabled="true"])')

export const waitForPage = actions(() => ['Wait']).when(
  () => !ready.current || detail.current.closing,
)
export const explore = weighted([
  [12, clicks('.issues-check')],
  [6, keys('Up', 'Down', 'Space', 'Escape').when(() => board.current.focused)],
  [12, move],
  [36, choose],
  [4, keys('Escape', 'Up', 'Down', 'Enter').when(() => board.current.menu)],
  [6, clicks('.issues-saved-views [role="tab"], .issues-board-controls .rf-segment')],
  [4, clicks('.issues-insights button, .issues-overview-toggle, .issues-filter button')],
  [10, undo],
  [10, clicks('.rf-quick-create-input')],
  [40, typeTitle.when(() => board.current.typing)],
  [40, create],
  [15, clicks('.rf-triage-actions button:first-child')],
  [3, clicks('.issues-row .issues-title')],
  [14, clicks(labels)],
  [10, clicks('.rf-label-picker [role="menuitemcheckbox"]')],
  [5, clicks('.rf-dialog[data-state="open"] .rf-dialog-close')],
  [10, keys('Escape').when(() => detail.current.open)],
  [3, reveal('.issues-board-title')],
  [3, reveal('.rf-quick-create')],
  [1, reveal('.rf-triage-actions')],
]).when(() => ready.current && !detail.current.closing)
