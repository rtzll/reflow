import { always, eventually } from '@antithesishq/bombadil'
import { actions, extract, weighted } from '@antithesishq/bombadil/browser'
import { clicks, ready, reveal } from './actions.ts'

export * from '@antithesishq/bombadil/browser/defaults/properties'
export { waitForPage } from './actions.ts'

const list = '#playground .rf-virtual-list'
const controls = '#playground .rf-button'
const viewport = extract(({ document, window, lastAction }) => {
  const box = document.querySelector<HTMLElement>(list)
  if (!box) return null
  const rows = [...box.querySelectorAll<HTMLElement>('.rf-virtual-list-row')]
  const rect = box.getBoundingClientRect()
  const origin = { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 }
  const top = rect.top + box.clientTop
  const bottom = top + box.clientHeight
  const first = Number(rows[0]?.dataset.index)
  const click =
    lastAction && typeof lastAction === 'object' && 'Click' in lastAction
      ? lastAction.Click.fingerprint
      : null
  const label = click && 'text_content' in click ? click.text_content : click?.textContent
  const requested = typeof label === 'string' ? label.match(/#(\d+)/)?.[1] : null
  const target = requested
    ? box.querySelector('[data-index="' + (Number(requested) - 1) + '"]')?.getBoundingClientRect()
    : null
  return {
    origin,
    first,
    scrollTop: box.scrollTop,
    requested: requested ?? null,
    scrollable:
      origin.y > 0 &&
      origin.y < window.innerHeight &&
      box.contains(document.elementFromPoint(origin.x, origin.y)),
    ready: box.scrollHeight === 36000 && document.querySelectorAll(controls).length === 3,
    bounded: rows.length > 0 && rows.length <= Math.ceil(box.clientHeight / 36) + 11,
    ordered: rows.every((row, i) => {
      const index = first + i
      return (
        index < 1000 &&
        Number(row.dataset.index) === index &&
        row.firstElementChild?.firstElementChild?.textContent === '#' + (index + 1) &&
        Math.abs(row.getBoundingClientRect().top - top + box.scrollTop - index * 36) < 1
      )
    }),
    covered:
      !!rows.length &&
      rows[0]!.getBoundingClientRect().top <= top + 1 &&
      rows.at(-1)!.getBoundingClientRect().bottom >= bottom - 1,
    reached: !requested || (!!target && target.top >= top - 1 && target.bottom <= bottom + 1),
  }
})

export const listLoads = eventually(() => ready.current && !!viewport.current?.ready).within(
  5,
  'seconds',
)
export const renderedRowsMatchIndices = always(
  () => !ready.current || !!(viewport.current?.ordered && viewport.current.bounded),
)
export const jumpRevealsRow = always(() => !ready.current || !!viewport.current?.reached)
export const scrollingFillsViewport = always(
  () => !ready.current || eventually(() => !!viewport.current?.covered).within(1, 'seconds'),
)

const scroll = actions(() => {
  const state = viewport.current
  if (!state?.scrollable) return []
  const { origin } = state
  return [37, 215, 1463, 18000].flatMap((distance) => [
    { ScrollUp: { origin, distance } },
    { ScrollDown: { origin, distance } },
  ])
})
export const explore = weighted([
  [4, reveal(list)],
  [13, clicks(controls)],
  [18, scroll],
]).when(() => ready.current && !!viewport.current?.covered)
export const waitForScroll = actions(() => ['Wait']).when(
  () => ready.current && !viewport.current?.covered,
)
