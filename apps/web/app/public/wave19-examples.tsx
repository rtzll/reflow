import { Field, KeyValueEditor, TagInput, type KeyValuePair } from '@rtzll/reflow'
import type { Handle } from 'remix/component'

export function KeyValueEditorExample(handle: Handle) {
  let pairs: KeyValuePair[] = [
    { id: '1', key: 'PUBLIC_APP_URL', value: 'https://reflow.dev' },
    { id: '2', key: 'API_SIGNING_SECRET', value: 'whsec_7f9c41a8e20b3d55', masked: true },
  ]

  return () => (
    <div style={{ width: 'min(100%, 540px)' }}>
      <KeyValueEditor
        label="Environment variables"
        value={pairs}
        onValueChange={(next) => {
          pairs = next
          void handle.update()
        }}
      />
    </div>
  )
}

export function TagInputExample(handle: Handle) {
  let tags = ['remix', 'a11y', 'spring-motion']

  return () => (
    <div style={{ width: 'min(100%, 420px)' }}>
      <Field label="Release topics" description="Press Enter or comma to add; Backspace removes.">
        <TagInput
          name="topics"
          value={tags}
          maxTags={8}
          onValueChange={(next) => {
            tags = next
            void handle.update()
          }}
        />
      </Field>
    </div>
  )
}
