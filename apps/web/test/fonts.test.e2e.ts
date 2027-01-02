import { expect } from 'playwright/test'
import { it } from 'remix/test'
import { open, showcaseServer } from './showcase-router.ts'

it('preloads one small Inter file and fetches other characters only when needed', async (t) => {
  const page = await t.serve(showcaseServer)
  const fonts: string[] = []
  page.on('request', (request) => {
    if (request.resourceType() === 'font') fonts.push(new URL(request.url()).pathname)
  })
  await open(page, '/docs', { waitUntil: 'networkidle' })
  const preload = await page.locator('link[rel="preload"][as="font"]').getAttribute('href')
  // One request shows that the stylesheet reuses the preloaded file.
  expect(fonts).toEqual([preload])
  expect(preload).toContain('Inter-core')

  await page.locator('h1').evaluate((heading) => {
    heading.textContent = 'Łódź'
  })
  await expect.poll(() => fonts.length).toBe(2)
  expect(fonts[1]).toContain('Inter-extended')
})
