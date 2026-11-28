import {
  Button,
  DonutChart,
  Field,
  NotificationCenter,
  OtpInput,
  PasswordInput,
  Stepper,
  type NotificationItem,
} from '@rtzll/reflow'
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

const initialInbox: readonly NotificationItem[] = [
  {
    id: 'n1',
    title: 'API key rotated in production',
    description: 'Mina Ortiz rotated deploy-bot-prod (rf_live_••••9f2c).',
    timestamp: '2026-11-28T16:40:00Z',
    read: false,
    tone: 'warning',
    category: 'Security',
    actor: 'Mina Ortiz',
  },
  {
    id: 'n2',
    title: 'PR #485 ready to merge',
    description: 'All 14 checks passed on domain subpath exports.',
    timestamp: '2026-11-28T15:15:00Z',
    read: false,
    tone: 'success',
    category: 'Review',
    actor: 'Iris Chen',
  },
  {
    id: 'n3',
    title: 'Cycle 12 burndown updated',
    description: '8 of 10 issues completed with 3 days remaining.',
    timestamp: '2026-11-28T11:00:00Z',
    read: true,
    tone: 'info',
    category: 'Planning',
    actor: 'Leo Park',
  },
]

export function NotificationCenterExample(handle: Handle) {
  let items: NotificationItem[] = [...initialInbox]

  return () => (
    <div style={{ width: 'min(100%, 400px)' }}>
      <NotificationCenter
        variant="inline"
        items={items}
        now="2026-11-28T17:50:00Z"
        onMarkRead={(id, read) => {
          items = items.map((item) => (item.id === id ? { ...item, read } : item))
          void handle.update()
        }}
        onMarkAllRead={() => {
          items = items.map((item) => ({ ...item, read: true }))
          void handle.update()
        }}
        onArchive={(id) => {
          items = items.filter((item) => item.id !== id)
          void handle.update()
        }}
      />
    </div>
  )
}

export function DonutChartExample(handle: Handle) {
  let picked = ''

  return () => (
    <div
      style={{ width: 'min(100%, 420px)', display: 'flex', flexDirection: 'column', gap: '8px' }}
    >
      <DonutChart
        label="Traffic by channel"
        centerLabel="Sessions"
        centerValue="12.4k"
        segments={[
          { id: 'direct', label: 'Direct', value: 5200, tone: 'accent' },
          { id: 'search', label: 'Search', value: 3800, tone: 'info' },
          { id: 'docs', label: 'Docs referral', value: 2200, tone: 'success' },
          { id: 'social', label: 'Social', value: 1200, tone: 'warning' },
        ]}
        onSelectSegment={(segment) => {
          picked = segment.label
          void handle.update()
        }}
      />
      {picked && (
        <span style={{ fontSize: '0.8125rem', color: 'var(--rf-muted)' }}>Selected: {picked}</span>
      )}
    </div>
  )
}
