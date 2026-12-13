import { expect } from 'playwright/test'
import { it } from 'remix/test'
import { pauseClock } from './clock.ts'
import { open, showcaseServer } from './showcase-router.ts'

it('creates a timed event, moves and resizes it with the keyboard, and edits its details', async (t) => {
  const page = await t.serve(showcaseServer)
  await page.setViewportSize({ width: 1280, height: 900 })
  await open(page, '/apps/calendar')
  await page.getByRole('button', { name: 'New event' }).click()
  const editor = page.getByRole('dialog')
  await editor.getByLabel('Event title').fill('Field notes')
  await editor.getByLabel('Day', { exact: true }).selectOption('2')
  await editor.getByLabel('Start (UTC)', { exact: true }).fill('11:30')
  await editor.getByLabel('Duration (minutes)').fill('45')
  await editor.getByLabel('Calendar', { exact: true }).selectOption('Focus')
  await editor.getByRole('button', { name: 'Create event' }).click()
  const event = page.getByRole('button', { name: /^Field notes,/ })
  await expect(event).toHaveAccessibleName('Field notes, Wednesday, 11:30–12:15 UTC')
  await expect(event).toBeFocused()
  await page.keyboard.press('ArrowRight')
  await page.keyboard.press('Shift+ArrowDown')
  await expect(event).toHaveAccessibleName('Field notes, Thursday, 11:30–12:30 UTC')
  await expect(event).toBeFocused()
  await page.keyboard.press('Enter')
  await expect(editor.getByLabel('Day', { exact: true })).toHaveValue('3')
  await expect(editor.getByLabel('Duration (minutes)')).toHaveValue('60')
  await editor.getByLabel('Start (UTC)', { exact: true }).fill('23:30')
  // Past midnight it continues into Friday; more than 24 hours is refused.
  await editor.getByLabel('Duration (minutes)').fill('1455')
  await editor.getByRole('button', { name: 'Save changes' }).click()
  await expect(editor.getByLabel('Duration (minutes)')).toHaveJSProperty(
    'validity.rangeOverflow',
    true,
  )
  await editor.getByLabel('Duration (minutes)').fill('60')
  await editor.getByRole('button', { name: 'Save changes' }).click()
  await expect(event).toHaveAccessibleName('Field notes, Thursday, 23:30–Friday, 00:30 UTC')
  await expect(event).toBeFocused()
  await open(page, '/apps/calendar')
  await expect(event).toHaveAccessibleName('Field notes, Thursday, 23:30–Friday, 00:30 UTC')
})

it('restores a typed start between time slots after a keyboard move and reload', async (t) => {
  const page = await t.serve(showcaseServer)
  await open(page, '/apps/calendar')
  await page.getByRole('button', { name: 'New event' }).click()
  const editor = page.getByRole('dialog')
  await editor.getByLabel('Event title').fill('Station pickup')
  await editor.getByLabel('Start (UTC)', { exact: true }).fill('09:07')
  await editor.getByRole('button', { name: 'Create event' }).click()
  const event = page.getByRole('button', { name: /^Station pickup,/ })
  await expect(event).toHaveAccessibleName('Station pickup, Monday, 09:07–10:07 UTC')
  await event.press('ArrowDown')
  await expect(event).toHaveAccessibleName('Station pickup, Monday, 09:22–10:22 UTC')
  await open(page, '/apps/calendar')
  await expect(event).toHaveAccessibleName('Station pickup, Monday, 09:22–10:22 UTC')
})

