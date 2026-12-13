import { KeyValueEditor, TagInput, parseEnvText, parseTagTokens } from '@rtzll/reflow'
import { createRoot } from 'remix/component'
import { deepEqual, equal } from 'remix/assert'
import { it } from 'remix/test'

function mount(node: JSX.Element) {
  const container = document.createElement('div')
  document.body.append(container)
  const root = createRoot(container)
  root.render(node)
  return {
    container,
    cleanup() {
      root.dispose()
      container.remove()
    },
  }
}

it('KeyValueEditor parses multi-line .env pastes, toggles masking, and submits FormData', async () => {
  const parsed = parseEnvText('# comment\nexport API_KEY="secret-1"\nPORT=3000\n')
  equal(parsed.length, 2)
  equal(parsed[0]!.key, 'API_KEY')
  equal(parsed[0]!.value, 'secret-1')

  const { container, cleanup } = mount(
    <form>
      <KeyValueEditor name="env" defaultValue={[{ id: '1', key: '', value: '' }]} />
    </form>,
  )
  try {
    const form = container.querySelector('form')!
    const keyInput = container.querySelector<HTMLInputElement>('.rf-kv-key')!
    const paste = new DataTransfer()
    paste.setData('text', 'FOO=bar\nSECRET="top-secret"')
    keyInput.dispatchEvent(
      new ClipboardEvent('paste', { bubbles: true, cancelable: true, clipboardData: paste }),
    )
    await Promise.resolve()

    const rows = container.querySelectorAll('.rf-kv-row')
    equal(rows.length, 2)
    deepEqual(JSON.parse(String(new FormData(form).get('env'))), [
      { key: 'FOO', value: 'bar' },
      { key: 'SECRET', value: 'top-secret' },
    ])

    // Toggle secret masking on second row.
    const maskBtn = rows[1]!.querySelector<HTMLButtonElement>('button[aria-pressed]')!
    maskBtn.click()
    await Promise.resolve()
    equal(rows[1]!.querySelector<HTMLInputElement>('.rf-kv-value')!.type, 'password')

    // Reset restores initial empty row.
    form.reset()
    await Promise.resolve()
    await Promise.resolve()
    equal(container.querySelectorAll('.rf-kv-row').length, 1)
  } finally {
    cleanup()
  }
})

it('keeps new and pasted rows independent of supplied key-value IDs', async (t) => {
  let ids: string[] = []
  const { container, cleanup } = mount(
    <KeyValueEditor
      onValueChange={(rows) => {
        ids = rows.map((row) => row.id)
      }}
      defaultValue={[
        { id: 'kv-2', key: 'REGION', value: 'west' },
        { id: 'kv-4', key: 'MODE', value: 'dev' },
      ]}
    />,
  )
  t.after(cleanup)
  container.querySelector<HTMLButtonElement>('.rf-kv-footer button')!.click()
  await Promise.resolve()
  equal(new Set(ids).size, 3)
  const field = container.querySelector<HTMLInputElement>('[aria-label="Key 3"]')!
  const paste = new DataTransfer()
  paste.setData('text', 'A=1\nB=2')
  field.dispatchEvent(
    new ClipboardEvent('paste', { bubbles: true, cancelable: true, clipboardData: paste }),
  )
  await Promise.resolve()
  const rows = container.querySelectorAll('.rf-kv-row')
  equal(rows.length, 4)
  equal(new Set(ids).size, 4)
  rows[3]!.querySelector<HTMLButtonElement>('[title=Remove]')!.click()
  await Promise.resolve()
  deepEqual(
    Array.from(container.querySelectorAll<HTMLInputElement>('.rf-kv-key'), (node) => node.value),
    ['REGION', 'MODE', 'A'],
  )
})

it('keeps controlled key and value inputs in sync with submitted pairs after rejected edits', async (t) => {
  const { container, cleanup } = mount(
    <form>
      <KeyValueEditor name="env" value={[{ id: '1', key: 'REGION', value: 'west' }]} />
    </form>,
  )
  t.after(cleanup)
  const key = container.querySelector<HTMLInputElement>('.rf-kv-key')!
  const value = container.querySelector<HTMLInputElement>('.rf-kv-value')!
  for (const field of [key, value]) {
    field.value = 'ignored'
    field.dispatchEvent(new Event('input', { bubbles: true }))
    await Promise.resolve()
  }
  equal(key.value, 'REGION')
  equal(value.value, 'west')
  const data = new FormData(container.querySelector('form')!)
  deepEqual(JSON.parse(String(data.get('env'))), [{ key: key.value, value: value.value }])
})

