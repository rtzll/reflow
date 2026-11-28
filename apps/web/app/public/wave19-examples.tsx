import {
  Button,
  Field,
  KeyValueEditor,
  Lightbox,
  TagInput,
  TopNav,
  type KeyValuePair,
  type LightboxItem,
} from '@rtzll/reflow'
import { on, type Handle } from 'remix/component'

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

export function TopNavExample(handle: Handle) {
  let active = 'overview'

  return () => (
    <div
      style={{
        width: 'min(100%, 640px)',
        border: '1px solid var(--rf-border)',
        borderRadius: 'var(--rf-panel-radius)',
        overflow: 'hidden',
      }}
    >
      <TopNav
        brand={<span>Reflow</span>}
        size="compact"
        items={[
          { id: 'overview', label: 'Overview', active: active === 'overview' },
          {
            id: 'guides',
            label: 'Guides',
            active: active === 'guides',
            children: [
              { id: 'forms', label: 'Forms', description: 'Native FormData & reset' },
              { id: 'bundles', label: 'Domain bundles', description: 'Opt-in CSS & subpaths' },
            ],
          },
          { id: 'releases', label: 'Releases', badge: '0.24', active: active === 'releases' },
        ]}
        trailing={
          <Button size="compact" variant="secondary">
            Sign in
          </Button>
        }
        onSelect={(item) => {
          active = item.id
          void handle.update()
        }}
      />
    </div>
  )
}

const sampleFrames: readonly LightboxItem[] = [
  {
    id: 'alpine',
    src: `data:image/svg+xml,${encodeURIComponent(
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 640 400"><rect width="640" height="400" fill="#dce7ff"/><circle cx="490" cy="110" r="46" fill="#6b97ff"/><path d="M0 320 180 150 320 270 430 190 640 330V400H0Z" fill="#324e99"/></svg>',
    )}`,
    alt: 'Alpine ridge diagram',
    caption: 'Surface contrast study at dusk',
    credit: 'Reflow showcase · 1 / 2',
  },
  {
    id: 'studio',
    src: `data:image/svg+xml,${encodeURIComponent(
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 640 400"><rect width="640" height="400" fill="#e6f5ec"/><rect x="110" y="90" width="420" height="220" rx="18" fill="#1b7f4b"/><circle cx="220" cy="200" r="48" fill="#86efac"/></svg>',
    )}`,
    alt: 'Studio palette specimen',
    caption: 'Semantic token balance in light mode',
    credit: 'Reflow showcase · 2 / 2',
  },
]

export function LightboxExample(handle: Handle) {
  let open = false
  let index = 0

  return () => (
    <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
      {sampleFrames.map((frame, i) => (
        <button
          key={frame.id}
          type="button"
          style={{
            padding: 0,
            border: '1px solid var(--rf-border)',
            borderRadius: 'var(--rf-radius)',
            overflow: 'hidden',
            cursor: 'pointer',
            background: 'var(--rf-surface-2)',
          }}
          aria-label={`Open ${frame.alt}`}
          mix={on('click', () => {
            index = i
            open = true
            void handle.update()
          })}
        >
          <img
            src={frame.src}
            alt={frame.alt}
            style={{ width: '140px', height: '88px', display: 'block', objectFit: 'cover' }}
          />
        </button>
      ))}
      <Lightbox
        items={sampleFrames}
        open={open}
        index={index}
        onOpenChange={(next) => {
          open = next
          void handle.update()
        }}
        onIndexChange={(next) => {
          index = next
          void handle.update()
        }}
      />
    </div>
  )
}