it('keeps an off-slot event after a resize at the end of the week and a reload', async (t) => {
  const page = await t.serve(showcaseServer)
  await page.setViewportSize({ width: 1280, height: 900 })
  await open(page, '/apps/calendar')
  await page.getByRole('button', { name: 'New event' }).click()
  const editor = page.getByRole('dialog')
  await editor.getByLabel('Event title').fill('Train home')
  await editor.getByLabel('Day', { exact: true }).selectOption('6')
  await editor.getByLabel('Start (UTC)', { exact: true }).fill('22:53')
  await editor.getByRole('button', { name: 'Create event' }).click()
  const event = page.getByRole('button', { name: /^Train home,/ })
  await event.press('Shift+ArrowDown')
  await open(page, '/apps/calendar')
  await expect(event).toHaveAccessibleName('Train home, Sunday, 22:53–23:53 UTC')
})

it('keeps unsaved duration and day span when toggling All day', async (t) => {
  const page = await t.serve(showcaseServer)
  await open(page, '/apps/calendar')
  await page.getByRole('button', { name: 'Edit event' }).click()
  const editor = page.getByRole('dialog')
  const toggle = editor.getByLabel('All day')
  const duration = editor.getByLabel('Duration (minutes)')
  const span = editor.getByLabel('Days', { exact: true })
  await duration.fill('75')
  await toggle.check()
  await span.fill('3')
  await toggle.uncheck()
  await expect(duration).toHaveValue('75')
  await toggle.check()
  await expect(span).toHaveValue('3')
})

it('places overlapping events side by side and previews pointer moves and duration changes', async (t) => {
  const page = await t.serve(showcaseServer)
  await page.setViewportSize({ width: 1280, height: 900 })
  await open(page, '/apps/calendar')
  const research = page.getByRole('button', { name: /^Research synthesis,/ })
  const checkIn = page.getByRole('button', { name: /^Partner check-in,/ })
  const event = page.getByRole('button', { name: /^Weekly kickoff,/ })
  const [first, second, original] = await Promise.all([
    research.boundingBox(),
    checkIn.boundingBox(),
    event.boundingBox(),
  ])
  expect(first!.x + first!.width).toBeLessThanOrEqual(second!.x)
  expect(first!.y + first!.height).toBeGreaterThan(second!.y)
  const board = (await page
    .getByRole('group', { name: 'Timed events', exact: true })
    .boundingBox())!
  const x = original!.x + original!.width / 2
  const y = original!.y + 8
  await page.mouse.move(x, y)
  await page.mouse.down()
  const readout = page.locator('.rf-time-grid-readout')
  await expect(readout).toBeHidden()
  await page.mouse.move(x + board.width / 7, y + board.height / 8, { steps: 5 })
  await expect(readout).toHaveText('Tuesday · 10:00–11:00')
  await expect(readout).toHaveCSS('pointer-events', 'none')
  await expect(event).toHaveAccessibleName('Weekly kickoff, Tuesday, 10:00–11:00 UTC')
  await page.mouse.up()
  await expect(readout).toBeHidden()
  await expect(event).toHaveAttribute('aria-pressed', 'true')
  const moved = (await event.boundingBox())!
  expect(moved.width).toBeLessThan(original!.width / 2)
  const edge = (await event.locator('.rf-time-grid-resize').boundingBox())!
  await page.mouse.move(edge.x + edge.width / 2, edge.y + edge.height / 2)
  await page.mouse.down()
  await page.mouse.move(edge.x + edge.width / 2, edge.y + edge.height / 2 + board.height / 16)
  await expect(readout).toHaveText('Tuesday · 10:00–11:30')
  await page.mouse.up()
  await expect(event).toHaveAccessibleName('Weekly kickoff, Tuesday, 10:00–11:30 UTC')
  expect((await event.boundingBox())!.height).toBeGreaterThan(moved.height)
  const undo = page.getByRole('button', { name: 'Undo', exact: true })
  await undo.focus()
  await page.keyboard.press('Enter')
  await expect(event).toHaveAccessibleName('Weekly kickoff, Tuesday, 10:00–11:00 UTC')
  await expect(event).toBeFocused()
  await expect(undo).toBeHidden()
  await open(page, '/apps/calendar')
  await expect(event).toHaveAccessibleName('Weekly kickoff, Tuesday, 10:00–11:00 UTC')
  await event.press('ArrowLeft')
  await expect(event).toHaveAccessibleName('Weekly kickoff, Monday, 10:00–11:00 UTC')
  await undo.click()
  await expect(event).toHaveAccessibleName('Weekly kickoff, Tuesday, 10:00–11:00 UTC')
  await event.press('Shift+ArrowUp')
  await open(page, '/apps/calendar')
  await expect(event).toHaveAccessibleName('Weekly kickoff, Tuesday, 10:00–10:45 UTC')
})

