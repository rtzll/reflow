import { always, eventually, next } from '@antithesishq/bombadil'
import { extract, weighted } from '@antithesishq/bombadil/browser'
import { clicks, keys, pastedText, pasteText, ready, reveal, typeText } from './actions.ts'

export * from '@antithesishq/bombadil/browser/defaults/properties'
export { waitForPage } from './actions.ts'

const root = '#playground .rf-tag-input'
const tags = extract(({ document, lastAction }) => {
  const box = document.querySelector(root)
  const field = box?.querySelector<HTMLInputElement>('.rf-tag-field')
  const labels = [...(box?.querySelectorAll('.rf-tag-text') ?? [])].map(
    (node) => node.textContent ?? '',
  )
  const values = [
    ...(box?.querySelectorAll<HTMLInputElement>('input[type=hidden][name=topics]') ?? []),
  ].map((input) => input.value)
  const action = lastAction && typeof lastAction === 'object' ? lastAction : null
  return {
    loaded: !!field,
    labels,
    editing: !!field && field === document.activeElement,
    draft: field?.value ?? '',
    start: field?.selectionStart ?? 0,
    end: field?.selectionEnd ?? 0,
    key: action && 'PressKey' in action ? action.PressKey.code : null,
    typed: action && 'TypeText' in action ? action.TypeText.text : null,
    consistent:
      labels.length <= 8 &&
      field?.disabled === (labels.length === 8) &&
      labels.every((tag) => tag.trim() && tag === tag.trim()) &&
      new Set(labels.map((label) => label.toLowerCase())).size === labels.length &&
      JSON.stringify(values) === JSON.stringify(labels),
  }
})
export const tagsLoad = eventually(() => ready.current && tags.current.loaded).within(5, 'seconds')
export const chipsMatchForm = always(() => !ready.current || tags.current.consistent)

export const commitsRespectLimit = always(() => {
  const before = tags.current
  if (!before.editing) return true
  return next(() => {
    const after = tags.current
    const text = pastedText.current ?? after.typed
    const expected = [...before.labels]
    if (after.key === 8 && !before.draft) {
      expected.pop()
    } else {
      const commit = after.key === 9 || after.key === 13
      if (!commit && (text === null || !/[,;\n]/.test(text))) return true
      const raw = commit
        ? before.draft
        : before.draft.slice(0, before.start) + text + before.draft.slice(before.end)
      for (const token of raw.split(/[,;\n]/)) {
        const tag = token.trim()
        if (
          tag &&
          expected.length < 8 &&
          !expected.some((item) => item.toLowerCase() === tag.toLowerCase())
        )
          expected.push(tag)
      }
    }
    return after.draft === '' && JSON.stringify(after.labels) === JSON.stringify(expected)
  })
})

export const removalRestoresFocus = always(() => {
  const count = tags.current.labels.length
  return next(
    () =>
      tags.current.labels.length >= count ||
      (tags.current.labels.length === count - 1 && tags.current.editing),
  )
})
const editing = () => tags.current.editing
export const explore = weighted([
  [4, reveal(root)],
  [10, clicks(root + ' .rf-tag-field:enabled')],
  [12, clicks(root + ' .rf-tag-remove')],
  [
    14,
    typeText('ui', 'UI', 'remix', 'css', 'web').when(
      () => editing() && tags.current.draft.length < 16,
    ),
  ],
  [9, typeText(',', ';').when(editing)],
  [8, pasteText('ui,UI,css', 'API;web\nmobile', 'one,two,three,four,five,six').when(editing)],
  [14, keys('Enter', 'Tab', 'Backspace', 'Home', 'Left', 'End').when(editing)],
]).when(ready)
