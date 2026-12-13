import { always, eventually } from '@antithesishq/bombadil'
import { actions, extract, weighted } from '@antithesishq/bombadil/browser'
import { back, forward } from '@antithesishq/bombadil/browser/defaults/actions'
import { clicks, keys, ready, reveal } from './actions.ts'

export * from '@antithesishq/bombadil/browser/defaults/properties'

const report = extract(({ document, window }) => {
  const params = new URLSearchParams(window.location.search)
  const log = document.querySelector('.analytics-events')
  const field = log?.querySelector<HTMLInputElement>('input[type="search"]')
  const filter = params.get('eventFilter') ?? ''
  const rows = [...(log?.querySelectorAll('tbody tr:has(time)') ?? [])]
  const dates = rows.map((row) => row.querySelector('time')!.dateTime.slice(0, 10))
  const status = log?.querySelector('[role="status"]')?.textContent ?? ''
  const sources = [...document.querySelectorAll('.rf-donut-legend-item')]
  const total = Number(document.querySelector('.analytics-metrics dd span')?.textContent)
  const bars = [
    ...document.querySelectorAll(
      '.analytics-chart .rf-bar-chart-column[data-active] .rf-bar-chart-fill',
    ),
  ]
  const drawer = document.querySelector('.rf-drawer[data-open]')
  const inspected = log?.querySelector('.analytics-event-trigger[aria-expanded="true"]')
  const picker = document.querySelector(
    '.analytics-controls .rf-date-trigger[aria-expanded="true"]',
  )
  const page = Number(params.get('eventPage') ?? 1)
  return {
    busy: !!window.navigation?.transition || !!drawer?.getAnimations().length,
    detailMatches:
      drawer?.getAttribute('data-state') !== 'open' ||
      (!!inspected && drawer.querySelector('h2')?.textContent === inspected.textContent),
    total,
    breakdown: sources.reduce(
      (sum, item) => sum + parseInt(item.querySelector('.rf-donut-legend-val')!.textContent, 10),
      0,
    ),
    selected: bars.reduce((sum, bar) => sum + Number(bar.getAttribute('data-value')), 0),
    selecting: !!document.querySelector('.analytics-chart-actions [aria-pressed="true"]'),
    trend: !document.querySelector('.analytics-chart .rf-bar-chart-column'),
    filter,
    draft: field?.value ?? null,
    page,
    current: Number(log?.querySelector('[aria-current="page"]')?.textContent ?? 1),
    matches: parseInt(status, 10) || 0,
    rows: rows.length,
    inRange: dates.every(
      (day) => day >= (params.get('from') ?? '') && day <= (params.get('to') ?? '9999'),
    ),
    filtered: rows.every((row) => row.textContent.toLowerCase().includes(filter.toLowerCase())),
    typing: !!field && field === document.activeElement,
    barFocused: !!document.activeElement?.matches('.rf-bar-chart-column'),
    overlay: !!(drawer || picker),
  }
})

export const reportLoads = eventually(() => ready.current && report.current.total > 0).within(
  5,
  'seconds',
)
export const totalsAgree = always(() => {
  const { total, breakdown, trend, selecting, selected } = report.current
  return !ready.current || (total === breakdown && (trend || selecting || total === selected))
})
export const reportSettles = always(
  () => !report.current.busy || eventually(() => !report.current.busy).within(5, 'seconds'),
)
export const inspectedEventMatches = always(() => report.current.detailMatches)
export const eventsMatchUrl = always(() => {
  const { busy, filter, draft, current, page, total, matches, rows, inRange, filtered } =
    report.current
  if (!ready.current || busy) return true
  return (
    inRange &&
    filtered &&
    filter === draft &&
    current === page &&
    (filter ? matches <= total : matches === total) &&
    rows === Math.min(6, matches - 6 * (page - 1))
  )
})

const type = actions(() => [{ TypeText: { text: { Regexp: 'Media|Draft|Studio|missing' } } }])
export const waitForPage = actions(() => ['Wait']).when(() => !ready.current || report.current.busy)
export const explore = weighted([
  [7, clicks('.analytics-controls a, .analytics-peak-link, .rf-date-trigger')],
  [42, clicks('.analytics-controls [data-rf-day]:not([aria-disabled="true"])')],
  [11, clicks('.analytics-chart-actions button, .analytics-chart-actions .rf-segment')],
  [18, clicks('a.rf-bar-chart-column')],
  [14, keys('Left', 'Right', 'Enter', 'Escape').when(() => report.current.barFocused)],
  [10, clicks('.analytics-insight a, .rf-donut-legend-btn')],
  [12, clicks('.analytics-events .rf-pagination a, .analytics-events .rf-data-sort')],
  [9, clicks('.analytics-events input[type="search"]')],
  [22, type.when(() => report.current.typing && !report.current.filter)],
  [24, keys('Escape').when(() => report.current.typing && !!report.current.filter)],
  [12, clicks('.analytics-event-trigger')],
  [18, keys('Escape').when(() => report.current.overlay)],
  [5, back],
  [3, forward],
  [3, reveal('.analytics-header')],
  [4, reveal('.analytics-chart')],
  [6, reveal('.analytics-events')],
]).when(() => ready.current && !report.current.busy)