it('switches days and reschedules a selected event on a narrow screen', async (t) => {
  const page = await t.serve(showcaseServer)
  await page.setViewportSize({ width: 390, height: 844 })
  await open(page, '/apps/calendar')
  const picker = page.getByRole('group', { name: 'Day to display' })
  await picker.getByRole('button', { name: 'Saturday' }).click()
  await expect(page.getByText('No events on Saturday.')).toBeVisible()
  await expect(page.getByRole('button', { name: 'Edit event' })).toBeHidden()
  await picker.getByRole('button', { name: 'Tuesday' }).click()
  await page.getByRole('button', { name: /^Partner check-in,/ }).click()
  await page.getByRole('button', { name: 'Edit event' }).click()
  const editor = page.getByRole('dialog')
  await editor.getByLabel('Day', { exact: true }).selectOption('6')
  await editor.getByLabel('Duration (minutes)').fill('75')
  await editor.getByRole('button', { name: 'Save changes' }).click()
  await expect(picker.getByRole('button', { name: 'Sunday' })).toHaveAttribute(
    'aria-pressed',
    'true',
  )
  await expect(
    page.getByRole('button', { name: 'Partner check-in, Sunday, 10:15–11:30 UTC' }),
  ).toBeVisible()
  await expect(page.getByRole('button', { name: /^Research synthesis,/ })).toBeHidden()
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390)
})

it('limits the hover line to pointer input on the displayed compact day', async (t) => {
  const page = await t.serve(showcaseServer)
  await page.setViewportSize({ width: 390, height: 844 })
  await page.clock.install()
  await open(page, '/apps/calendar')
  await page
    .getByRole('group', { name: 'Day to display' })
    .getByRole('button', { name: 'Saturday' })
    .click()
  const board = page.getByRole('group', { name: 'Timed events', exact: true })
  const rect = (await board.boundingBox())!
  const x = rect.x + rect.width / 2
  const y = rect.y + rect.height / 8 + 4
  const line = board.locator('.rf-time-grid-hover')
  await pauseClock(page)
  await board.dispatchEvent('pointermove', {
    pointerType: 'touch',
    isPrimary: true,
    clientX: x,
    clientY: y,
  })
  await page.clock.runFor(300)
  await expect(line).toHaveCount(0)

  await page.mouse.move(x, y)
  await page.clock.runFor(300)
  await expect(line).toHaveText('10:00')
  const marker = (await line.boundingBox())!
  expect(marker.x).toBeGreaterThanOrEqual(rect.x)
  expect(marker.x + marker.width).toBeLessThanOrEqual(rect.x + rect.width)
  expect(marker.width).toBeGreaterThan(rect.width * 0.9)
  await page.mouse.move(x + 3, y + 2)
  await page.clock.runFor(32)
  expect(await line.allTextContents()).toEqual(['10:00'])
  await page.keyboard.press('Escape')
  await expect(line).toHaveCount(0)
  await expect(page.getByRole('dialog')).toHaveCount(0)
})

