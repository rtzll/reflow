import { always, eventually } from '@antithesishq/bombadil'
import { actions, extract, weighted } from '@antithesishq/bombadil/browser'
import { clicks, keys, ready, reveal } from './actions.ts'

export * from '@antithesishq/bombadil/browser/defaults/properties'
export { waitForPage } from './actions.ts'

const ranges = ':is(#booked-days, #range-with-presets) .rf-date-picker'
const dates = extract(({ document }) => {
  const pickers = [...document.querySelectorAll(ranges)]
  const open = pickers.filter((p) => p.querySelector('.rf-date-trigger[aria-expanded="true"]'))
  return {
    total: pickers.length,
    open: open.length,
    focused: !!document.activeElement?.matches(ranges + ' [data-rf-day]'),
    valid: pickers.every((picker) => {
      const days = [...picker.querySelectorAll('[data-rf-day]')]
      const selected = days.filter((day) => day.closest('[aria-selected="true"]'))
      return (
        !selected.some((day) => day.hasAttribute('aria-disabled')) &&
        selected.every((day, i) => days.indexOf(day) === days.indexOf(selected[0]!) + i) &&
        picker.querySelectorAll('[data-rf-day][data-selected]').length <= 2 &&
        picker.querySelectorAll('.rf-date-presets [aria-pressed="true"]').length <= 1
      )
    }),
    tabbable: open.every((p) => p.querySelectorAll('[data-rf-day][tabindex="0"]').length === 1),
  }
})
export const rangesLoad = eventually(() => ready.current && dates.current.total === 2).within(
  5,
  'seconds',
)
export const selectableContiguousRange = always(() => dates.current.valid)
export const singleKeyboardTarget = always(() => dates.current.open <= 1 && dates.current.tabbable)

export const explore = weighted([
  [10, clicks(ranges + ' .rf-date-trigger')],
  [28, clicks(ranges + ' [data-rf-day]')],
  [10, clicks(ranges + ' .rf-calendar-nav:enabled')],
  [15, clicks(ranges + ' .rf-date-presets button:enabled')],
  [
    18,
    keys('Left', 'Right', 'Up', 'Down', 'Home', 'End', 'Enter').when(() => dates.current.focused),
  ],
  [7, keys('Escape').when(() => dates.current.open > 0)],
  [
    9,
    actions(() => [
      reveal('#booked-days .rf-date-trigger'),
      reveal('#range-with-presets .rf-date-trigger'),
    ]).when(() => !dates.current.open),
  ],
  [1, 'Wait'],
]).when(ready)