it('clears the tag field after typing a delimiter or committing before the next render', async (t) => {
  const { container, cleanup } = mount(
    <form>
      <TagInput name="topics" />
    </form>,
  )
  t.after(cleanup)
  const field = container.querySelector<HTMLInputElement>('.rf-tag-field')!
  field.focus()
  for (const raw of [',', 'ui,', 'UI;', 'react']) {
    field.value = raw
    field.dispatchEvent(new Event('input', { bubbles: true }))
    if (raw === 'react')
      field.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }))
    await Promise.resolve()
    equal(field.value, '')
    equal(document.activeElement, field)
  }
  deepEqual(new FormData(container.querySelector('form')!).getAll('topics'), ['ui', 'react'])
})

it('inserts pasted tags at the current selection and preserves text on both sides', async (t) => {
  const { container, cleanup } = mount(
    <form>
      <TagInput name="topics" />
    </form>,
  )
  t.after(cleanup)
  const field = container.querySelector<HTMLInputElement>('.rf-tag-field')!
  field.focus()
  field.value = 'preOLDfix'
  field.dispatchEvent(new Event('input', { bubbles: true }))
  await Promise.resolve()
  field.setSelectionRange(3, 6)
  const paste = new DataTransfer()
  paste.setData('text', 'view,mid,suf')
  field.dispatchEvent(
    new ClipboardEvent('paste', { bubbles: true, cancelable: true, clipboardData: paste }),
  )
  await Promise.resolve()
  deepEqual(new FormData(container.querySelector('form')!).getAll('topics'), [
    'preview',
    'mid',
    'suffix',
  ])
  equal(field.value, '')
})

it('returns focus to the tag field when removing the last tag at the limit', async (t) => {
  const { container, cleanup } = mount(<TagInput defaultValue={['ui']} maxTags={1} />)
  t.after(cleanup)
  const field = () => container.querySelector<HTMLInputElement>('.rf-tag-field')!
  equal(field().disabled, true)
  const remove = container.querySelector<HTMLButtonElement>('.rf-tag-remove')!
  remove.focus()
  remove.click()
  await Promise.resolve()
  equal(field().disabled, false)
  equal(document.activeElement, field())
})

it('TagInput commits tags via Enter and paste, pops with Backspace, and submits FormData', async () => {
  deepEqual(parseTagTokens('remix, ui; motion\nforms'), ['remix', 'ui', 'motion', 'forms'])
  const { container, cleanup } = mount(
    <form>
      <TagInput name="topics" defaultValue={['remix']} maxTags={4} />
    </form>,
  )
  try {
    const form = container.querySelector('form')!
    const input = container.querySelector<HTMLInputElement>('.rf-tag-field')!
    deepEqual(new FormData(form).getAll('topics'), ['remix'])

    input.value = 'reflow'
    input.dispatchEvent(new Event('input', { bubbles: true }))
    input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }))
    await Promise.resolve()
    deepEqual(new FormData(form).getAll('topics'), ['remix', 'reflow'])

    // Paste multiple tags (ignoring case-insensitive duplicates and capping at maxTags=4).
    const paste = new DataTransfer()
    paste.setData('text', 'REMIX, a11y, css, extra')
    input.dispatchEvent(
      new ClipboardEvent('paste', { bubbles: true, cancelable: true, clipboardData: paste }),
    )
    await Promise.resolve()
    deepEqual(new FormData(form).getAll('topics'), ['remix', 'reflow', 'a11y', 'css'])

    // Backspace pops last tag.
    input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Backspace', bubbles: true }))
    await Promise.resolve()
    deepEqual(new FormData(form).getAll('topics'), ['remix', 'reflow', 'a11y'])

    // Reset restores defaultValue.
    form.reset()
    await Promise.resolve()
    await Promise.resolve()
    deepEqual(new FormData(form).getAll('topics'), ['remix'])
  } finally {
    cleanup()
  }
})
