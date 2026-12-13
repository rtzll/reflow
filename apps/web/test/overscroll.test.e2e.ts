import { expect } from 'playwright/test'
import { it } from 'remix/test'
import { open, showcaseServer } from './showcase-router.ts'

// Scrolling a panel to its end must not carry on into the page behind it:
// on a phone the page would rubber-band or refresh under the open panel.
it('keeps scrolling inside dialogs, menus and panes', async (t) => {
  const page = await t.serve(showcaseServer)
  const contained = (selector: string) =>
    page
      .locator(selector)
      .first()
      .evaluate((node) => getComputedStyle(node).overscrollBehaviorY)

  await open(page, '/docs/resizable')
  await expect.poll(() => contained('main .rf-resizable-pane')).toBe('contain')

  await open(page, '/docs/dialog')
  await page.locator('main').getByRole('button', { name: /open/i }).first().click()
  await expect.poll(() => contained('.rf-dialog[data-open]')).toBe('contain')
})

it('keeps virtual list jumps in view after scrolling to a boundary', async (t) => {
  const page = await t.serve(showcaseServer)
  await open(page, '/docs/virtual-list')
  const list = page.locator('#playground .rf-virtual-list')
  const middle = page.getByRole('button', { name: 'Jump to #500' }).first()
  const row = list.locator('[data-index="499"]')
  // Elastic overscroll can continue moving the viewport after the button sets scrollTop.
  await expect(list).toHaveCSS('overscroll-behavior-y', 'none')
  await middle.click()
  await expect(row).toBeInViewport()
  await list.hover()
  await page.mouse.wheel(0, -18000)
  await expect(list).toHaveJSProperty('scrollTop', 0)
  await middle.click()
  await expect(row).toBeInViewport()
})
