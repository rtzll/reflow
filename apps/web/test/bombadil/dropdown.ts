import { always, eventually } from '@antithesishq/bombadil'
import { actions, extract, weighted } from '@antithesishq/bombadil/browser'
import { clicks, keys, ready, reveal, typeText } from './actions.ts'

export * from '@antithesishq/bombadil/browser/defaults/properties'
export { waitForPage } from './actions.ts'

const examples = ['#submenus', '#searchable-multiple-selection', '#create-from-the-query']
const dropdown = ':is(' + examples.join(',') + ') .rf-dropdown'
const menus = extract(({ document }) => {
  const roots = [...document.querySelectorAll(dropdown)]
  const active = document.activeElement
  const open = roots.filter((root) =>
    root.querySelector('.rf-dropdown-trigger[aria-expanded=true]'),
  )
  return {
    loaded: roots.length === examples.length,
    open: open.length,
    focused: !!active?.closest(dropdown),
    search:
      active?.matches(dropdown + ' [role=searchbox]') && active instanceof HTMLInputElement
        ? active.value
        : null,
    linked: roots.every((root) =>
      [...root.querySelectorAll('[aria-haspopup=menu]')].every((trigger) => {
        const list = document.getElementById(trigger.getAttribute('aria-controls') ?? '')
        const expanded = trigger.getAttribute('aria-expanded') === 'true'
        return (
          !!list &&
          root.contains(list) &&
          list.parentElement?.matches('[data-state=open]') === expanded &&
          (!expanded || open.includes(root))
        )
      }),
    ),
    counts: roots.every((root) => {
      const input = root.querySelector<HTMLInputElement>('[role=searchbox]')
      if (!input || input.value.trim()) return true
      const count = root.querySelector('.rf-dropdown-trigger')?.textContent.match(/· (\d+)$/)?.[1]
      const rows = [...root.querySelectorAll('[role=menuitemcheckbox]')]
      return (
        Number(count) ===
          rows.filter((row) => row.getAttribute('aria-checked') === 'true').length &&
        new Set(rows.map((row) => row.getAttribute('data-persistent-menu-item'))).size ===
          rows.length
      )
    }),
  }
})
export const menusLoad = eventually(() => ready.current && menus.current.loaded).within(
  5,
  'seconds',
)
export const submenusStayLinked = always(
  () =>
    !ready.current ||
    eventually(() => menus.current.open <= 1 && menus.current.linked).within(1, 'seconds'),
)
export const selectionMatchesTrigger = always(() => !ready.current || menus.current.counts)

export const explore = weighted([
  [
    9,
    actions(() => examples.map((section) => reveal(section + ' .rf-dropdown-trigger'))).when(
      () => !menus.current.open,
    ),
  ],
  [16, clicks(dropdown + ' .rf-dropdown-trigger')],
  [14, clicks(dropdown + ' .rf-menu-item')],
  [8, clicks(dropdown + ' [data-menu-submenu] .rf-menu-item')],
  [7, clicks(dropdown + ' [role=searchbox]')],
  [15, typeText('Bug', 'Button', 'new', 'Doc', 'Mint').when(() => menus.current.search === '')],
  [
    16,
    keys('Up', 'Down', 'Home', 'End', 'Enter', 'Escape', 'Left', 'Right', 'Backspace').when(
      () => menus.current.focused,
    ),
  ],
  [6, keys('Escape').when(() => menus.current.open > 0)],
]).when(ready)
