import { always, eventually, next } from '@antithesishq/bombadil'
import { extract, weighted } from '@antithesishq/bombadil/browser'
import { clicks, escaped, keys, ready, reveal, typeText } from './actions.ts'

export * from '@antithesishq/bombadil/browser/defaults/properties'
export { waitForPage } from './actions.ts'

const composer = '#in-a-composer .example-composer'
const draft = extract(({ document, lastAction }) => {
  const root = document.querySelector(composer)
  const field = root?.querySelector('textarea')
  const list = root?.querySelector('[role="listbox"]')
  const active = list?.querySelector('[aria-selected="true"]')
  const label = active?.firstChild?.textContent?.trim() ?? ''
  const insert =
    list?.getAttribute('aria-label') === 'People' ? '@' + label : '/' + label.toLowerCase()
  const value = field?.value ?? ''
  const caret = field?.selectionStart ?? 0
  const prefix = value.slice(0, caret).replace(/\S*$/, '')
  const tail = value.slice(caret).replace(/^[a-z0-9_-]+/i, '')
  return {
    loaded: !!field,
    editing: !!field && field === document.activeElement,
    open: !!list,
    aligned: list
      ? !!active &&
        field?.getAttribute('aria-controls') === list.id &&
        field.getAttribute('aria-activedescendant') === active.id &&
        list.querySelectorAll('[aria-selected="true"]').length === 1
      : !field?.hasAttribute('aria-activedescendant'),
    value,
    prefix: prefix + insert,
    tail,
    sent: root?.querySelector('.rf-chat-body')?.textContent ?? '',
    enter:
      !!lastAction &&
      typeof lastAction === 'object' &&
      'PressKey' in lastAction &&
      lastAction.PressKey.code === 13,
  }
})
export const composerLoads = eventually(() => ready.current && draft.current.loaded).within(
  5,
  'seconds',
)
export const highlightedOption = always(() => draft.current.aligned)
export const chooseBeforeSending = always(() => {
  const before = draft.current
  if (!before.open || !before.editing) return true
  return next(() => {
    const after = draft.current
    if (escaped.current) return !after.open && before.value === after.value
    return (
      !after.enter ||
      (!after.open &&
        before.sent === after.sent &&
        after.value.startsWith(before.prefix) &&
        after.value.endsWith(before.tail))
    )
  })
})
export const explore = weighted([
  [4, reveal(composer)],
  [9, clicks(composer + ' textarea')],
  [
    12,
    typeText('Ask @gr', ' @', ' /', '/condense', ' @ka', ' tomorrow').when(
      () => draft.current.editing && draft.current.value.length < 80,
    ),
  ],
  [
    9,
    keys('Left', 'Right', 'Home', 'End', 'Backspace', 'Delete').when(() => draft.current.editing),
  ],
  [14, keys('Down', 'Up', 'Escape', 'Enter').when(() => draft.current.open)],
  [9, clicks(composer + ' [role="option"]')],
  [5, keys('Enter').when(() => draft.current.editing && !!draft.current.value)],
  [4, clicks(composer + ' button[type="submit"]:enabled')],
]).when(ready)
