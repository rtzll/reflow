import { always, eventually, next } from '@antithesishq/bombadil'
import { extract, weighted } from '@antithesishq/bombadil/browser'
import { clicks, keys, pastedText, pasteText, ready, reveal, typeText } from './actions.ts'

export * from '@antithesishq/bombadil/browser/defaults/properties'
export { waitForPage } from './actions.ts'

const group = '#playground .rf-otp-input'
const otp = extract(({ document, lastAction }) => {
  const root = document.querySelector(group)
  const slots = [...(root?.querySelectorAll<HTMLInputElement>('.rf-otp-slot') ?? [])]
  const value = slots.map((slot) => slot.value).join('')
  const status = root?.nextElementSibling?.textContent
  const action = lastAction && typeof lastAction === 'object' ? lastAction : null
  return {
    value,
    focus: slots.findIndex((slot) => slot === document.activeElement),
    typed: action && 'TypeText' in action ? action.TypeText.text : null,
    key: action && 'PressKey' in action ? action.PressKey.code : null,
    loaded: slots.length === 6 && !!status,
    consistent:
      /^\d{0,6}$/.test(value) &&
      slots.every(
        (slot, i) =>
          slot.value === (value[i] ?? '') && slot.matches('[data-filled=true]') === !!slot.value,
      ) &&
      status ===
        (value.length === 6
          ? 'Verified code ' + value
          : 'Entered: ' + (value || '—') + ' (' + value.length + '/6)'),
  }
})

export const codeLoads = eventually(() => ready.current && otp.current.loaded).within(5, 'seconds')
export const digitsMatchCompletion = always(() => !ready.current || otp.current.consistent)
export const editsFollowFocus = always(() => {
  const { value, focus } = otp.current
  if (focus < 0 || !ready.current) return true
  return next(() => {
    const after = otp.current
    const input = pastedText.current ?? after.typed
    if (input !== null) {
      const digits = input.replace(/\D/g, '').slice(0, 6)
      if (!digits) return after.value === value && after.focus === focus
      const start = digits.length === 6 ? 0 : Math.min(focus, value.length)
      const end = Math.min(6, start + digits.length)
      return (
        after.value === (value.slice(0, start) + digits + value.slice(end)).slice(0, 6) &&
        after.focus === Math.min(5, end)
      )
    }
    if (after.key === 8) {
      const index = Math.max(0, Math.min(focus, value.length - 1))
      return after.value === value.slice(0, index) + value.slice(index + 1) && after.focus === index
    }
    if (after.value !== value) return false
    if (after.key === 36) return after.focus === 0
    if (after.key === 35) return after.focus === 5
    if (after.key === 37) return after.focus === Math.max(0, focus - 1)
    if (after.key === 39) return after.focus === Math.min(5, focus + 1)
    return true
  })
})
const editing = () => otp.current.focus >= 0
export const explore = weighted([
  [4, reveal(group)],
  [12, clicks(group + ' .rf-otp-slot')],
  [16, typeText('0', '7', '9', 'x').when(editing)],
  [8, pasteText('12', '9 87', '456-019', 'abc').when(editing)],
  [10, keys('Home', 'End', 'Left', 'Right', 'Tab').when(editing)],
  [9, keys('Backspace').when(editing)],
]).when(ready)
