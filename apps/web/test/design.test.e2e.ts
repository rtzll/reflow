import { expect } from 'playwright/test'
import { it } from 'remix/test'
import { open, showcaseServer } from './showcase-router.ts'

it('offers standalone application commands from the example directory', async (t) => {
  const page = await t.serve(showcaseServer)
  await open(page, '/apps?theme=dark&shape=pill')
  await page.getByRole('button', { name: 'Create an app' }).click()
  const dialog = page.getByRole('dialog', { name: 'Use this design' })
  await expect(dialog.locator('pre')).toContainText('--template chat --theme dark --shape pill')
  for (const name of ['admin', 'review', 'issues']) {
    await dialog.getByLabel('Template').selectOption(name)
    await expect(dialog.locator('pre')).toContainText(`--template ${name} --theme dark`)
  }
})

it('exports the live appearance to a command, theme and agent prompt', async (t) => {
  const page = await t.serve(showcaseServer)
  await page.context().grantPermissions(['clipboard-read', 'clipboard-write'])
  await open(page, '/docs?accent=%23123456&shape=pill&density=compact&theme=light')
  await page.keyboard.press('t')
  const trigger = page.getByRole('button', { name: 'Use this design' })
  await trigger.click()
  const dialog = page.getByRole('dialog', { name: 'Use this design' })
  await dialog.getByLabel('Template').selectOption('auth')
  await dialog.getByRole('button', { name: 'Copy command' }).click()
  await expect(dialog.getByRole('status')).toHaveText('Copied')
  expect(await page.evaluate(() => navigator.clipboard.readText())).toContain(
    '--template auth --theme dark --accent "#123456" --shape pill --density compact',
  )
  await dialog.getByRole('radio', { name: 'Theme' }).press('Space')
  await expect(dialog.locator('pre')).toContainText('data-theme="dark" data-density="compact"')
  await expect(dialog.locator('pre')).toContainText('--rf-accent: #123456')
  await dialog.getByRole('radio', { name: 'Agent' }).press('Space')
  await expect(dialog.locator('pre')).toContainText('--rf-accent: #123456')
  await page.keyboard.press('Escape')
  await expect(trigger).toBeFocused()
})

it('keeps the mobile drawer usable after a failed clipboard write', async (t) => {
  const page = await t.serve(showcaseServer)
  await page.setViewportSize({ width: 375, height: 720 })
  await open(page, '/docs?accent=violet')
  await page.evaluate(() => Object.defineProperty(navigator, 'clipboard', { value: undefined }))
  await page.locator('.site-mobile > summary').click()
  const trigger = page.locator('.site-mobile').getByRole('button', { name: 'Use this design' })
  await trigger.click()
  const dialog = page.getByRole('dialog', { name: 'Use this design' })
  await dialog.getByRole('button', { name: 'Copy command' }).click()
  await expect(dialog.getByRole('status')).toContainText('Select')
  await expect(dialog.locator('pre')).toContainText('--accent violet')
  expect(await dialog.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true)
  await page.keyboard.press('Escape')
  await expect(trigger).toBeFocused()
})
