import { always, eventually, next } from '@antithesishq/bombadil'
import { actions, extract, weighted } from '@antithesishq/bombadil/browser'
import { clicks, drags, escaped, keys, ready, reveal, typeText } from './actions.ts'

export * from '@antithesishq/bombadil/browser/defaults/properties'
export { waitForPage } from './actions.ts'

const examples = ':is(#range,#non-uniform-steps) .rf-slider'
const sliders = extract(({ document }) => {
  const roots = [...document.querySelectorAll(examples)]
  const focus = document.activeElement
  const values = [
    ...document.querySelectorAll<HTMLInputElement>(examples + ' input[type=range]'),
  ].map((input) => input.valueAsNumber)
  return {
    values,
    editing: !!focus?.matches(examples + ' input[type=number]'),
    thumb: !!focus?.matches(examples + ' input[type=range]'),
    consistent: roots.every((root) => {
      const thumbs = [...root.querySelectorAll<HTMLInputElement>('input[type=range]')]
      const readouts = [...root.querySelectorAll<HTMLInputElement>('input[type=number]')]
      return (
        thumbs.length === readouts.length &&
        thumbs.every((thumb, i) => {
          const input = readouts[i]!
          const number = thumb.valueAsNumber
          const min = thumbs[i - 1]?.value ?? thumb.min
          const max = thumbs[i + 1]?.value ?? thumb.max
          return (
            number >= Number(min) &&
            number <= Number(max) &&
            thumb.getAttribute('aria-valuemin') === min &&
            thumb.getAttribute('aria-valuemax') === max &&
            input.min === min &&
            input.max === max &&
            (focus === input || input.valueAsNumber === number) &&
            input.parentElement?.querySelector('.rf-slider-number')?.textContent ===
              thumb.getAttribute('aria-valuetext')
          )
        })
      )
    }),
  }
})
export const slidersLoad = eventually(
  () => ready.current && sliders.current.values.length === 3,
).within(5, 'seconds')
export const thumbsMatchReadouts = always(() => !ready.current || sliders.current.consistent)
export const legalStops = always(() => {
  if (!ready.current) return true
  const [low, high, rating] = sliders.current.values
  return (
    Number.isInteger(low) &&
    Number.isInteger(high) &&
    low! <= high! &&
    [0.1, 0.5, 0.7, 1.1, 1.3].includes(rating!)
  )
})
export const escapeCancelsEdit = always(() => {
  const before = sliders.current
  return (
    !before.editing ||
    next(() => !escaped.current || before.values.join() === sliders.current.values.join())
  )
})
export const explore = weighted([
  [6, actions(() => [reveal('#range .rf-slider'), reveal('#non-uniform-steps .rf-slider')])],
  [10, clicks(examples + ' .rf-slider-track')],
  [
    14,
    drags(examples + ' .rf-slider-track', [
      [-125, 0],
      [125, 0],
      [-46, 0],
      [46, 0],
    ]),
  ],
  [13, clicks(examples + ' input[type=number]')],
  [18, keys('Right', 'Left', 'Down', 'Up', 'Home', 'End', 'Tab').when(() => sliders.current.thumb)],
  [17, typeText('0', '1', '-3', '99', '0.5').when(() => sliders.current.editing)],
  [
    18,
    keys('Up', 'Down', 'Backspace', 'Tab', 'Escape', 'Enter').when(() => sliders.current.editing),
  ],
]).when(ready)
