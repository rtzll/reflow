import { always, eventually, next } from '@antithesishq/bombadil'
import { actions, extract, weighted } from '@antithesishq/bombadil/browser'
import { clicks, keys, ready, reveal, typeText } from './actions.ts'

export * from '@antithesishq/bombadil/browser/defaults/properties'
export { waitForPage } from './actions.ts'

const demos = ['#controlled', '#multi-select', '#free-text-validation', '#with-other']
const form = ':is(' + demos.join(',') + ') .rf-questions'
const answers = extract(({ document, lastAction }) => {
  const forms = [...document.querySelectorAll(form)]
  const controlled = document.querySelector('#controlled .rf-questions')
  const id = controlled?.getAttribute('data-question-id') ?? ''
  const state = document.querySelector('#controlled .doc-controlled-state pre')?.textContent
  const saved = JSON.parse(state || '{}') as Record<string, { selectedIds: string[] }>
  const selected = controlled?.querySelector('[aria-checked=true]')?.getAttribute('data-rf-choice')
  const tab = document.querySelector(
    '#controlled [aria-label="Choose question"] [role=tab][aria-selected=true]',
  )
  const field = document.querySelector<HTMLTextAreaElement>('#free-text-validation textarea')
  const error = document.querySelector('#free-text-validation [role=alert]')
  const active = document.activeElement
  return {
    loaded: forms.length === demos.length && !!state && !!field,
    focused: !!active?.closest(form),
    typing:
      active instanceof HTMLTextAreaElement && active.closest(form) ? active.value.length : null,
    email: field && field === active ? field.value.trim() : null,
    submitted:
      !!lastAction &&
      typeof lastAction === 'object' &&
      'PressKey' in lastAction &&
      lastAction.PressKey.code === 13,
    invalid:
      !!error &&
      field?.getAttribute('aria-invalid') === 'true' &&
      field.getAttribute('aria-describedby') === error.id,
    controlled:
      !!id &&
      tab?.getAttribute('aria-label')?.toLowerCase() === id &&
      (selected ?? '') === (saved[id]?.selectedIds.join() ?? ''),
    consistent: forms.every((root) => {
      const rows = [...root.querySelectorAll('[data-rf-choice]')]
      const checked = rows.filter((row) => row.getAttribute('aria-checked') === 'true')
      const custom = !!root.querySelector('textarea')?.value.trim()
      const submit = root.querySelector<HTMLButtonElement>('.rf-question-submit')
      return (
        (!rows.length || rows.filter((row) => row.getAttribute('tabindex') === '0').length === 1) &&
        (!root.querySelector('[role=radiogroup]') || checked.length + Number(custom) <= 1) &&
        (!submit || submit.disabled === (!custom && checked.length === 0))
      )
    }),
  }
})
export const flowsLoad = eventually(() => ready.current && answers.current.loaded).within(
  5,
  'seconds',
)
export const parentMatchesStep = always(() => !ready.current || answers.current.controlled)
export const answersMatchControls = always(() => !ready.current || answers.current.consistent)
export const emailValidation = always(() => {
  const { email } = answers.current
  if (!email) return true
  const valid = /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)
  return next(() => !answers.current.submitted || answers.current.invalid === !valid)
})
export const explore = weighted([
  [10, actions(() => demos.map((section) => reveal(section + ' .rf-questions')))],
  [16, clicks(form + ' [data-rf-choice]')],
  [10, clicks(form + ' :is(button:enabled,[aria-label="Submit answer"])')],
  [9, clicks('#controlled :is(.doc-demo-row button,[aria-label="Choose question"] [role=tab])')],
  [8, clicks(form + ' textarea')],
  [
    14,
    typeText('test', 'a@example.test', ' ', '@b.test').when(
      () => (answers.current.typing ?? 80) < 40,
    ),
  ],
  [10, keys('Enter', 'Backspace', 'Home', 'End').when(() => answers.current.typing !== null)],
  [
    10,
    keys('Up', 'Down', 'Left', 'Right', 'Space', 'Enter', 'Tab').when(
      () => answers.current.focused,
    ),
  ],
]).when(ready)
