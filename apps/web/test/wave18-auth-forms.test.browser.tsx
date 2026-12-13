import { OtpInput, PasswordInput, Stepper, evaluatePasswordStrength } from '@rtzll/reflow'
import { createRoot } from 'remix/component'
import { equal, ok } from 'remix/assert'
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

it('OtpInput handles typing, paste, backspace, FormData submission, and form reset', async () => {
  let latest = ''
  let completed = ''
  const { container, cleanup } = mount(
    <form>
      <OtpInput
        name="code"
        length={6}
        separatorAfter={3}
        defaultValue="12"
        onValueChange={(value) => {
          latest = value
        }}
        onComplete={(value) => {
          completed = value
        }}
      />
    </form>,
  )
  try {
    const form = container.querySelector('form')!
    const slots = container.querySelectorAll<HTMLInputElement>('.rf-otp-slot')
    equal(slots.length, 6)
    equal(slots[0]!.value, '1')
    equal(slots[1]!.value, '2')
    equal(new FormData(form).get('code'), '12')

    // Paste full code with non-numeric noise into slot 0.
    slots[0]!.focus()
    const pasteData = new DataTransfer()
    pasteData.setData('text', '482-915')
    slots[0]!.dispatchEvent(
      new ClipboardEvent('paste', { bubbles: true, cancelable: true, clipboardData: pasteData }),
    )
    await Promise.resolve()
    equal(latest, '482915')
    equal(completed, '482915')
    equal(new FormData(form).get('code'), '482915')

    // Backspace clears the last digit.
    slots[5]!.focus()
    slots[5]!.dispatchEvent(new KeyboardEvent('keydown', { key: 'Backspace', bubbles: true }))
    await Promise.resolve()
    equal(latest, '48291')

    // Form reset restores defaultValue.
    form.reset()
    await Promise.resolve()
    await Promise.resolve()
    equal(new FormData(form).get('code'), '12')
  } finally {
    cleanup()
  }
})

it('replaces just the active OTP digit and ignores invalid input over an existing code', async (t) => {
  const changes: string[] = []
  const { container, cleanup } = mount(
    <OtpInput defaultValue="123456" onValueChange={(value) => changes.push(value)} />,
  )
  t.after(cleanup)
  const slots = container.querySelectorAll<HTMLInputElement>('.rf-otp-slot')
  const slot = slots[1]!
  slot.focus()
  slot.value = 'x'
  slot.dispatchEvent(new InputEvent('input', { bubbles: true, inputType: 'insertText', data: 'x' }))
  await Promise.resolve()
  equal(slot.value, '2')
  equal(changes.length, 0)
  equal(document.activeElement, slot)

  // A click can collapse the focus selection and put the caret after the digit.
  slot.value = '29'
  slot.dispatchEvent(new InputEvent('input', { bubbles: true, inputType: 'insertText', data: '9' }))
  await Promise.resolve()
  equal(changes.join(), '193456')
  equal(document.activeElement, slots[2])
})

it('keeps partial OTP pastes and Backspace contiguous after clicking past the code', async (t) => {
  let value = '12'
  const { container, cleanup } = mount(
    <OtpInput
      defaultValue={value}
      onValueChange={(next) => {
        value = next
      }}
    />,
  )
  t.after(cleanup)
  const slots = container.querySelectorAll<HTMLInputElement>('.rf-otp-slot')
  const last = slots[5]!
  last.focus()
  const data = new DataTransfer()
  data.setData('text', '3 4')
  last.dispatchEvent(
    new ClipboardEvent('paste', { clipboardData: data, bubbles: true, cancelable: true }),
  )
  await Promise.resolve()
  equal(value, '1234')
  equal(document.activeElement, slots[4])
  last.focus()
  last.dispatchEvent(new KeyboardEvent('keydown', { key: 'Backspace', bubbles: true }))
  await Promise.resolve()
  equal(value, '123')
  equal(document.activeElement, slots[3])
})

it('PasswordInput toggles visibility, evaluates strength, and resets with its form', async () => {
  let revealedState = false
  const { container, cleanup } = mount(
    <form>
      <PasswordInput
        name="secret"
        label="Password"
        showStrength
        onRevealChange={(next) => {
          revealedState = next
        }}
      />
    </form>,
  )
  try {
    const form = container.querySelector('form')!
    const input = container.querySelector<HTMLInputElement>('input[name="secret"]')!
    const toggle = container.querySelector<HTMLButtonElement>('.rf-password-toggle')!

    equal(input.type, 'password')
    equal(toggle.getAttribute('aria-pressed'), 'false')
    toggle.click()
    await Promise.resolve()
    equal(input.type, 'text')
    equal(toggle.getAttribute('aria-pressed'), 'true')
    equal(revealedState, true)

    input.value = 'Reflow!2026Strong'
    input.dispatchEvent(new Event('input', { bubbles: true }))
    await Promise.resolve()
    equal(new FormData(form).get('secret'), 'Reflow!2026Strong')
    equal(container.querySelector('.rf-password-strength')?.getAttribute('data-score'), '4')
    equal(evaluatePasswordStrength('abc').score, 1)
    equal(evaluatePasswordStrength('Reflow!2026Strong').score, 4)

    form.reset()
    await Promise.resolve()
    await Promise.resolve()
    equal(input.type, 'password')
  } finally {
    cleanup()
  }
})

it('Stepper marks aria-current, respects linear mode, and navigates via keyboard', async () => {
  let picked = -1
  const steps = [
    { id: 'one', label: 'Account' },
    { id: 'two', label: 'Verify' },
    { id: 'three', label: 'Launch' },
  ]
  const { container, cleanup } = mount(
    <Stepper
      steps={steps}
      defaultActiveStep={1}
      linear
      onStepChange={(index) => {
        picked = index
      }}
    />,
  )
  try {
    const buttons = container.querySelectorAll<HTMLButtonElement>('.rf-stepper-trigger')
    equal(buttons.length, 3)
    equal(buttons[1]!.getAttribute('aria-current'), 'step')
    ok(!buttons[0]!.disabled, 'Completed step is selectable in linear mode')
    ok(buttons[2]!.disabled, 'Future step is disabled in linear mode')

    buttons[0]!.focus()
    buttons[0]!.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }))
    equal(document.activeElement, buttons[1])

    buttons[0]!.click()
    await Promise.resolve()
    equal(picked, 0)
    equal(buttons[0]!.getAttribute('aria-current'), 'step')
  } finally {
    cleanup()
  }
})
