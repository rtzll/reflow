import { always, eventually, next } from '@antithesishq/bombadil'
import { actions, extract, weighted } from '@antithesishq/bombadil/browser'
import { clicks, escaped, keys, ready, reveal, shortcut } from './actions.ts'

export * from '@antithesishq/bombadil/browser/defaults/properties'
export { waitForPage } from './actions.ts'

const row = '#playground .rf-context-menu [role=treeitem][aria-selected]'
const popup = '#playground .rf-dropdown-surface'
const files = extract(({ document }) => {
  const rows = [...document.querySelectorAll(row)]
  const selected = rows.filter((node) => node.getAttribute('aria-selected') === 'true')
  const root = document.querySelector(popup + ':not([data-menu-submenu])')
  const submenu = root?.querySelector('[data-menu-submenu]')
  const open = root?.matches('[data-state=open]') ?? false
  return {
    loaded: rows.length === 2,
    preview:
      selected.length === 1 &&
      selected[0]?.getAttribute('aria-label') ===
        document.querySelector('#playground .rf-code-filename')?.textContent,
    focused: !!document.activeElement?.matches(row),
    open,
    closing: !!root && !open,
    child: !!submenu?.matches('[data-state=open]'),
    expanded: !!root?.querySelector('[aria-haspopup=menu][aria-expanded=true]'),
    inside: !!document.activeElement?.closest(popup),
  }
})
export const filesLoad = eventually(() => ready.current && files.current.loaded).within(
  5,
  'seconds',
)
export const selectedFileMatchesPreview = always(() => !ready.current || files.current.preview)
export const menuKeepsFocus = always(() =>
  eventually(() => {
    const { child, expanded, open, inside } = files.current
    return child === expanded && (!child || open) && (!open || inside)
  }).within(1, 'seconds'),
)
export const escapeRestoresFocus = always(() => {
  if (!files.current.open || files.current.child || !files.current.inside) return true
  return next(
    () =>
      !escaped.current ||
      eventually(() => !files.current.open && files.current.focused).within(1, 'seconds'),
  )
})

// Navigate the Copy submenu without activating clipboard actions.
export const explore = weighted([
  [4, reveal(row)],
  [12, clicks(row).when(() => !files.current.open)],
  [16, actions(() => [shortcut('F10', 'shift')]).when(() => files.current.focused)],
  [8, keys('Up', 'Down', 'Home', 'End').when(() => files.current.focused)],
  [14, keys('Down', 'Up', 'Home', 'End', 'Left', 'Right', 'Escape').when(() => files.current.open)],
  [8, clicks(popup + '[data-state=open] [aria-haspopup=menu]')],
  [6, clicks(popup + '[data-state=open] [data-label="Open file"]')],
  [6, keys('Escape').when(() => files.current.open)],
]).when(() => ready.current && !files.current.closing)
export const waitForExit = actions(() => ['Wait']).when(
  () => ready.current && files.current.closing,
)