it('previews a dragged time range and opens a new event with its day, start, and duration', async (t) => {
  const page = await t.serve(showcaseServer)
  await page.setViewportSize({ width: 1280, height: 900 })
  await open(page, '/apps/calendar')
  const board = page.getByRole('group', { name: 'Timed events', exact: true })
  const rect = (await board.boundingBox())!
  const hour = rect.height / 8
  const sunday = rect.x + (rect.width * 6.5) / 7
  const hover = board.locator('.rf-time-grid-hover')
  const strip = page.getByRole('group', { name: 'Timed events, all day' })
  const header = (await strip.boundingBox())!
  await page.mouse.move(sunday, rect.y + 4)
  await expect(hover).toHaveText('09:00')
  const firstLabel = (await hover.locator('span').boundingBox())!
  expect(firstLabel.y).toBeGreaterThanOrEqual(header.y + header.height)
  expect(firstLabel.y).toBeGreaterThan((await hover.boundingBox())!.y)
  await page.mouse.move(sunday, rect.y + hour * 1.28)
  await expect(hover).toHaveText('10:15')
  const secondLabel = (await hover.locator('span').boundingBox())!
  expect(secondLabel.y + secondLabel.height).toBeLessThanOrEqual((await hover.boundingBox())!.y)
  await page.mouse.down()
  const range = board.locator('.rf-time-grid-range')
  await expect(range).toHaveText('10:15–10:30')
  await page.mouse.move(sunday - rect.width / 7, rect.y + hour * 2.52, { steps: 5 })
  await expect(range).toHaveText('10:15–11:30')
  await expect(page.getByRole('dialog')).toBeHidden()
  await page.mouse.up()
  const editor = page.getByRole('dialog', { name: 'New event' })
  await expect(editor.getByLabel('Day', { exact: true })).toHaveValue('6')
  await expect(editor.getByLabel('Start (UTC)', { exact: true })).toHaveValue('10:15')
  await expect(editor.getByLabel('Duration (minutes)')).toHaveValue('75')
  await editor.getByLabel('Event title').fill('Studio visit')
  await editor.getByRole('button', { name: 'Create event' }).click()
  await expect(
    board.getByRole('button', { name: 'Studio visit, Sunday, 10:15–11:30 UTC' }),
  ).toBeFocused()
  await expect(range).toHaveCount(0)
})

it('cancels range selection and clamps it at the end of the displayed day', async (t) => {
  const page = await t.serve(showcaseServer)
  await page.setViewportSize({ width: 390, height: 900 })
  await open(page, '/apps/calendar')
  await page
    .getByRole('group', { name: 'Day to display' })
    .getByRole('button', { name: 'Saturday' })
    .click()
  const board = page.getByRole('group', { name: 'Timed events', exact: true })
  const rect = (await board.boundingBox())!
  const x = rect.x + rect.width / 2
  await page.mouse.move(x, rect.y + 1)
  await page.mouse.down()
  await page.mouse.move(x, rect.y + rect.height / 4)
  const range = board.locator('.rf-time-grid-range')
  await expect(range).toHaveText('09:00–11:00')
  await page.keyboard.press('Escape')
  await page.mouse.up()
  await expect(range).toHaveCount(0)
  await expect(page.getByRole('dialog')).toBeHidden()
  await board.evaluate((node) => node.scrollIntoView({ block: 'center' }))
  const bottom = (await board.boundingBox())!
  await page.mouse.move(x, bottom.y + bottom.height - 2)
  await page.mouse.down()
  await page.mouse.move(x, bottom.y + bottom.height + 12)
  await expect(range).toHaveText('16:45–17:00')
  await page.mouse.up()
  const editor = page.getByRole('dialog', { name: 'New event' })
  await expect(editor.getByLabel('Day', { exact: true })).toHaveValue('5')
  await expect(editor.getByLabel('Start (UTC)', { exact: true })).toHaveValue('16:45')
  await expect(editor.getByLabel('Duration (minutes)')).toHaveValue('15')
  await editor.getByRole('button', { name: 'Cancel' }).click()
  await expect(page.getByText('No events on Saturday.')).toBeVisible()
})

