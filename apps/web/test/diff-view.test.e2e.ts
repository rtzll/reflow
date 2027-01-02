import { expect, type Page } from 'playwright/test'
import { it } from 'remix/test'
import { open, showcaseServer } from './showcase-router.ts'

const figure = (page: Page) => page.locator('.rf-diff-view').first()
const diffType = (page: Page) =>
  figure(page).locator('[data-diff-type]').first().getAttribute('data-diff-type')
/** Removed once `@pierre/diffs` takes over the server-rendered HTML. */
const waiting = (page: Page) => figure(page).locator('pre[data-dehydrated]')

it('leaves a distant server-rendered diff readable and loads its viewer on approach', async (t) => {
  const page = await t.serve(showcaseServer)
  await page.setViewportSize({ width: 1280, height: 800 })
  await open(page, '/')
  await page.waitForLoadState('networkidle')
  await expect(waiting(page)).toHaveCount(1)
  await expect(figure(page).locator('[data-line]').first()).toBeAttached()

  // Stop with the diff still half a viewport below the fold.
  await figure(page).evaluate((node) => {
    window.scrollBy({
      top: node.getBoundingClientRect().top - innerHeight * 1.5,
      behavior: 'instant',
    })
  })
  await expect(waiting(page)).toHaveCount(0)
  expect(await figure(page).evaluate((node) => node.getBoundingClientRect().top)).toBeGreaterThan(
    800,
  )
})

it('redraws a distant diff when its view changes before the viewer loads', async (t) => {
  const page = await t.serve(showcaseServer)
  await page.setViewportSize({ width: 1280, height: 800 })
  await open(page, '/')
  await page.waitForLoadState('networkidle')
  await expect(waiting(page)).toHaveCount(1)
  expect(await diffType(page)).toBe('single')

  await figure(page)
    .locator('input[value="split"]')
    .evaluate((input: HTMLInputElement) => input.click())
  await expect(figure(page)).toHaveAttribute('data-view', 'split')
  await expect.poll(() => diffType(page)).toBe('split')
  await expect(figure(page).locator('[data-line-type="change-addition"]').first()).toBeAttached()
})
