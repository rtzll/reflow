import { always, eventually, next } from '@antithesishq/bombadil'
import { extract, weighted } from '@antithesishq/bombadil/browser'
import { clicks, escaped, keys, ready, reveal, typeText } from './actions.ts'

export * from '@antithesishq/bombadil/browser/defaults/properties'
export { waitForPage } from './actions.ts'

const bar = '#playground .rf-filter-bar'
const filters = extract(({ document, lastAction }) => {
  const root = document.querySelector(bar)
  const input = root?.querySelector('input')
  const list = root?.querySelector('[role=listbox]')
  const active = list?.querySelector('[role=option][aria-selected=true]')
  const draft = input?.value ?? ''
  const chips = [...(root?.querySelectorAll('.rf-filter-chip') ?? [])].map(
    (chip) => chip.textContent,
  )
  const summary = root?.nextElementSibling?.textContent ?? ''
  const preset = root?.querySelector('[aria-pressed=true]')?.textContent
  const editing = !!input && input === document.activeElement
  return {
    loaded: !!input && !!summary,
    draft,
    chips,
    editing,
    open: !!list,
    typing: !!lastAction && typeof lastAction === 'object' && 'TypeText' in lastAction,
    linked:
      !!input &&
      input.getAttribute('aria-expanded') === String(!!list) &&
      (list
        ? editing &&
          input.getAttribute('aria-controls') === list.id &&
          !!active &&
          input.getAttribute('aria-activedescendant') === active.id &&
          list.querySelectorAll('[aria-selected=true]').length === 1
        : !input.hasAttribute('aria-activedescendant')),
    results:
      summary.startsWith('0 matching') === summary.includes('No discussions') &&
      (preset === 'Open SSR'
        ? summary.startsWith('2 matching')
        : preset === 'By Maya'
          ? summary.startsWith('1 matching')
          : preset === 'Performance'
            ? summary.startsWith('0 matching')
            : chips.length > 0 || !!draft.trim() || summary.startsWith('4 matching')),
  }
})
export const filtersLoad = eventually(() => ready.current && filters.current.loaded).within(
  5,
  'seconds',
)
export const suggestionsFollowFocus = always(() => !ready.current || filters.current.linked)
export const resultsMatchFilters = always(() => !ready.current || filters.current.results)
export const uniqueChips = always(
  () => new Set(filters.current.chips).size === filters.current.chips.length,
)
export const draftStaysEditable = always(() => {
  const { chips, draft, open } = filters.current
  return next(() => {
    const after = filters.current
    if (escaped.current && open)
      return !after.open && draft === after.draft && chips.join() === after.chips.join()
    return !after.typing || after.chips.join() === chips.join()
  })
})

export const explore = weighted([
  [4, reveal(bar)],
  [10, clicks(bar + ' input')],
  [10, clicks(bar + ' :is(.rf-filter-chip-remove,.rf-filter-bar-clear)')],
  [8, clicks(bar + ' .rf-filter-preset')],
  [16, clicks(bar + ' [role=option]')],
  [
    15,
    typeText('au', 'status:o', 'author:m', 'label:ssr', 'open', 'maya', 'fix').when(
      () => filters.current.editing && filters.current.draft.length < 24,
    ),
  ],
  [
    20,
    keys('Down', 'Up', 'Escape', 'Backspace', 'Space', 'Tab', 'Enter').when(
      () => filters.current.editing,
    ),
  ],
]).when(ready)