it('describes events with the grid instructions once, without repeating the visible hint', async (t) => {
  const page = await t.serve(showcaseServer)
  await page.setViewportSize({ width: 1280, height: 900 })
  await open(page, '/apps/calendar')
  const event = page
    .getByRole('group', { name: 'Timed events', exact: true })
    .getByRole('button')
    .first()
  await expect(event).toHaveAccessibleDescription(/use arrows to move/)
  await expect(event).not.toHaveAccessibleDescription(/Drag down an empty time slot/)
  await expect(page.getByText('Drag down an empty time slot')).toBeVisible()
})

it('keeps a touch drag readable beside a short event and discards canceled or unchanged gestures', async (t) => {
  const page = await t.serve(showcaseServer)
  await page.setViewportSize({ width: 390, height: 844 })
  await open(page, '/apps/calendar')
  const event = page.getByRole('button', { name: /^Weekly kickoff,/ })
  await event.press('Enter')
  const editor = page.getByRole('dialog')
  await editor.getByLabel('Duration (minutes)').fill('15')
  await editor.getByRole('button', { name: 'Save changes' }).click()
  const rect = (await event.boundingBox())!
  const edge = (await event.locator('.rf-time-grid-resize').boundingBox())!
  const hour = await page
    .locator('.rf-time-grid-times span')
    .first()
    .evaluate((node) => node.getBoundingClientRect().height)
  const x = edge.x + edge.width - 4
  const y = edge.y + edge.height / 2
  const client = await page.context().newCDPSession(page)
  await client.send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 1 })
  await client.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] })
  await client.send('Input.dispatchTouchEvent', {
    type: 'touchMove',
    touchPoints: [{ x, y: y + hour }],
  })
  const readout = page.locator('.rf-time-grid-readout')
  await expect(readout).toHaveText('Monday · 09:00–10:15')
  const tip = (await readout.boundingBox())!
  expect(tip.x).toBeGreaterThanOrEqual(0)
  expect(tip.x + tip.width).toBeLessThanOrEqual(390)
  expect(tip.height).toBeGreaterThan(rect.height)
  await client.send('Input.dispatchTouchEvent', { type: 'touchCancel', touchPoints: [] })
  await expect(readout).toBeHidden()
  await expect(event).toHaveAccessibleName('Weekly kickoff, Monday, 09:00–09:15 UTC')
  const undo = page.getByRole('button', { name: 'Undo', exact: true })
  await expect(undo).toBeHidden()
  await page.mouse.move(x, y)
  await page.mouse.down()
  await page.mouse.move(x, y + hour)
  await expect(readout).toBeVisible()
  await page.keyboard.press('Escape')
  await page.mouse.up()
  await expect(readout).toBeHidden()
  await expect(undo).toBeHidden()
  await event.press('ArrowLeft')
  await expect(undo).toBeHidden()
  await event.press('ArrowDown')
  await expect(undo).toBeVisible()
  await undo.click()
  await expect(event).toHaveAccessibleName('Weekly kickoff, Monday, 09:00–09:15 UTC')
  await expect(event).toBeFocused()
})

it('skips damaged calendar records and allows scheduling when local storage is denied', async (t) => {
  const page = await t.serve(showcaseServer)
  await open(page, '/apps/calendar')
  await page.evaluate(() => {
    localStorage.setItem('reflow.calendar.2026-11-16.v1.kickoff', '{')
    localStorage.setItem(
      'reflow.calendar.2026-11-16.v1.identity',
      JSON.stringify({
        id: 'identity',
        title: 'Restored session',
        calendar: 'Design',
        day: 1,
        start: 600,
        duration: 30,
      }),
    )
    localStorage.setItem(
      'reflow.calendar.2026-11-16.v1.office',
      JSON.stringify({ id: 'office', start: -30 }),
    )
  })
  await open(page, '/apps/calendar')
  const event = page.getByRole('button', { name: /^Weekly kickoff,/ })
  await expect(event).toHaveAccessibleName('Weekly kickoff, Monday, 09:00–10:00 UTC')
  await expect(
    page.getByRole('button', { name: 'Restored session, Tuesday, 10:00–10:30 UTC' }),
  ).toBeVisible()
  await page.addInitScript(() =>
    Object.defineProperty(window, 'localStorage', {
      get() {
        throw new DOMException('Storage denied', 'SecurityError')
      },
    }),
  )
  await open(page, '/apps/calendar')
  await event.press('ArrowDown')
  await expect(event).toHaveAccessibleName('Weekly kickoff, Monday, 09:15–10:15 UTC')
  await page.getByRole('button', { name: 'Undo', exact: true }).click()
  await expect(event).toHaveAccessibleName('Weekly kickoff, Monday, 09:00–10:00 UTC')
})

