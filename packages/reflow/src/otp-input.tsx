import { on, ref, type Handle } from 'remix/component'
import { onFormReset } from './behaviors/form-reset.ts'
import { classList, type ControlSize } from './systems/styling.ts'

export type OtpPattern = 'numeric' | 'alphanumeric'

export interface OtpInputProps {
  /** Number of character cells. Default `6`. */
  length?: number
  /** Controlled code value. */
  value?: string
  /** Initial code value when uncontrolled. */
  defaultValue?: string
  /** Called whenever the code changes. */
  onValueChange?: (value: string) => void
  /** Called once all `length` cells are filled. */
  onComplete?: (value: string) => void
  /** Allowed character class. Default `'numeric'`. */
  pattern?: OtpPattern
  /** Masks entered characters like a PIN. Default `false`. */
  mask?: boolean
  /** Renders a subtle visual separator after this 1-based slot index (e.g. `3` for `123 – 456`). */
  separatorAfter?: number
  /** Form field name for native `FormData` submission. */
  name?: string
  /** Accessible group label. Default `'Verification code'`. */
  label?: string
  /** Marks the control invalid (`aria-invalid`). */
  invalid?: boolean
  /** Disables all cells. */
  disabled?: boolean
  /** Browser autofill hint for the first cell. Default `'one-time-code'`. */
  autoComplete?: string
  /** Controls cell dimensions and font scale. */
  size?: ControlSize
  class?: string
}

export function sanitizeOtpValue(raw: string, length: number, pattern: OtpPattern): string {
  const regex = pattern === 'alphanumeric' ? /[^a-zA-Z0-9]/g : /\D/g
  return raw.replace(regex, '').slice(0, Math.max(1, length))
}

/**
 * Multi-cell one-time verification code input with smart paste, keyboard
 * navigation, native `<form>` submission, and form reset support.
 */
