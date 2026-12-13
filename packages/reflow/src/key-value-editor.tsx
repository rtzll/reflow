import { on, type Handle } from 'remix/component'
import { onFormReset } from './behaviors/form-reset.ts'
import { Button } from './button.tsx'
import { Icon } from './icon.tsx'
import { classList, type ControlSize } from './systems/styling.ts'

export interface KeyValuePair {
  id: string
  key: string
  value: string
  /** Masks the value input as a password until revealed. */
  masked?: boolean
}

export interface KeyValueEditorProps {
  /** Controlled key-value rows. */
  value?: readonly KeyValuePair[]
  /** Initial rows when uncontrolled. */
  defaultValue?: readonly KeyValuePair[]
  /** Called whenever any row is added, edited, masked, or removed. */
  onValueChange?: (pairs: KeyValuePair[]) => void
  /** Form field name submitting serialized JSON pairs via a hidden input. */
  name?: string
  /** Placeholder for key inputs. Default `'KEY'`. */
  keyPlaceholder?: string
  /** Placeholder for value inputs. Default `'value'`. */
  valuePlaceholder?: string
  /** Label on the add-row button. Default `'Add variable'`. */
  addLabel?: string
  /** Shows per-row mask/reveal toggles for secret values. Default `true`. */
  allowMaskToggle?: boolean
  /** Parses multi-line `.env` (`KEY=value`) pastes into rows automatically. Default `true`. */
  allowEnvPaste?: boolean
  /** Highlights duplicate keys in the list. Default `true`. */
  duplicateWarning?: boolean
  /** Accessible label for the editor region. Default `'Key-value pairs'`. */
  label?: string
  /** Disables editing and row actions. */
  disabled?: boolean
  /** Makes rows read-only while allowing copy/selection. */
  readOnly?: boolean
  /** Controls row height and typography scale. */
  size?: ControlSize
  class?: string
}

export function parseEnvText(raw: string): KeyValuePair[] {
  const out: KeyValuePair[] = []
  let seq = 0
  for (const rawLine of raw.split(/\r?\n/)) {
    const line = rawLine.trim()
    if (!line || line.startsWith('#')) continue
    const cleaned = line.startsWith('export ') ? line.slice(7).trim() : line
    const eq = cleaned.indexOf('=')
    if (eq < 1) continue
    const key = cleaned.slice(0, eq).trim()
    let val = cleaned.slice(eq + 1).trim()
    if (
      val.length >= 2 &&
      ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'")))
    ) {
      val = val.slice(1, -1)
    }
    if (!key) continue
    out.push({ id: `env-${++seq}-${key}`, key, value: val })
  }
  return out
}

/**
 * Editable key-value row list for environment variables, HTTP headers, and
 * webhook metadata with `.env` multi-line paste, per-row secret masking,
 * duplicate key detection, and native form reset.
 */
