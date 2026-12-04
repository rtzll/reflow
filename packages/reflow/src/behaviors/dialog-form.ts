import { on } from 'remix/component'

/** Preserve dialog-form submission on Remix UI's ordinary DOM surface. */
export function dialogForm(close: () => void) {
  return on<HTMLElement, 'submit'>('submit', (event) => {
    const form = event.target
    if (event.defaultPrevented || !(form instanceof HTMLFormElement)) return
    const method = event.submitter?.getAttribute('formmethod') ?? form.getAttribute('method')
    if (method?.toLowerCase() !== 'dialog') return
    event.preventDefault()
    close()
  })
}