it('shows all-day events above the hours and saves all-day and overnight events from the editor', async (t) => {
  const page = await t.serve(showcaseServer)
  await page.setViewportSize({ width: 1280, height: 900 })
  await open(page, '/apps/calendar')
  const allDay = page.getByRole('group', { name: 'Timed events, all day' })
  const offsite = allDay.getByRole('button', {
    name: 'Studio offsite, Thursday to Friday, all day',
  })
  await expect(offsite).toBeVisible()

  // The editor opens an all-day event with its days instead of times.
  await offsite.click()
  await expect(page.locator('.week-detail')).toContainText('Thursday–Friday · All day')
  await page.getByRole('button', { name: 'Edit event' }).click()
  const editor = page.getByRole('dialog')
  await expect(editor.getByLabel('All day')).toBeChecked()
  await expect(editor.getByLabel('Days')).toHaveValue('2')
  await expect(editor.getByLabel('Start (UTC)', { exact: true })).toHaveCount(0)
  await editor.getByRole('button', { name: 'Cancel' }).click()

  // An overnight event continues in the next column.
  await page.getByRole('button', { name: 'New event' }).click()
  await editor.getByLabel('Event title').fill('Overnight render')
  await editor.getByLabel('Day', { exact: true }).selectOption('4')
  await editor.getByLabel('Start (UTC)', { exact: true }).fill('22:00')
  await editor.getByLabel('Duration (minutes)').fill('300')
  await editor.getByRole('button', { name: 'Create event' }).click()
  const render = page.getByRole('button', {
    name: 'Overnight render, Friday, 22:00–Saturday, 03:00 UTC',
  })
  await expect(render).toBeFocused()
  await expect(page.locator('[data-continues]')).toHaveCount(1)
  await expect(page.locator('.week-detail')).toContainText('Friday 22:00–Saturday 03:00 UTC')

  // A new all-day event, from the same editor.
  await page.getByRole('button', { name: 'New event' }).click()
  await editor.getByLabel('Event title').fill('Holiday')
  await editor.getByLabel('Day', { exact: true }).selectOption('0')
  await editor.getByLabel('All day').check()
  await editor.getByRole('button', { name: 'Create event' }).click()
  await expect(allDay.getByRole('button', { name: 'Holiday, Monday, all day' })).toBeFocused()

  // Both survive a refresh.
  await open(page, '/apps/calendar')
  await expect(allDay.getByRole('button', { name: 'Holiday, Monday, all day' })).toBeVisible()
  await expect(render).toBeVisible()
})

it('shows the all-day strip on a narrow screen only for days it covers', async (t) => {
  const page = await t.serve(showcaseServer)
  await page.setViewportSize({ width: 390, height: 844 })
  await open(page, '/apps/calendar')
  const strip = page.getByRole('group', { name: 'Timed events, all day' })
  await expect(strip).toBeHidden()
  await page
    .getByRole('group', { name: 'Day to display' })
    .getByRole('button', { name: 'Thursday' })
    .click()
  await expect(
    strip.getByRole('button', { name: 'Studio offsite, Thursday to Friday, all day' }),
  ).toBeVisible()
})

