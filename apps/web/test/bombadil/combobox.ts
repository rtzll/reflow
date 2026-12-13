import { always, eventually, next } from '@antithesishq/bombadil'
import { extract, weighted } from '@antithesishq/bombadil/browser'
import { clicks, escaped, keys, ready, reveal, typeText } from './actions.ts'

export * from '@antithesishq/bombadil/browser/defaults/properties'
export { waitForPage } from './actions.ts'

const box = '#create-from-the-query .rf-combobox'
const picker = extract(({ document }) => {
  const root = document.querySelector(box)
  const input = root?.querySelector<HTMLInputElement>('[role="combobox"]')
  const chips = [
    ...(root?.querySelectorAll('.rf-picker-chip:not([inert]) .rf-picker-label') ?? []),
  ].map((chip) => chip.textContent)
  const options = [...(root?.querySelectorAll('[role="option"]') ?? [])]
  const active = input?.getAttribute('aria-activedescendant')
  const open = input?.getAttribute('aria-expanded') === 'true'
  return {
    loaded: !!input,
    chips,
    open,
    editing: !!input && document.activeElement === input,
    chip: !!root?.querySelector('[data-rf-chip-remove]:focus'),
    query: input?.value ?? '',
    optionsMatch: options.every(
      (option) =>
        chips.includes(option.querySelector('.rf-picker-label')!.textContent) ===
        (option.getAttribute('aria-selected') === 'true'),
    ),
    uniqueIds: new Set(options.map((option) => option.id)).size === options.length,
    highlight:
      !active ||
      (open &&
        options.some(
          (option) =>
            option.id === active &&
            option.hasAttribute('data-highlighted') &&
            !option.hasAttribute('aria-disabled'),
        )),
  }
})
export const pickerLoads = eventually(() => ready.current && picker.current.loaded).within(
  5,
  'seconds',
)
export const uniqueChoices = always(
  () =>
    picker.current.uniqueIds && new Set(picker.current.chips).size === picker.current.chips.length,
)
export const chipsMatchOptions = always(
  () => picker.current.optionsMatch && picker.current.highlight,
)
export const escapePreservesChoices = always(() => {
  const before = picker.current
  if (!before.open || !(before.editing || before.chip)) return true
  return next(
    () =>
      !escaped.current ||
      (!picker.current.open &&
        !picker.current.query &&
        picker.current.chips.join() === before.chips.join()),
  )
})

export const explore = weighted([
  [6, reveal(box)],
  [10, clicks(box + ' :is(input, .rf-picker-toggle)')],
  [11, clicks(box + ' .rf-picker-chip:not([inert]) button')],
  [20, clicks(box + ' [role="option"]')],
  [
    20,
    keys('Down', 'Up', 'Home', 'End', 'Enter', 'Escape', 'Left', 'Backspace').when(
      () => picker.current.editing,
    ),
  ],
  [20, keys('Left', 'Right', 'Delete', 'Escape').when(() => picker.current.chip)],
  [
    16,
    typeText('Bu', 'card', 'Mint', 'Foo').when(
      () => picker.current.editing && !picker.current.query,
    ),
  ],
]).when(ready)