export function OtpInput(handle: Handle<OtpInputProps>) {
  const initialLength = Math.max(1, handle.props.length ?? 6)
  const initialPattern = handle.props.pattern ?? 'numeric'
  const initialDefault = sanitizeOtpValue(
    handle.props.defaultValue ?? '',
    initialLength,
    initialPattern,
  )
  let uncontrolled = initialDefault
  const inputs: Array<HTMLInputElement | null> = []

  function currentLength(): number {
    return Math.max(1, Math.min(12, Math.floor(handle.props.length ?? 6)))
  }

  function currentPattern(): OtpPattern {
    return handle.props.pattern ?? 'numeric'
  }

  function currentValue(): string {
    const raw = handle.props.value !== undefined ? handle.props.value : uncontrolled
    return sanitizeOtpValue(raw, currentLength(), currentPattern())
  }

  function commit(nextRaw: string) {
    const length = currentLength()
    const next = sanitizeOtpValue(nextRaw, length, currentPattern())
    const prev = currentValue()
    if (handle.props.value === undefined) uncontrolled = next
    if (next !== prev) {
      handle.props.onValueChange?.(next)
      if (next.length === length) handle.props.onComplete?.(next)
    }
    void handle.update()
  }

  function focusSlot(index: number) {
    const clamped = Math.max(0, Math.min(currentLength() - 1, index))
    inputs[clamped]?.focus()
    inputs[clamped]?.select()
  }

  const resetMix = onFormReset(() => {
    const length = currentLength()
    const next = sanitizeOtpValue(handle.props.defaultValue ?? '', length, currentPattern())
    uncontrolled = next
    handle.props.onValueChange?.(next)
    void handle.update()
  })

  return () => {
    const props = handle.props
    const length = currentLength()
    const pattern = currentPattern()
    const value = currentValue()
    const chars = Array.from({ length }, (_, idx) => value[idx] ?? '')
    const sep =
      props.separatorAfter !== undefined &&
      props.separatorAfter > 0 &&
      props.separatorAfter < length
        ? props.separatorAfter
        : undefined

    function setCharAt(index: number, raw: string) {
      const cleaned = sanitizeOtpValue(raw, length, pattern)
      if (!cleaned) {
        if (raw) return
        const nextChars = [...chars]
        nextChars[index] = ''
        commit(nextChars.join(''))
        return
      }
      if (cleaned.length > 1) {
        // Multi-char paste or autofill into a slot.
        const start = cleaned.length >= length ? 0 : index
        const nextChars = [...chars]
        for (let i = 0; i < cleaned.length && start + i < length; i++) {
          nextChars[start + i] = cleaned[i]!
        }
        commit(nextChars.join(''))
        focusSlot(Math.min(length - 1, start + cleaned.length))
        return
      }
      const nextChars = [...chars]
      nextChars[index] = cleaned[0]!
      commit(nextChars.join(''))
      if (index < length - 1) focusSlot(index + 1)
    }

    return (
      <div
        class={classList('rf-otp-input', props.class)}
        role="group"
        aria-label={props.label ?? 'Verification code'}
        data-size={props.size}
        data-invalid={props.invalid ? 'true' : undefined}
        data-disabled={props.disabled ? 'true' : undefined}
        mix={resetMix}
      >
        {props.name && <input type="hidden" name={props.name} value={value} />}
        {chars.map((char, index) => {
          const slotProps = {
            inputMode: (pattern === 'numeric' ? 'numeric' : 'text') as 'numeric' | 'text',
            autocomplete: index === 0 ? (props.autoComplete ?? 'one-time-code') : 'off',
            spellcheck: false,
            class: 'rf-otp-slot',
            'aria-label': `Digit ${index + 1} of ${length}`,
            'aria-invalid': props.invalid ? ('true' as const) : undefined,
            disabled: props.disabled,
            value: char,
            'data-filled': char ? 'true' : undefined,
            mix: [
              ref<HTMLInputElement>((node, signal) => {
                inputs[index] = node
                signal.addEventListener(
                  'abort',
                  () => {
                    if (inputs[index] === node) inputs[index] = null
                  },
                  { once: true },
                )
              }),
              on<HTMLInputElement, 'focus'>('focus', (event) => {
                event.currentTarget.select()
              }),
              on<HTMLInputElement, 'input'>('input', (event) => {
                const target = event.currentTarget
                // A pointer click may leave the caret alongside the old digit.
                const typed =
                  event instanceof InputEvent &&
                  event.inputType === 'insertText' &&
                  event.data?.length === 1
                setCharAt(index, typed ? event.data! : target.value)
                const expected = currentValue()[index] ?? ''
                if (target.value !== expected) target.value = expected
              }),
              on<HTMLInputElement, 'paste'>('paste', (event) => {
                const pasted = event.clipboardData?.getData('text') ?? ''
                const cleaned = sanitizeOtpValue(pasted, length, pattern)
                event.preventDefault()
                if (cleaned) setCharAt(index, cleaned)
              }),
              on<HTMLInputElement, 'keydown'>('keydown', (event) => {
                if (event.key === 'Backspace') {
                  event.preventDefault()
                  if (chars[index]) {
                    const nextChars = [...chars]
                    nextChars[index] = ''
                    commit(nextChars.join(''))
                  } else if (index > 0) {
                    const nextChars = [...chars]
                    nextChars[index - 1] = ''
                    commit(nextChars.join(''))
                    focusSlot(index - 1)
                  }
                } else if (event.key === 'ArrowLeft') {
                  event.preventDefault()
                  if (index > 0) focusSlot(index - 1)
                } else if (event.key === 'ArrowRight') {
                  event.preventDefault()
                  if (index < length - 1) focusSlot(index + 1)
                } else if (event.key === 'Home') {
                  event.preventDefault()
                  focusSlot(0)
                } else if (event.key === 'End') {
                  event.preventDefault()
                  focusSlot(length - 1)
                }
              }),
            ],
          }
          return (
            <>
              {props.mask ? (
                <input key={index} type="password" {...slotProps} />
              ) : (
                <input key={index} type="text" {...slotProps} />
              )}
              {sep === index + 1 && (
                <span key={`sep-${index}`} class="rf-otp-sep" aria-hidden="true">
                  –
                </span>
              )}
            </>
          )
        })}
      </div>
    )
  }
}
