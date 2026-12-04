import { Lightbox, TopNav, type LightboxItem } from '@rtzll/reflow'
import { createRoot } from 'remix/component'
import { equal, ok } from 'remix/assert'
import { it } from 'remix/test'
import { waitFor } from './browser-helpers.ts'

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

it('TopNav marks active items, triggers onSelect, and toggles its mobile menu', async () => {
  let selected = ''
  const { container, cleanup } = mount(
    <TopNav
      brand="Reflow"
      items={[
        { id: 'home', label: 'Home', active: true },
        { id: 'docs', label: 'Docs', badge: 'New' },
      ]}
      onSelect={(item) => {
        selected = item.id
      }}
    />,
  )
  try {
    const active = container.querySelector('[aria-current="page"]')!
    equal(active.textContent, 'Home')

    const docsBtn = Array.from(container.querySelectorAll('.rf-top-nav-link')).find((el) =>
      el.textContent?.includes('Docs'),
    ) as HTMLButtonElement
    docsBtn.click()
    equal(selected, 'docs')

    const mobileToggle = container.querySelector<HTMLButtonElement>('.rf-top-nav-mobile-toggle')!
    equal(mobileToggle.getAttribute('aria-expanded'), 'false')
    mobileToggle.click()
    await Promise.resolve()
    equal(mobileToggle.getAttribute('aria-expanded'), 'true')
    ok(container.querySelector('.rf-top-nav-mobile'))
  } finally {
    cleanup()
  }
})

it('Lightbox navigates slides by keyboard/buttons, toggles zoom, and closes', async () => {
  const frames: LightboxItem[] = [
    { id: 'a', src: 'data:image/svg+xml,<svg/>', alt: 'First frame', caption: 'Caption A' },
    { id: 'b', src: 'data:image/svg+xml,<svg/>', alt: 'Second frame', caption: 'Caption B' },
  ]
  let current = 0
  let closed = false
  const { cleanup } = mount(
    <Lightbox
      items={frames}
      defaultOpen
      onIndexChange={(idx) => {
        current = idx
      }}
      onOpenChange={(open) => {
        if (!open) closed = true
      }}
    />,
  )
  try {
    await waitFor(() => !!document.querySelector('.rf-lightbox[data-open]'))
    const dialog = document.querySelector<HTMLElement>('.rf-lightbox')!
    equal(dialog.querySelector('.rf-lightbox-counter')?.textContent, '1 / 2')

    dialog.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }))
    await Promise.resolve()
    equal(current, 1)
    equal(dialog.querySelector('.rf-lightbox-counter')?.textContent, '2 / 2')

    const zoomBtn = dialog.querySelector<HTMLButtonElement>('button[aria-label="Zoom in"]')!
    zoomBtn.click()
    await Promise.resolve()
    equal(dialog.getAttribute('data-zoomed'), 'true')

    dialog.querySelector<HTMLButtonElement>('button[aria-label="Close media viewer"]')!.click()
    await Promise.resolve()
    equal(closed, true)
    await waitFor(() => !dialog.hasAttribute('data-open'))
  } finally {
    cleanup()
  }
})