it('creates an all-day event by dragging across the strip and stretches it from its edge', async (t) => {
  const page = await t.serve(showcaseServer)
  await page.setViewportSize({ width: 1280, height: 900 })
  await open(page, '/apps/calendar')
  const strip = page.getByRole('group', { name: 'Timed events, all day' })
  const box = (await strip.boundingBox())!
  const column = box.width / 7
  // Start in Monday’s empty column and drag across Tuesday.
  const y = box.y + box.height / 2
  await page.mouse.move(box.x + column / 2, y)
  await page.mouse.down()
  await page.mouse.move(box.x + column * 1.5, y, { steps: 6 })
  await page.mouse.up()
  const editor = page.getByRole('dialog')
  await expect(editor.getByLabel('All day')).toBeChecked()
  await expect(editor.getByLabel('Days')).toHaveValue('2')
  await expect(editor.getByLabel('Day', { exact: true })).toHaveValue('0')
  await editor.getByLabel('Event title').fill('Planning days')
  await editor.getByRole('button', { name: 'Create event' }).click()
  const planning = strip.getByRole('button', { name: 'Planning days, Monday to Tuesday, all day' })
  await expect(planning).toBeFocused()

  // Its trailing edge covers one more day; Undo restores it.
  const edge = (await planning.locator('.rf-time-grid-span').boundingBox())!
  await page.mouse.move(edge.x + edge.width / 2, edge.y + edge.height / 2)
  await page.mouse.down()
  await page.mouse.move(edge.x + edge.width / 2 + column, edge.y + edge.height / 2, { steps: 6 })
  await page.mouse.up()
  await expect(
    strip.getByRole('button', { name: 'Planning days, Monday to Wednesday, all day' }),
  ).toBeVisible()
  await page.getByRole('button', { name: 'Undo', exact: true }).click()
  await expect(planning).toBeVisible()
})

it('opens an overnight event from its second day on a phone and returns focus there', async (t) => {
  const page = await t.serve(showcaseServer)
  await page.setViewportSize({ width: 390, height: 844 })
  await open(page, '/apps/calendar')
  await page.getByRole('button', { name: 'New event' }).click()
  const editor = page.getByRole('dialog')
  await editor.getByLabel('Event title').fill('Night shift')
  await editor.getByLabel('Start (UTC)', { exact: true }).fill('23:30')
  await editor.getByLabel('Duration (minutes)').fill('60')
  await editor.getByRole('button', { name: 'Create event' }).click()
  const tuesday = page.getByRole('button', { name: 'Tuesday', exact: true })
  await tuesday.click()
  const event = page.getByRole('button', { name: 'Night shift, Monday, 23:30–Tuesday, 00:30 UTC' })
  await event.press('Enter')
  await expect(editor).toBeVisible()
  await editor.getByRole('button', { name: 'Save changes' }).click()
  await expect(tuesday).toHaveAttribute('aria-pressed', 'true')
  await expect(event).toBeFocused()
})

it('picks a start time from the TimeField slot list in the event editor', async (t) => {
  const page = await t.serve(showcaseServer)
  await page.setViewportSize({ width: 1280, height: 900 })
  await open(page, '/apps/calendar')
  await page.getByRole('button', { name: 'New event' }).click()
  const editor = page.getByRole('dialog')
  await editor.getByLabel('Event title').fill('Design critique')
  const start = editor.getByRole('combobox', { name: 'Start (UTC)' })
  await start.click()
  const slots = page.getByRole('listbox', { name: 'Start (UTC) slots' })
  await slots.getByRole('option', { name: '14:30', exact: true }).click()
  await expect(start).toHaveValue('14:30')
  await editor.getByRole('button', { name: 'Create event' }).click()
  await expect(
    page.getByRole('button', { name: 'Design critique, Monday, 14:30–15:30 UTC' }),
  ).toBeVisible()
})
