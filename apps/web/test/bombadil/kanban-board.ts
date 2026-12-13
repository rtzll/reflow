import { always, eventually } from '@antithesishq/bombadil'
import { actions, extract, weighted } from '@antithesishq/bombadil/browser'
import { clicks, drags, keys, ready, reveal, shortcut } from './actions.ts'

export * from '@antithesishq/bombadil/browser/defaults/properties'
export { waitForPage } from './actions.ts'

const board = '#playground .rf-kanban-board'
const column = board + ' [data-kanban-col]'
const card = column + ' [data-kanban-card]'
const state = extract(({ document }) => {
  const columns = [...document.querySelectorAll(column)]
  const cards = [...document.querySelectorAll(card)]
  return {
    total: columns.reduce(
      (sum, col) => sum + parseInt(col.querySelector('.rf-kanban-count')!.textContent, 10),
      0,
    ),
    ids: cards.map((item) => item.getAttribute('data-kanban-card')),
    focused: !!document.activeElement?.matches(card),
    consistent: columns.every((col) => {
      if (col.querySelector('.rf-kanban-collapse-rail')) return true
      const [count, limit] = col
        .querySelector('.rf-kanban-count')!
        .textContent.split('/')
        .map(Number)
      const items = [...col.querySelectorAll('[data-kanban-card]')]
      const points = items.reduce(
        (sum, item) => sum + parseInt(item.querySelector('.rf-estimate-pill')!.textContent, 10),
        0,
      )
      return (
        count === items.length &&
        col.hasAttribute('data-over-wip') === !!(limit && items.length > limit) &&
        points === parseInt(col.querySelector('.rf-kanban-points')?.textContent ?? '0', 10) &&
        items.every(
          (item) => item.hasAttribute('data-selected') === !!item.querySelector('input:checked'),
        )
      )
    }),
  }
})
export const boardLoads = eventually(() => ready.current && state.current.total > 0).within(
  5,
  'seconds',
)
export const noLostCards = always(
  () =>
    !ready.current ||
    (state.current.total === 4 && new Set(state.current.ids).size === state.current.ids.length),
)
export const columnRollups = always(() => state.current.consistent)

export const explore = weighted([
  [10, clicks(card)],
  [10, clicks(card + ' input')],
  [6, clicks(column + ' button[aria-expanded]')],
  [10, keys('Space', 'Up', 'Down').when(() => state.current.focused)],
  [
    24,
    actions(() => [shortcut('ArrowLeft', 'alt'), shortcut('ArrowRight', 'alt')]).when(
      () => state.current.focused,
    ),
  ],
  [
    9,
    drags(card, [
      [-255, 0],
      [255, 0],
    ]),
  ],
  [
    6,
    actions(() => [reveal(column + ':first-child'), reveal(column + ':last-child'), reveal(board)]),
  ],
]).when(ready)
