import { expect } from 'playwright/test'
import { it } from 'remix/test'
import reflowPackage from '../../../packages/reflow/package.json' with { type: 'json' }
import { open, showcaseServer } from './showcase-router.ts'

it('extends only the current file’s selected lines on Shift+click', async (t) => {
  const page = await t.serve(showcaseServer)
  await open(page, '/apps/repo')
  const lines = page.locator('.rf-code-browser-ln')
  const selected = page.locator('.rf-code-browser-ln[aria-pressed="true"]')
  await lines.nth(6).click({ modifiers: ['Shift'] })
  await expect(selected).toHaveText(['7', '8', '9', '10'])
  await lines.nth(4).click()
  await page.getByRole('treeitem', { name: 'merge-queue.tsx' }).click()
  await expect(selected).toHaveCount(0)
  await lines.nth(1).click({ modifiers: ['Shift'] })
  await expect(selected).toHaveText(['2'])
})

it('shows the commits counted by the selected heatmap day', async (t) => {
  const page = await t.serve(showcaseServer)
  await open(page, '/apps/repo')
  const history = page.getByRole('tab', { name: /Commits/ })
  await history.click()
  await expect(history).toHaveText('Commits (120)')
  const cells = page.locator('.rf-activity-heatmap-cell')
  for (const cell of [cells.first(), cells.last()]) {
    const [count, , , date] = (await cell.locator('title').textContent())!.split(' ')
    await cell.click()
    await expect(history).toHaveText(`Commits (${count})`)
    const rows = page.locator('.repo-commit-meta')
    await expect(rows).toHaveCount(Number(count))
    for (const row of await rows.all()) await expect(row).toContainText(date!)
  }
})

it('keeps the merge train moving when entries are removed manually', async (t) => {
  const page = await t.serve(showcaseServer)
  await open(page, '/apps/repo')
  await page.getByRole('tab', { name: /Merge queue/ }).click()
  const entries = page.locator('.rf-merge-queue-item')
  await page.getByRole('button', { name: 'Remove #485 from queue' }).click()
  await expect(entries.nth(1)).toHaveAttribute('data-status', 'testing')
  await page.getByRole('button', { name: 'Remove #482 from queue' }).click()
  await expect(entries.first()).toHaveAttribute('data-status', 'merging')
  await page.getByRole('button', { name: 'Advance train' }).click()
  await expect(entries).toHaveCount(1)
  await expect(entries.first()).toContainText('#491')
})

it('browses files in CodeBrowser, advances MergeQueue, and cherry-picks virtualized commits', async (t) => {
  const page = await t.serve(showcaseServer)
  await open(page, '/apps/repo')

  const releaseTag = `v${reflowPackage.version}`
  await expect(page.getByRole('heading', { name: 'rtzll / reflow' })).toBeVisible()
  await expect(page.locator('.repo-title-row').getByText(releaseTag, { exact: true })).toBeVisible()
  await expect(page.getByRole('button', { name: `Copy ${releaseTag}` })).toBeVisible()
  await expect(page.getByRole('group', { name: 'Repository languages' })).toBeVisible()
  await expect(page.getByRole('region', { name: 'Notifications' })).toHaveCount(1)

  // Switch file via Tree and verify CodeBrowser updates.
  await page.getByRole('treeitem', { name: 'merge-queue.tsx' }).click()
  await expect(page.getByText('packages/reflow/src/merge-queue.tsx')).toBeVisible()

  // Switch to Merge queue via chord `g m` (or tab click) and advance the train.
  await page.getByRole('tab', { name: /Merge queue/ }).click()
  const release = page.getByRole('region', { name: 'Latest release' })
  await expect(release.getByRole('heading', { name: releaseTag, exact: true })).toBeVisible()
  await expect(release.getByRole('link', { name: 'Release notes and downloads' })).toHaveAttribute(
    'href',
    `https://github.com/rtzll/reflow/releases/tag/${releaseTag}`,
  )
  await expect(page.getByRole('region', { name: 'Merge queue' })).toBeVisible()
  await page.getByRole('button', { name: 'Advance train' }).click()
  await expect(page.getByRole('tab', { name: 'Merge queue (3)' })).toBeVisible()

  // Toggle a reaction on the release card.
  const thumbs = page.getByRole('button', { name: /Thumbs up/ })
  await thumbs.click()
  await expect(thumbs).toHaveAttribute('aria-pressed', 'true')

  // Open Commits tab, filter, select commits, and cherry-pick via FloatingActionBar.
  await page.getByRole('tab', { name: /Commits/ }).click()
  await expect(page.getByRole('region', { name: '12-week commit cadence' })).toBeVisible()
  const first = page.getByRole('checkbox', { name: /Select commit/ }).first()
  await first.check()
  const bar = page.getByRole('toolbar', { name: 'Selected commit actions' })
  await expect(bar).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(bar).toHaveCount(0)
  await expect(first).not.toBeChecked()
  await first.check()
  await bar.getByRole('button', { name: 'Cherry-pick to release' }).click()
  await expect(bar).toHaveCount(0)

  // Open ShortcutSheet via button.
  await page.getByRole('button', { name: /Shortcuts/ }).click()
  await expect(page.getByRole('dialog', { name: 'Keyboard shortcuts' })).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(page.getByRole('dialog', { name: 'Keyboard shortcuts' })).toBeHidden()
})

it('allows access to collapsed desktop panes in the stacked mobile layout', async (t) => {
  const page = await t.serve(showcaseServer)
  await open(page, '/apps/repo')
  const files = page.locator('.repo-resizable [data-pane="files"]')
  await page.getByRole('separator', { name: /Files \/ Code viewer/ }).press('Enter')
  await expect(files).toHaveAttribute('inert', '')
  await page.setViewportSize({ width: 390, height: 844 })
  await expect(files).not.toHaveAttribute('inert', '')
  await files.getByRole('treeitem', { name: 'merge-queue.tsx' }).click()
  await expect(page.locator('.rf-code-browser-filename')).toContainText('merge-queue.tsx')
  await page.setViewportSize({ width: 1280, height: 900 })
  await expect(files).toHaveAttribute('inert', '')
})

it('renders Repository Hub cleanly on a narrow mobile viewport without overflow', async (t) => {
  const page = await t.serve(showcaseServer)
  await page.setViewportSize({ width: 390, height: 844 })
  await open(page, '/apps/repo')
  await expect(page.getByRole('heading', { name: 'rtzll / reflow' })).toBeVisible()
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390)
})
