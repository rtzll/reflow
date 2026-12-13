import { always, eventually, next } from '@antithesishq/bombadil'
import { extract, weighted } from '@antithesishq/bombadil/browser'
import { clicks, drags, escaped, keys, ready, reveal, typeText } from './actions.ts'

export * from '@antithesishq/bombadil/browser/defaults/properties'
export { waitForPage } from './actions.ts'

const picker = '#controlled .rf-color-picker'
const color = extract(({ document }) => {
  const root = document.querySelector(picker)
  const value = document.querySelector('#controlled output')?.textContent.trim() ?? ''
  const fields = [...(root?.querySelectorAll<HTMLInputElement>('.rf-color-field input') ?? [])]
  const format = root?.querySelector('.rf-color-values')?.getAttribute('data-format') ?? ''
  const alpha =
    root?.querySelector<HTMLInputElement>('input[type=range][aria-label=Alpha]')?.value ?? ''
  const focus = document.activeElement
  return {
    value,
    format,
    alpha,
    valid: CSS.supports('color', value) && !value.includes('NaN'),
    controls:
      root?.querySelector('.rf-color-format-trigger')?.textContent.toLowerCase() === format &&
      fields.length === (format === 'hex' ? 2 : 4) &&
      (focus === fields.at(-1) || fields.at(-1)?.value === alpha + '%'),
    hex:
      format !== 'hex' ||
      focus === fields[0] ||
      '#' + fields[0]?.value.toLowerCase() === value.toLowerCase(),
    editing: !!focus?.matches(picker + ' .rf-color-field input'),
    adjustable: !!focus?.matches(picker + ' :is(input, .rf-color-square)'),
    menu: !!root?.querySelector('.rf-color-format-trigger[aria-expanded=true]'),
  }
})
export const colorLoads = eventually(() => ready.current && !!color.current.value).within(
  5,
  'seconds',
)
export const validOutput = always(
  () => !ready.current || (color.current.valid && color.current.controls && color.current.hex),
)
export const formatPreservesOpacity = always(() => {
  const before = color.current
  return next(
    () =>
      !before.format ||
      before.format === color.current.format ||
      before.alpha === color.current.alpha,
  )
})
export const cancelKeepsColor = always(() => {
  const before = color.current
  return !before.editing || next(() => !escaped.current || before.value === color.current.value)
})
export const explore = weighted([
  [5, reveal(picker)],
  [10, clicks(picker + ' .rf-color-format-trigger')],
  [35, clicks(picker + ' [role="menuitemradio"]')],
  [8, keys('Escape', 'Down', 'Enter').when(() => color.current.menu)],
  [12, clicks(picker + ' :is(.rf-color-square,.rf-color-field-body,input[type=range])')],
  [
    9,
    drags(picker + ' .rf-color-square', [
      [-85, -52],
      [104, 63],
    ]),
  ],
  [
    9,
    drags(picker + ' input[type=range]', [
      [-67, 0],
      [89, 0],
    ]),
  ],
  [15, keys('Up', 'Down', 'Left', 'Right', 'Enter', 'Escape').when(() => color.current.adjustable)],
  [23, typeText('42', '0', '255', 'ff9977', 'oops').when(() => color.current.editing)],
]).when(ready)
