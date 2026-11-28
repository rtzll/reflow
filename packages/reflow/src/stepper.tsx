import { on, type Handle } from 'remix/component'
import { Icon } from './icon.tsx'
import { classList, type ControlSize } from './systems/styling.ts'

export type StepperStatus = 'complete' | 'current' | 'upcoming' | 'error'

export interface StepperStep {
  id: string
  /** Step heading shown beside or beneath the step marker. */
  label: string
  /** Optional short supporting detail. */
  description?: string
  /** Optional explicit status override; otherwise derived from `activeStep`. */
  status?: StepperStatus
  /** Marks the step as optional. */
  optional?: boolean
  /** Prevents activating this step. */
  disabled?: boolean
}

export interface StepperProps {
  /** Ordered workflow steps. */
  steps: readonly StepperStep[]
  /** Controlled zero-based active step index. */
  activeStep?: number
  /** Initial active step index when uncontrolled. Default `0`. */
  defaultActiveStep?: number
  /** Called when an interactive step is clicked or selected via keyboard. */
  onStepChange?: (index: number, step: StepperStep) => void
  /** Layout direction. Default `'horizontal'`. */
  orientation?: 'horizontal' | 'vertical'
  /** When `true`, upcoming steps ahead of the current step cannot be jumped to directly. Default `false`. */
  linear?: boolean
  /** Accessible name for the step navigation landmark. Default `'Progress'`. */
  label?: string
  /** Controls marker size and spacing. */
  size?: ControlSize
  class?: string
}

function resolveStatus(step: StepperStep, index: number, active: number): StepperStatus {
  if (step.status) return step.status
  if (index < active) return 'complete'
  if (index === active) return 'current'
  return 'upcoming'
}

/**
 * Horizontal or vertical multi-step workflow progress indicator with semantic
 * `<ol>` markup, `aria-current="step"`, and optional keyboard step navigation.
 */
export function Stepper(handle: Handle<StepperProps>) {
  let uncontrolled = handle.props.defaultActiveStep ?? 0

  return () => {
    const props = handle.props
    const orientation = props.orientation ?? 'horizontal'
    const steps = props.steps
    const active = Math.max(
      0,
      Math.min(steps.length - 1, props.activeStep !== undefined ? props.activeStep : uncontrolled),
    )
    const interactive = Boolean(props.onStepChange)

    function canSelect(index: number): boolean {
      const step = steps[index]
      if (!step || step.disabled) return false
      if (props.linear && index > active) return false
      return true
    }

    function activate(index: number) {
      if (!canSelect(index)) return
      if (props.activeStep === undefined) uncontrolled = index
      props.onStepChange?.(index, steps[index]!)
      void handle.update()
    }

    return (
      <nav
        class={classList('rf-stepper', props.class)}
        aria-label={props.label ?? 'Progress'}
        data-orientation={orientation}
        data-size={props.size}
      >
        <ol class="rf-stepper-list">
          {steps.map((step, index) => {
            const status = resolveStatus(step, index, active)
            const selectable = interactive && canSelect(index)
            const isLast = index === steps.length - 1
            const marker = (
              <span class="rf-stepper-marker" aria-hidden="true">
                {status === 'complete' ? (
                  <Icon name="check" size={13} />
                ) : status === 'error' ? (
                  <Icon name="x" size={13} />
                ) : (
                  <span>{index + 1}</span>
                )}
              </span>
            )
            const text = (
              <span class="rf-stepper-copy">
                <span class="rf-stepper-title">
                  <span>{step.label}</span>
                  {step.optional && <span class="rf-stepper-optional">Optional</span>}
                </span>
                {step.description && <span class="rf-stepper-desc">{step.description}</span>}
              </span>
            )

            return (
              <li
                key={step.id}
                class="rf-stepper-item"
                data-status={status}
                data-disabled={step.disabled ? 'true' : undefined}
              >
                <div class="rf-stepper-head">
                  {interactive ? (
                    <button
                      type="button"
                      class="rf-stepper-trigger"
                      aria-current={status === 'current' ? 'step' : undefined}
                      disabled={!selectable}
                      mix={[
                        on('click', () => activate(index)),
                        on('keydown', (event) => {
                          const prevKey = orientation === 'vertical' ? 'ArrowUp' : 'ArrowLeft'
                          const nextKey = orientation === 'vertical' ? 'ArrowDown' : 'ArrowRight'
                          if (
                            event.key !== prevKey &&
                            event.key !== nextKey &&
                            event.key !== 'Home' &&
                            event.key !== 'End'
                          ) {
                            return
                          }
                          event.preventDefault()
                          const buttons = Array.from(
                            event.currentTarget
                              .closest('.rf-stepper-list')!
                              .querySelectorAll<HTMLButtonElement>(
                                '.rf-stepper-trigger:not(:disabled)',
                              ),
                          )
                          const pos = buttons.indexOf(event.currentTarget)
                          if (pos === -1 || buttons.length === 0) return
                          let nextPos = pos
                          if (event.key === nextKey) nextPos = (pos + 1) % buttons.length
                          else if (event.key === prevKey)
                            nextPos = (pos - 1 + buttons.length) % buttons.length
                          else if (event.key === 'Home') nextPos = 0
                          else if (event.key === 'End') nextPos = buttons.length - 1
                          buttons[nextPos]?.focus()
                        }),
                      ]}
                    >
                      {marker}
                      {text}
                    </button>
                  ) : (
                    <div
                      class="rf-stepper-static"
                      aria-current={status === 'current' ? 'step' : undefined}
                    >
                      {marker}
                      {text}
                    </div>
                  )}
                  {!isLast && <span class="rf-stepper-connector" aria-hidden="true" />}
                </div>
              </li>
            )
          })}
        </ol>
      </nav>
    )
  }
}
