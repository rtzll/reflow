import { always, eventually, next } from '@antithesishq/bombadil'
import { actions, extract, weighted } from '@antithesishq/bombadil/browser'
import { clicks, escaped, keys, ready, reveal, typeText } from './actions.ts'

export * from '@antithesishq/bombadil/browser/defaults/properties'
export { waitForPage } from './actions.ts'

const inline = '#footer-hints .rf-command'
const trigger = '#dialog-and-trigger-shortcut button[aria-haspopup=dialog]'
const modal = '.rf-command-surface[data-open]'
const palette = extract(({ document }) => {
  const panel = document.querySelector(modal)
  const root = panel ?? document.querySelector(inline)
  const field = root?.querySelector('input[role=combobox]')
  const list = root?.querySelector('[role=listbox]')
  const rows = [...(list?.querySelectorAll('[role=option]') ?? [])]
  const selected = rows.filter((row) => row.getAttribute('aria-selected') === 'true')
  const active = selected[0]
  const label = active?.querySelector('.rf-command-option-text > span')?.textContent
  const hint = root?.querySelector('.rf-command-footer-action > span')?.textContent
  const tab = root?.querySelector('[role=tab][aria-selected=true]')?.getAttribute('aria-label')
  const enabled = rows.some((row) => !row.hasAttribute('aria-disabled'))
  return {
    loaded: !!field && !!list && !!document.querySelector(trigger),
    open: !!panel,
    closing: panel?.getAttribute('data-state') === 'closed',
    editing: !!field && field === document.activeElement,
    returned: !!document.activeElement?.matches(trigger),
    query: field instanceof HTMLInputElement ? field.value : '',
    linked:
      !!field &&
      !!list &&
      field.getAttribute('aria-controls') === list.id &&
      new Set(rows.map((row) => row.id)).size === rows.length &&
      selected.length === Number(enabled) &&
      !active?.hasAttribute('aria-disabled') &&
      field.getAttribute('aria-activedescendant') === (active?.id ?? null) &&
      !!list.querySelector('.rf-command-empty') === !rows.length,
    matches:
      !!panel ||
      (!!tab &&
        hint === label &&
        (tab === 'All' ||
          rows.every((row) => row.closest('[role=group]')?.getAttribute('aria-label') === tab))),
  }
})
export const palettesLoad = eventually(() => ready.current && palette.current.loaded).within(
  5,
  'seconds',
)
export const keyboardTargetMatchesResults = always(
  () =>
    !ready.current ||
    palette.current.closing ||
    (palette.current.linked && palette.current.matches),
)
export const escapeResetsSearch = always(() => {
  const { editing, open } = palette.current
  if (!editing) return true
  return next(() => {
    if (!escaped.current) return true
    if (!open) return palette.current.query === ''
    return eventually(() => !palette.current.open && palette.current.returned).within(2, 'seconds')
  })
})

// Only navigate results. The example's commands include copying a URL and leaving the page.
export const explore = weighted([
  [6, actions(() => [reveal(inline), reveal(trigger)]).when(() => !palette.current.open)],
  [10, clicks(trigger)],
  [12, clicks(inline + ' input, ' + modal + ' input')],
  [10, clicks(inline + ' [role=tab]')],
  [
    12,
    typeText('export', 'docs', 'theme', 'zzz', 'tree', 'a').when(
      () => palette.current.editing && !palette.current.query,
    ),
  ],
  [
    20,
    keys('Down', 'Up', 'Home', 'End', 'Right', 'Left', 'Backspace', 'Escape').when(
      () => palette.current.editing,
    ),
  ],
  [5, keys('Escape').when(() => palette.current.open)],
]).when(() => ready.current && !palette.current.closing)
export const waitForExit = actions(() => ['Wait']).when(
  () => ready.current && palette.current.closing,
)
