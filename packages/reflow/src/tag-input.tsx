import { on, ref, type Handle } from 'remix/component'
import { onFormReset } from './behaviors/form-reset.ts'
import { Icon } from './icon.tsx'
import { classList, type ControlSize } from './systems/styling.ts'

export interface TagInputProps {
  /** Controlled array of committed tags. */
  value?: readonly string[]
  /** Initial tags when uncontrolled. */
  defaultValue?: readonly string[]
  /** Called whenever tags are added or removed. */
  onValueChange?: (tags: string[]) => void
  /** Form field name; renders repeated hidden `<input>` entries read via `formData.getAll(name)`. */
  name?: string
  /** Input placeholder when empty. Default `'Add tag…'`. */
  placeholder?: string
  /** Accessible label for the tag input. Default `'Tags'`. */
  label?: string
  /** Maximum number of tags allowed. */
  maxTags?: number
  /** Allows duplicate tag strings when `true`. Default `false`. */
  allowDuplicates?: boolean
  /** Character delimiters that commit a tag on type/paste. Default `[',', ';']`. */
  delimiters?: readonly string[]
  /** Marks the field invalid (`aria-invalid`). */
  invalid?: boolean
  /** Disables editing and chip removal. */
  disabled?: boolean
  /** Controls height and typography scale. */
  size?: ControlSize
  class?: string
}

export function parseTagTokens(raw: string, delimiters: readonly string[] = [',', ';']): string[] {
  const escaped = delimiters.map((d) => d.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('')
  const splitter = new RegExp(`[${escaped}\\r\\n]+`)
  return raw
    .split(splitter)
    .map((part) => part.trim())
    .filter(Boolean)
}

/**
 * Multi-chip freeform tag input with delimiter and paste splitting,
 * backspace-to-pop, max-tag bounds, and repeated native `FormData` values.
 */
export function TagInput(handle: Handle<TagInputProps>) {
  let uncontrolled: string[] = [...(handle.props.defaultValue ?? [])]
  let draft = ''
  let inputEl: HTMLInputElement | null = null

  function currentTags(): string[] {
    return handle.props.value !== undefined ? [...handle.props.value] : uncontrolled
  }

  function commitTags(next: string[]) {
    if (handle.props.value === undefined) uncontrolled = next
    handle.props.onValueChange?.(next)
    void handle.update()
  }

  function addRaw(raw: string) {
    const delimiters = handle.props.delimiters ?? [',', ';']
    const tokens = parseTagTokens(raw, delimiters)
    // The entire edit can arrive before a draft has rendered.
    draft = ''
    if (inputEl) inputEl.value = ''
    if (tokens.length === 0) {
      void handle.update()
      return
    }
    const next = [...currentTags()]
    const max = handle.props.maxTags
    const allowDuplicates = Boolean(handle.props.allowDuplicates)
    for (const token of tokens) {
      if (max !== undefined && next.length >= max) break
      if (
        !allowDuplicates &&
        next.some((existing) => existing.toLowerCase() === token.toLowerCase())
      ) {
        continue
      }
      next.push(token)
    }
    commitTags(next)
  }

  function removeAt(index: number) {
    const next = currentTags().filter((_, idx) => idx !== index)
    commitTags(next)
  }

  const resetMix = onFormReset(() => {
    uncontrolled = [...(handle.props.defaultValue ?? [])]
    draft = ''
    handle.props.onValueChange?.([...uncontrolled])
    void handle.update()
  })

  return () => {
    const props = handle.props
    const tags = currentTags()
    const delimiters = props.delimiters ?? [',', ';']
    const atLimit = props.maxTags !== undefined && tags.length >= props.maxTags

    return (
      <div
        class={classList('rf-tag-input', props.class)}
        data-size={props.size}
        data-invalid={props.invalid ? 'true' : undefined}
        data-disabled={props.disabled ? 'true' : undefined}
        mix={[
          resetMix,
          on('click', (event) => {
            if (props.disabled) return
            if ((event.target as HTMLElement).closest('.rf-tag-remove')) return
            inputEl?.focus()
          }),
        ]}
      >
        {props.name &&
          tags.map((tag, idx) => (
            <input key={`h-${idx}-${tag}`} type="hidden" name={props.name} value={tag} />
          ))}

        {tags.map((tag, index) => (
          <span key={`${index}-${tag}`} class="rf-tag-chip">
            <span class="rf-tag-text">{tag}</span>
            {!props.disabled && (
              <button
                type="button"
                class="rf-tag-remove"
                aria-label={`Remove ${tag}`}
                mix={on('click', () => {
                  removeAt(index)
                  // At the limit the field stays disabled until the removal renders.
                  handle.queueTask(() => inputEl?.focus())
                })}
              >
                <Icon name="x" size={11} />
              </button>
            )}
          </span>
        ))}

        <input
          key="tag-field"
          type="text"
          class="rf-tag-field"
          aria-label={props.label ?? 'Tags'}
          aria-invalid={props.invalid ? 'true' : undefined}
          placeholder={tags.length === 0 ? (props.placeholder ?? 'Add tag…') : ''}
          value={draft}
          disabled={props.disabled || atLimit}
          autocomplete="off"
          mix={[
            ref<HTMLInputElement>((node, signal) => {
              inputEl = node
              signal.addEventListener(
                'abort',
                () => {
                  if (inputEl === node) inputEl = null
                },
                { once: true },
              )
            }),
            on('input', (event) => {
              const raw = event.currentTarget.value
              if (delimiters.some((d) => raw.includes(d))) {
                addRaw(raw)
                return
              }
              draft = raw
              void handle.update()
            }),
            on('paste', (event) => {
              const text = event.clipboardData?.getData('text') ?? ''
              if (delimiters.some((d) => text.includes(d)) || /[\r\n]/.test(text)) {
                event.preventDefault()
                const { value, selectionStart, selectionEnd } = event.currentTarget
                addRaw(
                  value.slice(0, selectionStart ?? value.length) +
                    text +
                    value.slice(selectionEnd ?? value.length),
                )
              }
            }),
            on('keydown', (event) => {
              if (event.key === 'Enter') {
                if (draft.trim()) {
                  event.preventDefault()
                  addRaw(draft)
                }
              } else if (event.key === 'Backspace' && draft === '' && tags.length > 0) {
                event.preventDefault()
                removeAt(tags.length - 1)
              }
            }),
            on('blur', () => {
              if (draft.trim()) addRaw(draft)
            }),
          ]}
        />
      </div>
    )
  }
}
