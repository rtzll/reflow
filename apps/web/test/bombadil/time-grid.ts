import { always, eventually, next } from '@antithesishq/bombadil'
import { actions, extract, weighted } from '@antithesishq/bombadil/browser'
import { clicks, drags, keys, ready, reveal, shortcut } from './actions.ts'

export * from '@antithesishq/bombadil/browser/defaults/properties'
export { waitForPage } from './actions.ts'

const studio = '#bookings .booking-example'
const board = studio + ' .rf-time-grid-board'
const event = board + ' [data-event]'
const schedule = extract(({ document }) => {
  const grid = document.querySelector(board)
  const slots = [...document.querySelectorAll(event)]
  const ranges = slots
    .map((slot) => {
      const label = slot.getAttribute('aria-label') ?? ''
      const times = label.match(/\d\d:\d\d/g) ?? []
      return { id: slot.getAttribute('data-event'), start: times[0] ?? '', end: times[1] ?? '' }
    })
    .sort((a, b) => a.start.localeCompare(b.start))
  const message = document.querySelector(studio + ' footer [role="status"]')?.textContent ?? ''
  const live = document.querySelector(studio + ' .rf-time-grid [role="status"]')?.textContent ?? ''
  return {
    ranges,
    focused: !!grid?.contains(document.activeElement),
    selected: slots.filter((el) => el.getAttribute('aria-pressed') === 'true').length,
    cancel: !!document.querySelector(studio + ' footer button'),
    rejected: message.includes('already booked'),
    announced:
      !live ||
      live.startsWith('Friday,') ||
      slots.some((slot) => slot.getAttribute('aria-label') === live),
  }
})
export const studioLoads = eventually(
  () => ready.current && schedule.current.ranges.length > 0,
).within(5, 'seconds')
export const noConflicts = always(() =>
  schedule.current.ranges.every(
    ({ start, end }, i, slots) =>
      start >= '09:00' && start < end && end <= '13:00' && (i === 0 || slots[i - 1]!.end <= start),
  ),
)
export const selectionAndTime = always(
  () => schedule.current.announced && schedule.current.selected === Number(schedule.current.cancel),
)
export const rejectionKeepsBookings = always(() => {
  const before = JSON.stringify(schedule.current.ranges)
  return next(
    () => !schedule.current.rejected || before === JSON.stringify(schedule.current.ranges),
  )
})

// Start on an empty half-hour slot. A drag can end on an occupied one.
const emptySlots = extract(({ document, window }) => {
  const grid = document.querySelector(board)
  if (!grid) return []
  const rect = grid.getBoundingClientRect()
  const x = rect.left + rect.width / 2
  const step = rect.height / 8
  return Array.from({ length: 8 }, (_, i) => rect.top + (i + 0.5) * step).flatMap((y) =>
    document.elementFromPoint(x, y) === grid
      ? [-step, step, step * 2]
          .filter((dy) => y + dy >= 0 && y + dy < window.innerHeight)
          .map((dy) => ({
            MouseDrag: { from: { x, y }, to: { x, y: y + dy }, steps: 5, delayMillis: 10 },
          }))
      : [],
  )
})
export const explore = weighted([
  [4, reveal(studio)],
  [10, clicks(event)],
  [10, clicks(studio + ' footer button')],
  [14, actions(() => emptySlots.current)],
  [
    12,
    drags(event, [
      [0, -42],
      [0, 42],
    ]),
  ],
  [
    10,
    drags(event + ' .rf-time-grid-resize', [
      [0, -30],
      [0, 30],
    ]),
  ],
  [12, keys('Up', 'Down', 'Enter', 'Escape').when(() => schedule.current.focused)],
  [
    8,
    actions(() => [shortcut('ArrowUp', 'shift'), shortcut('ArrowDown', 'shift')]).when(
      () => schedule.current.focused,
    ),
  ],
]).when(ready)
