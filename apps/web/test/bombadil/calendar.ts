import { always, eventually, next } from '@antithesishq/bombadil'
import { actions, extract, weighted } from '@antithesishq/bombadil/browser'
import { clicks, escaped, keys, ready, reveal } from './actions.ts'

export * from '@antithesishq/bombadil/browser/defaults/properties'

const schedule = extract(({ document, window, lastAction }) => {
  // An overnight event has two visual pieces but a single accessible button.
  const buttons = [...document.querySelectorAll('.week-schedule button[data-event]')]
  const selected = buttons.filter((button) => button.getAttribute('aria-pressed') === 'true')
  const title = document.querySelector('.week-detail strong')?.textContent
  const field = document.activeElement
  return {
    height: window.innerHeight,
    reloaded: lastAction === 'Reload',
    events: Object.fromEntries(
      buttons.map((button) => [
        button.getAttribute('data-event')!,
        button.getAttribute('aria-label'),
      ]),
    ),
    count: buttons.length,
    matchesDetail: title
      ? selected.length === 1 &&
        selected[0]!.getAttribute('aria-label')?.startsWith(title + ', ') === true
      : selected.length === 0,
    editing: !!document.querySelector('.week-form'),
    eventFocused: !!field?.matches('button[data-event]'),
    titleFocused: !!field?.matches('.week-form [name="title"]'),
    numberFocused: !!field?.matches('.week-form [type="number"]'),
    timeFocused: !!field?.matches('#week-start'),
  }
})

export const calendarLoads = eventually(() => ready.current && schedule.current.count > 0).within(
  5,
  'seconds',
)
export const uniqueEvents = always(
  () => Object.keys(schedule.current.events).length === schedule.current.count,
)
export const selectionMatchesDetails = always(() => schedule.current.matchesDetail)

// No action deletes an appointment. Reload may briefly render just the seed week.
export const eventsSurvive = always(() => {
  if (!ready.current) return true
  const before = Object.entries(schedule.current.events)
  return next(() => {
    const reload = schedule.current.reloaded
    return eventually(
      () =>
        ready.current &&
        before.every(([id, label]) =>
          reload ? schedule.current.events[id] === label : id in schedule.current.events,
        ),
    ).within(5, 'seconds')
  })
})
export const unrelatedEventsStayPut = always(() => {
  if (!ready.current) return true
  const before = Object.entries(schedule.current.events)
  return next(
    () =>
      !ready.current ||
      before.filter(([id, label]) => schedule.current.events[id] !== label).length <=
        (escaped.current ? 0 : 1),
  )
})

// Start on a visible resize handle so the drag reaches the appointment.
const resize = clicks('.week-schedule .rf-time-grid-resize').flatMap((action) => {
  if (typeof action === 'string' || !('Click' in action)) return []
  const { x, y } = action.Click.point
  if (typeof x !== 'number' || typeof y !== 'number') return []
  return [-40, 40]
    .filter((dy) => y + dy >= 0 && y + dy < schedule.current.height)
    .map((dy) => ({
      MouseDrag: { from: { x, y }, to: { x, y: y + dy }, steps: 4, delayMillis: 10 },
    }))
})
const title = actions(() => [{ TypeText: { text: { Regexp: '[A-Z][a-z]{3,8}' } } }])
const start = actions(() =>
  ['09:07', '12:30', '22:53', '23:45'].map((value) => ({
    TypeText: { text: { CharSet: [{ Literal: value }] } },
  })),
)
export const waitForPage = actions(() => ['Wait']).when(() => !ready.current)
export const explore = weighted([
  [10, clicks('.week-header button, .week-detail button')],
  [15, clicks('.week-schedule button[data-event]')],
  [9, resize],
  [6, clicks('.week-day-picker button')],
  [9, clicks('.week-undo button')],
  [30, keys('Up', 'Down', 'Left', 'Right', 'Enter').when(() => schedule.current.eventFocused)],
  [8, clicks('.week-form input:not([type="hidden"])')],
  [10, clicks('.week-form [name="allDay"]')],
  [24, title.when(() => schedule.current.titleFocused)],
  [20, start.when(() => schedule.current.timeFocused)],
  [18, keys('Up', 'Down').when(() => schedule.current.numberFocused)],
  [18, clicks('.week-form button[type="submit"]')],
  [6, keys('Escape').when(() => schedule.current.editing)],
  [2, reveal('.week-header')],
  [3, reveal('.week-detail')],
  [1, 'Reload'],
]).when(ready)
