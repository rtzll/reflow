import { always, eventually, next } from '@antithesishq/bombadil'
import { actions, extract, weighted } from '@antithesishq/bombadil/browser'
import { clicks, drags, escaped, keys, ready, reveal, shortcut } from './actions.ts'

export * from '@antithesishq/bombadil/browser/defaults/properties'
export { waitForPage } from './actions.ts'

const demos = ['#status', '#action', '#promise', '#position', '#expanded', '#close-button']
const live = '.rf-toaster > .rf-toast:not([data-removed])'
const stack = extract(({ document, lastAction }) => {
  const items = [...document.querySelectorAll<HTMLElement>(live)]
  const ids = items.map((item) => item.dataset.toastId ?? '')
  const focused = document.activeElement?.closest<HTMLElement>(live)?.dataset.toastId
  return {
    loaded:
      !!document.querySelector('.rf-toaster-region[aria-keyshortcuts="Alt+T"]') &&
      demos.every((id) => document.querySelector(id + ' button.rf-button')),
    ids,
    focused: focused ?? null,
    hotkey:
      !!lastAction &&
      typeof lastAction === 'object' &&
      'Custom' in lastAction &&
      lastAction.Custom.name === 'shortcut',
    named: items.every((item) => {
      const title = item.querySelector('.rf-toast-title')
      return !!title?.textContent && item.getAttribute('aria-labelledby') === title.id
    }),
    ordered: items.every((item, i) => {
      const queued = i >= 3
      return (
        item.hasAttribute('data-front') === (i === 0) &&
        item.hasAttribute('data-hidden') === queued &&
        item.inert === queued
      )
    }),
    pending: items
      .filter((item) => item.dataset.status === 'loading')
      .map((item) => item.dataset.toastId ?? ''),
  }
})

export const toasterLoads = eventually(() => ready.current && stack.current.loaded).within(
  5,
  'seconds',
)
export const uniqueNotifications = always(() => {
  const { ids, named } = stack.current
  return named && !ids.includes('') && ids.length === new Set(ids).size
})
export const visibleStackIsInteractive = always(() =>
  eventually(() => stack.current.ordered).within(1, 'seconds'),
)
export const shortcutFocusesNewest = always(
  () =>
    !stack.current.hotkey ||
    !stack.current.ids.length ||
    stack.current.focused === stack.current.ids[0],
)
export const escapeDismissesFocused = always(() => {
  const { focused } = stack.current
  return !focused || next(() => !escaped.current || !stack.current.ids.includes(focused))
})
export const uploadsSettle = always(() => {
  const pending = stack.current.pending
  return (
    !pending.length ||
    eventually(() => pending.every((id) => !stack.current.pending.includes(id))).within(
      5,
      'seconds',
    )
  )
})

export const explore = weighted([
  [10, actions(() => demos.map((id) => reveal(id + ' button.rf-button')))],
  [
    16,
    clicks(':is(' + demos.join(',') + ') button.rf-button').when(
      () => stack.current.ids.length < 7,
    ),
  ],
  [12, clicks(live + ' button')],
  [
    10,
    drags(live + '[data-front]', [
      [95, 0],
      [-95, 0],
      [0, 38],
      [0, -38],
    ]),
  ],
  [10, actions(() => [shortcut('t', 'alt')]).when(() => !!stack.current.ids.length)],
  [18, keys('Escape', 'Tab').when(() => !!stack.current.focused)],
  [4, actions(() => ['Wait'])],
]).when(ready)
