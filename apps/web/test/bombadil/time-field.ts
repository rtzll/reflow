import { always, eventually, next } from '@antithesishq/bombadil'
import { extract, weighted } from '@antithesishq/bombadil/browser'
import { clicks, escaped, keys, ready, reveal, typeText } from './actions.ts'

export * from '@antithesishq/bombadil/browser/defaults/properties'
export { waitForPage } from './actions.ts'

const fields = '#playground .rf-date-time'
const times = extract(({ document }) => {
  function minutes(value: string) {
    const match = value.match(/^(\d{1,2}):(\d\d)\s([AP]M)$/)
    if (!match) return NaN
    return ((Number(match[1]) % 12) + (match[3] === 'PM' ? 12 : 0)) * 60 + Number(match[2])
  }
  function duration(text: string) {
    return Number(text.match(/(\d+)h/)?.[1] ?? 0) * 60 + Number(text.match(/(\d+)min/)?.[1] ?? 0)
  }
  const inputs = [...document.querySelectorAll<HTMLInputElement>(fields + ' [role=combobox]')]
  const start = minutes(inputs[0]?.value ?? '')
  const end = minutes(inputs[1]?.value ?? '')
  const length = duration(document.querySelector(fields + ' [data-duration]')?.textContent ?? '')
  const expanded = inputs.filter((input) => input.getAttribute('aria-expanded') === 'true')
  const focus = inputs.find((input) => input === document.activeElement)
  return {
    loaded: inputs.length === 2,
    editing: !!focus,
    type: !!focus && (focus.selectionStart !== focus.selectionEnd || focus.value.length < 10),
    length,
    open: expanded.length,
    valid: start < end && length === end - start,
    linked: inputs.every((input, i) => {
      const active = input.getAttribute('aria-activedescendant')
      if (!expanded.includes(input)) return !active
      const list = document.getElementById(input.getAttribute('aria-controls') ?? '')
      const slots = [...(list?.querySelectorAll('[role=option]') ?? [])]
      return (
        input === focus &&
        !!active &&
        slots.some((slot) => slot.id === active && slot.matches('[data-highlighted=true]')) &&
        (i === 0 ||
          slots.every((slot) => {
            const value = minutes(slot.firstElementChild?.textContent ?? '')
            return (
              value > start && duration(slot.lastElementChild?.textContent ?? '') === value - start
            )
          }))
      )
    }),
  }
})
export const timesLoad = eventually(() => ready.current && times.current.loaded).within(
  5,
  'seconds',
)
export const committedDuration = always(
  () => !ready.current || times.current.open > 0 || times.current.valid,
)
export const highlightedSlotIsAvailable = always(
  () => !ready.current || (times.current.open <= 1 && times.current.linked),
)
export const escapePreservesDuration = always(() => {
  const { open, length } = times.current
  return (
    !open ||
    next(() => !escaped.current || (!times.current.open && times.current.length === length))
  )
})
export const explore = weighted([
  [5, reveal(fields)],
  [13, clicks(fields + ' [role=combobox]')],
  [10, clicks('#playground .rf-time-surface[data-state=open] [role=option]')],
  [
    16,
    typeText('2:45p', '00:00', '23:59', '23:58', '08:07', '99:82', '9am').when(
      () => times.current.type,
    ),
  ],
  [19, keys('Down', 'Up', 'Escape', 'Backspace', 'Tab', 'Enter').when(() => times.current.editing)],
]).when(ready)
