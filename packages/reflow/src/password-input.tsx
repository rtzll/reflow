import { on, type Handle } from 'remix/component'
import { onFormReset } from './behaviors/form-reset.ts'
import { Icon } from './icon.tsx'
import { classList, type ControlSize } from './systems/styling.ts'

export interface PasswordStrength {
  /** Strength tier from `0` (empty) to `4` (strong). */
  score: 0 | 1 | 2 | 3 | 4
  /** Human-readable strength description. */
  label: string
}

export interface PasswordInputProps {
  /** Controlled password value. */
  value?: string
  /** Initial password value when uncontrolled. */
  defaultValue?: string
  /** Called whenever the password value changes. */
  onValueChange?: (value: string) => void
  /** Form field name for native `FormData` submission. */
  name?: string
  /** Input element id (pairs with `<Field>`). */
  id?: string
  /** Placeholder text. */
  placeholder?: string
  /** Browser autofill hint (e.g. `'current-password'` or `'new-password'`). Default `'current-password'`. */
  autoComplete?: string
  /** Controlled visibility state. */
  revealed?: boolean
  /** Initial visibility state when uncontrolled. Default `false`. */
  defaultRevealed?: boolean
  /** Called when the user toggles visibility. */
  onRevealChange?: (revealed: boolean) => void
  /** Renders a 4-segment password strength indicator below the field. Default `false`. */
  showStrength?: boolean
  /** Custom strength evaluator overriding `evaluatePasswordStrength`. */
  evaluateStrength?: (value: string) => PasswordStrength
  /** Accessible label when used without a surrounding `<Field>`. */
  label?: string
  /** Marks the field required. */
  required?: boolean
  /** Marks the field invalid (`aria-invalid`). */
  invalid?: boolean
  /** Disables the input and reveal toggle. */
  disabled?: boolean
  /** Makes the input read-only. */
  readOnly?: boolean
  /** Controls height and typography scale. */
  size?: ControlSize
  class?: string
}

export function evaluatePasswordStrength(value: string): PasswordStrength {
  if (!value) return { score: 0, label: 'Enter a password' }
  let points = 0
  if (value.length >= 8) points++
  if (value.length >= 12) points++
  if (/[a-z]/.test(value) && /[A-Z]/.test(value)) points++
  if (/\d/.test(value)) points++
  if (/[^a-zA-Z0-9]/.test(value)) points++

  if (value.length < 6 || points <= 1) return { score: 1, label: 'Weak' }
  if (points === 2) return { score: 2, label: 'Fair' }
  if (points === 3 || points === 4) return { score: 3, label: 'Good' }
  return { score: 4, label: 'Strong' }
}

/**
 * Password field built on a native `<input>` with an accessible reveal toggle,
 * form reset support, and an optional 4-segment strength meter.
 */
export function PasswordInput(handle: Handle<PasswordInputProps>) {
  let uncontrolledValue = handle.props.defaultValue ?? ''
  let uncontrolledRevealed = Boolean(handle.props.defaultRevealed)

  const resetMix = onFormReset(() => {
    uncontrolledValue = handle.props.defaultValue ?? ''
    uncontrolledRevealed = Boolean(handle.props.defaultRevealed)
    handle.props.onValueChange?.(uncontrolledValue)
    void handle.update()
  })

  return () => {
    const props = handle.props
    const value = props.value !== undefined ? props.value : uncontrolledValue
    const revealed = props.revealed !== undefined ? props.revealed : uncontrolledRevealed
    const strength = props.showStrength
      ? (props.evaluateStrength ?? evaluatePasswordStrength)(value)
      : undefined
    const strengthId = props.showStrength ? `${handle.id}-strength` : undefined

    function toggleReveal() {
      if (props.disabled) return
      const next = !revealed
      if (props.revealed === undefined) uncontrolledRevealed = next
      props.onRevealChange?.(next)
      void handle.update()
    }

    return (
      <div
        class={classList('rf-password-input', props.class)}
        data-size={props.size}
        data-invalid={props.invalid ? 'true' : undefined}
        data-disabled={props.disabled ? 'true' : undefined}
      >
        <div class="rf-password-field">
          {(() => {
            const commonProps = {
              id: props.id,
              name: props.name,
              class: 'rf-input rf-password-control',
              'data-slot': 'input',
              'data-size': props.size,
              value,
              placeholder: props.placeholder,
              autocomplete: props.autoComplete ?? 'current-password',
              required: props.required,
              disabled: props.disabled,
              readOnly: props.readOnly,
              'aria-label': props.label,
              'aria-invalid': props.invalid ? ('true' as const) : undefined,
              'aria-describedby': strengthId,
              mix: [
                resetMix,
                on<HTMLInputElement, 'input'>('input', (event) => {
                  const next = event.currentTarget.value
                  if (props.value === undefined) uncontrolledValue = next
                  props.onValueChange?.(next)
                  void handle.update()
                }),
              ],
            }
            return revealed ? (
              <input type="text" {...commonProps} />
            ) : (
              <input type="password" {...commonProps} />
            )
          })()}
          <button
            type="button"
            class="rf-password-toggle"
            aria-pressed={revealed}
            aria-label={revealed ? 'Hide password' : 'Show password'}
            disabled={props.disabled}
            mix={on('click', toggleReveal)}
          >
            <Icon name={revealed ? 'lock' : 'shield'} size={14} />
            <span>{revealed ? 'Hide' : 'Show'}</span>
          </button>
        </div>

        {strength && (
          <div
            id={strengthId}
            class="rf-password-strength"
            data-score={strength.score}
            aria-live="polite"
          >
            <div class="rf-password-bars" aria-hidden="true">
              {[1, 2, 3, 4].map((tier) => (
                <span
                  key={tier}
                  class="rf-password-bar"
                  data-active={strength.score >= tier ? 'true' : undefined}
                />
              ))}
            </div>
            <span class="rf-password-strength-label">{strength.label}</span>
          </div>
        )}
      </div>
    )
  }
}
