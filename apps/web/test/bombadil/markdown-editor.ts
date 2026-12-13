import { always, eventually, next, type Formula } from '@antithesishq/bombadil'
import { actions, extract, weighted } from '@antithesishq/bombadil/browser'
import { clicks, drags, keys, ready, reveal, shortcut, typeText } from './actions.ts'

export * from '@antithesishq/bombadil/browser/defaults/properties'
export { waitForPage } from './actions.ts'

const editor = '#playground .rf-md-editor'
const draft = extract(({ document, lastAction }) => {
  const root = document.querySelector(editor)
  const field = root?.querySelector('textarea')
  const preview = root?.querySelector('.rf-md-editor-preview')
  const mode = root?.getAttribute('data-mode') ?? ''
  const selected = root?.querySelector<HTMLInputElement>('input[type=radio]:checked')?.value
  const action =
    lastAction && typeof lastAction === 'object' && 'Custom' in lastAction
      ? lastAction.Custom
      : null
  // Bombadil 0.8 serializes the declared Custom.args as "arguments" in lastAction.
  const args =
    action && 'arguments' in action && Array.isArray(action.arguments)
      ? action.arguments
      : action?.args
  return {
    mode,
    text: field?.value ?? null,
    focused: !!field && field === document.activeElement,
    views:
      mode === selected && !!field === (mode !== 'preview') && !!preview === (mode !== 'write'),
    start: field?.selectionStart ?? 0,
    end: field?.selectionEnd ?? 0,
    command: action?.name === 'shortcut' ? String(args?.[0]) : null,
    posted: Number(root?.nextElementSibling?.textContent.match(/Submitted (\d+)/)?.[1] ?? 0),
  }
})
export const editorLoads = eventually(() => ready.current && !!draft.current.text).within(
  5,
  'seconds',
)
export const modeMatchesPanes = always(() => !ready.current || draft.current.views)
export const switchingKeepsText = always(() => {
  const { text, mode } = draft.current
  if (text === null) return true
  // Preview unmounts the field. Check the first editable frame, however long Preview stays open.
  function restored(): boolean | Formula {
    return draft.current.mode === 'preview' ? next(restored) : draft.current.text === text
  }
  return next(() => mode === draft.current.mode || restored())
})
export const formattingKeepsSurroundingText = always(() => {
  const { text, start, end, posted } = draft.current
  if (text === null) return true
  return next(() => {
    const after = draft.current
    if (after.command === 'Enter')
      return after.text === text && after.posted === posted + Number(!!text.trim())
    if (!after.command) return true
    const marker = after.command === 'b' ? '**' : after.command === 'i' ? '_' : '`'
    return (
      after.focused &&
      !!after.text &&
      after.text.startsWith(text.slice(0, start) + marker) &&
      after.text.endsWith(marker + text.slice(end)) &&
      (start === end || after.text.slice(after.start, after.end) === text.slice(start, end))
    )
  })
})
export const explore = weighted([
  [5, reveal(editor + ' .rf-md-editor-head')],
  [12, clicks(editor + ' .rf-segment:not(:has(:checked))')],
  [12, clicks(editor + ' textarea')],
  [12, clicks(editor + ' .rf-md-editor-tool:enabled')],
  [10, clicks(editor + ' [role="option"], ' + editor + ' .rf-md-editor-footer button:enabled')],
  [
    9,
    drags(editor + ' textarea', [
      [75, 0],
      [-60, 20],
    ]),
  ],
  [14, typeText('Fix', ' @ma', ' sample ').when(() => draft.current.focused)],
  [
    10,
    keys('Left', 'Right', 'Home', 'End', 'Backspace', 'Enter', 'Escape').when(
      () => draft.current.focused,
    ),
  ],
  [
    18,
    actions(() => ['b', 'i', 'e', 'Enter'].map((key) => shortcut(key, 'ctrl'))).when(
      () => draft.current.focused,
    ),
  ],
]).when(ready)
