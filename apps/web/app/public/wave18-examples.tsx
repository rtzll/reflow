import { Button, Field, OtpInput, PasswordInput, Stepper } from '@rtzll/reflow'
import { on, type Handle } from 'remix/component'

export function OtpInputExample(handle: Handle) {
  let code = '482'
  let verified = ''

  return () => (
    <div
      style={{ display: 'flex', flexDirection: 'column', gap: '10px', alignItems: 'flex-start' }}
    >
      <OtpInput
        length={6}
        separatorAfter={3}
        value={code}
        onValueChange={(next) => {
          code = next
          verified = ''
          void handle.update()
        }}
        onComplete={(full) => {
          verified = full
          void handle.update()
        }}
      />
      <span style={{ fontSize: '0.8125rem', color: 'var(--rf-muted)' }}>
        {verified ? `Verified code ${verified}` : `Entered: ${code || '—'} (${code.length}/6)`}
      </span>
    </div>
  )
}

export function PasswordInputExample(handle: Handle) {
  let password = ''

  return () => (
    <div style={{ width: 'min(100%, 340px)' }}>
      <Field label="New password" description="Use 12+ characters with mixed case and symbols.">
        <PasswordInput
          name="password"
          autoComplete="new-password"
          placeholder="Create a strong password…"
          showStrength
          value={password}
          onValueChange={(next) => {
            password = next
            void handle.update()
          }}
        />
      </Field>
    </div>
  )
}

const onboardingSteps = [
  { id: 'account', label: 'Account', description: 'Email and password' },
  { id: 'verify', label: 'Verify', description: '6-digit code' },
  { id: 'workspace', label: 'Workspace', description: 'Team and region', optional: true },
  { id: 'launch', label: 'Launch', description: 'Review & deploy' },
] as const

export function StepperExample(handle: Handle) {
  let active = 1

  return () => (
    <div
      style={{ width: 'min(100%, 600px)', display: 'flex', flexDirection: 'column', gap: '14px' }}
    >
      <Stepper
        label="Workspace setup"
        steps={onboardingSteps}
        activeStep={active}
        onStepChange={(index) => {
          active = index
          void handle.update()
        }}
      />
      <div style={{ display: 'flex', gap: '8px' }}>
        <Button
          size="compact"
          variant="secondary"
          disabled={active === 0}
          mix={on('click', () => {
            active = Math.max(0, active - 1)
            void handle.update()
          })}
        >
          Back
        </Button>
        <Button
          size="compact"
          disabled={active === onboardingSteps.length - 1}
          mix={on('click', () => {
            active = Math.min(onboardingSteps.length - 1, active + 1)
            void handle.update()
          })}
        >
          Continue
        </Button>
      </div>
    </div>
  )
}
