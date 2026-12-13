import { always, eventually, next } from '@antithesishq/bombadil'
import { actions, extract, registerCustomAction, weighted } from '@antithesishq/bombadil/browser'
import { clicks, keys, ready, reveal, typeText } from './actions.ts'

export * from '@antithesishq/bombadil/browser/defaults/properties'
export { waitForPage } from './actions.ts'

const editor = '#playground .rf-kv-editor'
const row = editor + ' .rf-kv-row'
const add = editor + ' .rf-kv-footer button'
const state = extract(({ document, lastAction }) => {
  const elements = [...document.querySelectorAll(row)]
  const rows = elements.map((element) => {
    const key = element.querySelector<HTMLInputElement>('.rf-kv-key')!
    const value = element.querySelector<HTMLInputElement>('.rf-kv-value')!
    return { key: key.value, value: value.value, masked: value.type === 'password' }
  })
  const keys = rows.map((item) => item.key.trim())
  return {
    loaded: !!document.querySelector(add),
    rows,
    editing: !!document.activeElement?.matches(row + ' input'),
    keyIndex: elements.findIndex(
      (element) => element.querySelector('.rf-kv-key') === document.activeElement,
    ),
    pasted:
      !!lastAction &&
      typeof lastAction === 'object' &&
      'Custom' in lastAction &&
      lastAction.Custom.name === 'pastePairs',
    consistent: elements.every((element, index) => {
      const key = keys[index]!
      const duplicate = key !== '' && keys.indexOf(key) !== keys.lastIndexOf(key)
      const input = element.querySelector('.rf-kv-key')!
      return (
        input.getAttribute('aria-label') === 'Key ' + (index + 1) &&
        element.querySelector('.rf-kv-value')?.getAttribute('aria-label') ===
          'Value ' + (index + 1) &&
        element.matches('[data-duplicate=true]') === duplicate &&
        input.matches('[aria-invalid=true]') === duplicate &&
        element.querySelector('button[aria-pressed]')?.getAttribute('aria-pressed') ===
          String(rows[index]!.masked)
      )
    }),
  }
})

export const editorLoads = eventually(() => ready.current && state.current.loaded).within(
  5,
  'seconds',
)
export const rowLabelsAndWarnings = always(() => !ready.current || state.current.consistent)

export const independentRows = always(() => {
  const { rows, keyIndex } = state.current
  if (!ready.current) return true
  return next(() => {
    const after = state.current.rows
    const expected = [...rows]
    if (state.current.pasted) {
      const current = rows[keyIndex]
      if (!current) return false
      const blank = !current.key.trim() && !current.value.trim()
      expected.splice(
        keyIndex,
        blank ? 1 : 0,
        { key: 'A', value: '1', masked: false },
        { key: 'B', value: '2', masked: false },
      )
    } else if (after.length > rows.length) {
      expected.push({ key: '', value: '', masked: false })
    } else if (after.length < rows.length) {
      return rows.some(
        (_, index) => JSON.stringify(rows.filter((_, i) => i !== index)) === JSON.stringify(after),
      )
    } else {
      let changes = 0
      rows.forEach((item, i) => {
        const updated = after[i]!
        if (item.key !== updated.key) changes++
        if (item.value !== updated.value) changes++
        if (item.masked !== updated.masked) changes++
      })
      return changes <= 1
    }
    return JSON.stringify(expected) === JSON.stringify(after)
  })
})

// Exercise the real paste handler without reading or writing the system clipboard.
const pastePairs = registerCustomAction('pastePairs', async (document) => {
  const data = new DataTransfer()
  data.setData('text', 'A=1\nB=2')
  document.activeElement?.dispatchEvent(
    new ClipboardEvent('paste', { clipboardData: data, bubbles: true, cancelable: true }),
  )
})

export const explore = weighted([
  [5, actions(() => [reveal(editor), reveal(add)])],
  [10, clicks(add).when(() => state.current.rows.length < 7)],
  [18, clicks(row + ' input')],
  [10, clicks(row + ' button[aria-pressed]')],
  [8, clicks(row + ' button[title=Remove]')],
  [13, typeText('A', 'B', 'X', ' ').when(() => state.current.editing)],
  [10, keys('Tab', 'Backspace', 'Delete').when(() => state.current.editing)],
  [
    10,
    actions(() => [pastePairs()]).when(
      () => state.current.keyIndex >= 0 && state.current.rows.length <= 5,
    ),
  ],
]).when(ready)
