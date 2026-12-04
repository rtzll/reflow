import { ShortcutSheet } from '@rtzll/reflow'
import { equal, ok } from 'remix/assert'
import { render } from 'remix/component/test'
import { it } from 'remix/test'
import { waitFor } from './browser-helpers.ts'

const sampleShortcuts = [
  { keys: 'j', label: 'Next file', group: 'Review' },
  { keys: 'k', label: 'Previous file', group: 'Review' },
  { keys: ['g', 'p'], label: 'Go to pull requests', group: 'Navigation' },
  { keys: ['g', 'c'], label: 'Go to CI runs', group: 'Navigation' },
]

it('opens on global ? hotkey, filters shortcuts, and ignores ? when typing inside an input', async (t) => {
  const { $, act, cleanup } = render(
    <div>
      <input data-unrelated="" />
      <ShortcutSheet shortcuts={sampleShortcuts} />
    </div>,
  )
  t.after(cleanup)

  // Typing ? inside an input does NOT open the sheet.
  const input = $('[data-unrelated]') as HTMLInputElement
  const dialog = () => document.querySelector<HTMLElement>('.rf-dialog[data-open]')
  await act(() => {
    input.dispatchEvent(new KeyboardEvent('keydown', { key: '?', shiftKey: true, bubbles: true }))
  })
  equal(dialog(), null)

  // Pressing ? outside inputs opens the sheet.
  await act(() => {
    document.dispatchEvent(
      new KeyboardEvent('keydown', { key: '?', shiftKey: true, bubbles: true }),
    )
  })
  await waitFor(() => !!dialog())
  equal(dialog()!.querySelectorAll('.rf-shortcut-sheet-row').length, 4)

  // Filtering narrows the visible rows.
  const search = dialog()!.querySelector('.rf-shortcut-sheet-search input') as HTMLInputElement
  await act(() => {
    search.value = 'pull'
    search.dispatchEvent(new Event('input', { bubbles: true }))
  })
  equal(dialog()!.querySelectorAll('.rf-shortcut-sheet-row').length, 1)
  ok(
    dialog()!.querySelector('.rf-shortcut-sheet-row')?.textContent?.includes('Go to pull requests'),
  )
})
