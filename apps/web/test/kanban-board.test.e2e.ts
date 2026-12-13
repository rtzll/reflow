import { expect } from 'playwright/test'
import { it } from 'remix/test'
import { open, showcaseServer } from './showcase-router.ts'

it('keeps focus with a card across consecutive keyboard moves', async (t) => {
  const page = await t.serve(showcaseServer)
  await open(page, '/docs/kanban-board')
  const board = page.locator('#playground .rf-kanban-board')
  const card = board.getByRole('listitem').filter({ hasText: 'ENG-412' })
  await card.press('Alt+ArrowRight')
  await expect(board.locator('[data-kanban-col="in-progress"]')).toContainText('ENG-412')
  await expect(card).toBeFocused()
  await board.getByRole('button', { name: 'Collapse Done column' }).click()
  await card.press('Alt+ArrowRight')
  await expect(board.getByRole('button', { name: 'Expand Done column (2)' })).toBeFocused()
})