export function KeyValueEditor(handle: Handle<KeyValueEditorProps>) {
  let seq = 1
  const clone = (items?: readonly KeyValuePair[]) => items?.map((item) => ({ ...item })) ?? []
  let uncontrolled: KeyValuePair[] = clone(handle.props.defaultValue)

  function current(): KeyValuePair[] {
    return handle.props.value !== undefined ? clone(handle.props.value) : uncontrolled
  }

  function commit(next: KeyValuePair[]) {
    if (handle.props.value === undefined) uncontrolled = next
    handle.props.onValueChange?.(next)
    void handle.update()
  }

  const resetMix = onFormReset(() => {
    const next = clone(handle.props.defaultValue)
    uncontrolled = next
    handle.props.onValueChange?.(next)
    void handle.update()
  })

  return () => {
    const props = handle.props
    const pairs = current()
    const allowMask = props.allowMaskToggle ?? true
    const allowPaste = props.allowEnvPaste ?? true
    const warnDupes = props.duplicateWarning ?? true
    const locked = Boolean(props.disabled || props.readOnly)

    const ids = new Set<string>()
    const counts = new Map<string, number>()
    for (const pair of pairs) {
      ids.add(pair.id)
      const k = pair.key.trim()
      if (k) counts.set(k, (counts.get(k) ?? 0) + 1)
    }

    function nextRowId() {
      do {
        seq++
      } while (ids.has(`kv-${seq}`))
      return `kv-${seq}`
    }

    function updateRow(id: string, patch: Partial<KeyValuePair>) {
      commit(pairs.map((row) => (row.id === id ? { ...row, ...patch } : row)))
    }

    function editField(id: string, field: 'key' | 'value', input: HTMLInputElement) {
      updateRow(id, { [field]: input.value })
      if (props.value === undefined) return
      // Rejected edits leave the rendered prop unchanged, so reconcile the native input too.
      handle.queueTask(() => {
        const row = handle.props.value?.find((pair) => pair.id === id)
        if (row && input.value !== row[field]) input.value = row[field]
      })
    }

    function addRow() {
      commit([...pairs, { id: nextRowId(), key: '', value: '' }])
    }

    function removeRow(id: string) {
      commit(pairs.filter((row) => row.id !== id))
    }

    return (
      <section
        class={classList('rf-kv-editor', props.class)}
        aria-label={props.label ?? 'Key-value pairs'}
        data-size={props.size}
        data-disabled={props.disabled ? 'true' : undefined}
        mix={resetMix}
      >
        {props.name && (
          <input
            type="hidden"
            name={props.name}
            value={JSON.stringify(
              pairs
                .filter((pair) => pair.key.trim() !== '')
                .map(({ key, value }) => ({ key: key.trim(), value })),
            )}
          />
        )}

        <div class="rf-kv-rows">
          {pairs.map((pair, index) => {
            const trimmedKey = pair.key.trim()
            const isDuplicate = warnDupes && trimmedKey !== '' && (counts.get(trimmedKey) ?? 0) > 1
            const valProps = {
              class: 'rf-input rf-kv-value',
              'data-size': props.size,
              'aria-label': `Value ${index + 1}`,
              placeholder: props.valuePlaceholder ?? 'value',
              value: pair.value,
              disabled: props.disabled,
              readOnly: props.readOnly,
              autocomplete: 'off',
              mix: on<HTMLInputElement, 'input'>('input', (event) => {
                editField(pair.id, 'value', event.currentTarget)
              }),
            }

            return (
              <div
                key={pair.id}
                class="rf-kv-row"
                data-duplicate={isDuplicate ? 'true' : undefined}
              >
                <input
                  type="text"
                  class="rf-input rf-kv-key"
                  data-size={props.size}
                  aria-label={`Key ${index + 1}`}
                  aria-invalid={isDuplicate ? 'true' : undefined}
                  placeholder={props.keyPlaceholder ?? 'KEY'}
                  value={pair.key}
                  disabled={props.disabled}
                  readOnly={props.readOnly}
                  autocomplete="off"
                  spellcheck={false}
                  mix={[
                    on<HTMLInputElement, 'input'>('input', (event) => {
                      editField(pair.id, 'key', event.currentTarget)
                    }),
                    on<HTMLInputElement, 'paste'>('paste', (event) => {
                      if (!allowPaste || locked) return
                      const text = event.clipboardData?.getData('text') ?? ''
                      if (!text.includes('=')) return
                      const parsed = parseEnvText(text)
                      if (parsed.length === 0) return
                      event.preventDefault()
                      const stamped = parsed.map((item) => ({ ...item, id: nextRowId() }))
                      const next = [...pairs]
                      const replaceCurrent = !pair.key.trim() && !pair.value.trim()
                      next.splice(index, replaceCurrent ? 1 : 0, ...stamped)
                      commit(next)
                    }),
                  ]}
                />

                {pair.masked ? (
                  <input type="password" {...valProps} />
                ) : (
                  <input type="text" {...valProps} />
                )}

                <div class="rf-kv-row-actions">
                  {allowMask && (
                    <button
                      type="button"
                      class="rf-kv-icon-btn"
                      aria-pressed={Boolean(pair.masked)}
                      aria-label={
                        pair.masked
                          ? `Reveal value for ${trimmedKey || `row ${index + 1}`}`
                          : `Mask value for ${trimmedKey || `row ${index + 1}`}`
                      }
                      title={pair.masked ? 'Reveal value' : 'Mask value'}
                      disabled={props.disabled}
                      mix={on('click', () => updateRow(pair.id, { masked: !pair.masked }))}
                    >
                      <Icon name={pair.masked ? 'shield' : 'lock'} size={14} />
                    </button>
                  )}
                  {!locked && (
                    <button
                      type="button"
                      class="rf-kv-icon-btn"
                      aria-label={`Remove ${trimmedKey || `row ${index + 1}`}`}
                      title="Remove"
                      mix={on('click', () => removeRow(pair.id))}
                    >
                      <Icon name="x" size={14} />
                    </button>
                  )}
                </div>
              </div>
            )
          })}
        </div>

        <div class="rf-kv-footer">
          {!locked && (
            <Button
              type="button"
              variant="secondary"
              size="compact"
              leadingIcon={<Icon name="plus" size={13} />}
              mix={on('click', addRow)}
            >
              {props.addLabel ?? 'Add variable'}
            </Button>
          )}
          {allowPaste && !locked && (
            <span class="rf-kv-hint">
              Tip: paste multi-line KEY=value lines into any key field.
            </span>
          )}
        </div>
      </section>
    )
  }
}
