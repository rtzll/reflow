import { always, eventually, next } from '@antithesishq/bombadil'
import { actions, extract, registerCustomAction, weighted } from '@antithesishq/bombadil/browser'
import { clicks, keys, ready, reveal } from './actions.ts'

export * from '@antithesishq/bombadil/browser/defaults/properties'

const directory = '.example-team-directory'
const size = 'select[aria-label="Rows per page"]'
const table = extract(({ document, lastAction }) => {
  const root = document.querySelector(directory)
  const input = root?.querySelector<HTMLInputElement>('input[type="search"]')
  const rows = [...(root?.querySelectorAll<HTMLTableRowElement>('tr[data-rf-data-row]') ?? [])]
  const header = root?.querySelector<HTMLInputElement>('thead input')
  const sorted = root?.querySelector<HTMLTableCellElement>('th[aria-sort]')
  const status = root?.querySelector('.rf-data-table > [role="status"]')?.textContent ?? ''
  const selection = root?.querySelector('.rf-data-selection span')?.textContent ?? ''
  const checked = rows.filter((row) => row.querySelector('input:checked'))
  const focus = document.activeElement
  const row = focus?.getAttribute('data-rf-select-row') ?? null
  const action = lastAction && typeof lastAction === 'object' ? lastAction : null
  const target = action && 'Click' in action ? action.Click.fingerprint : null
  // Bombadil 0.8 serializes the declared inputType field as input_type in lastAction.
  const inputType = target && 'input_type' in target ? target.input_type : target?.inputType
  const toggled =
    inputType === 'checkbox' || (action && 'PressKey' in action && action.PressKey.code === 32)
  return {
    filter: input?.value.trim().toLowerCase() ?? '',
    filtering: !!input && input === focus,
    row,
    toggled: toggled ? row : null,
    loading: root?.querySelector('table')?.getAttribute('aria-busy') === 'true',
    names: rows.map((row) => row.dataset.rfDataRow!),
    cells: rows.map((row) => [...row.cells].map((cell) => cell.textContent)),
    sort: sorted?.cellIndex ?? -1,
    descending: sorted?.getAttribute('aria-sort') === 'descending',
    page: Number(root?.querySelector('[aria-current="page"]')?.textContent ?? 1),
    limit: Number(document.querySelector<HTMLSelectElement>(size)?.value),
    status,
    total: parseInt(status, 10) || 0,
    selected: checked.map((row) => row.dataset.rfDataRow!),
    marks: rows.every((row) => row.hasAttribute('data-selected') === checked.includes(row)),
    all: selection.startsWith('All '),
    count: Number(selection.match(/\d+/)?.[0] ?? 0),
    header: header?.indeterminate ? 'mixed' : header?.checked ? 'all' : 'none',
  }
})

export const directoryLoads = eventually(
  () => ready.current && table.current.names.length > 0,
).within(5, 'seconds')
export const resultsMatchPage = always(() => {
  const { names, cells, loading, filter, page, total, limit, status } = table.current
  if (!ready.current || loading) return true
  const pages = Math.max(1, Math.ceil(total / limit))
  return (
    status.includes(`page ${page} of ${pages}`) &&
    names.length === Math.min(limit, total - (page - 1) * limit) &&
    new Set(names).size === names.length &&
    cells.every((row) => row.some((value) => value.toLowerCase().includes(filter)))
  )
})
export const rowsInOrder = always(() => {
  const { sort, descending, cells } = table.current
  if (sort < 0) return true
  const values = cells.map((row) => row[sort]!)
  if (descending) values.reverse()
  return values.every((value, i) => !i || values[i - 1]! <= value)
})
export const selectionMatchesChecks = always(() => {
  const { names, selected, marks, all, count, total, header } = table.current
  const full = names.length > 0 && selected.length === names.length
  return (
    marks &&
    header === (full ? 'all' : selected.length ? 'mixed' : 'none') &&
    (all ? full && count === total : count === selected.length)
  )
})
// Only an all-matching selection crosses a page, sort or page-size change.
export const selectionFollowsView = always(() => {
  const before = table.current
  if (!ready.current || before.loading) return true
  return next(() => {
    const after = table.current
    if (after.loading || before.filter !== after.filter) return !after.count
    if (
      before.page !== after.page ||
      before.limit !== after.limit ||
      before.sort !== after.sort ||
      before.descending !== after.descending
    )
      return before.all ? after.all : !after.count
    return true
  })
})
export const rowCheckToggles = always(() => {
  const { selected } = table.current
  return next(() => {
    const { toggled, selected: after } = table.current
    return !toggled || selected.includes(toggled) !== after.includes(toggled)
  })
})

const changeSize = registerCustomAction('pageSize', async (document, _window, value: string) => {
  const select = document.querySelector<HTMLSelectElement>(size)!
  select.value = value
  select.dispatchEvent(new Event('change', { bubbles: true }))
})
const filter = actions(() =>
  ['Engineer', 'PM', 'Active', 'Alice', 'zz'].map((value) => ({
    TypeText: { text: { CharSet: [{ Literal: value }] } },
  })),
)
export const waitForPage = actions(() => ['Wait']).when(() => !ready.current)
export const explore = weighted([
  [5, reveal(directory)],
  [3, reveal(directory + ' .rf-data-filter')],
  [3, reveal(directory + ' .rf-pagination')],
  [11, clicks(directory + ' .rf-data-sort')],
  [12, clicks(directory + ' .rf-pagination button:not([aria-current])')],
  [12, clicks(directory + ' input[type="search"]')],
  [28, filter.when(() => table.current.filtering && !table.current.filter)],
  [32, keys('Escape').when(() => table.current.filtering && !!table.current.filter)],
  [16, clicks(directory + ' thead input:enabled')],
  [18, clicks(directory + ' tbody input')],
  [16, keys('Up', 'Down', 'Space').when(() => !!table.current.row)],
  [30, clicks(directory + ' .rf-data-select-matching')],
  [6, clicks(directory + ' .rf-data-selection button:last-child')],
  [3, clicks(directory + ' [role="switch"]')],
  [28, clicks(directory + ' [role="switch"]').when(() => table.current.loading)],
  [5, actions(() => ['4', '8', '12'].map((value) => changeSize(value)))],
]).when(ready)
