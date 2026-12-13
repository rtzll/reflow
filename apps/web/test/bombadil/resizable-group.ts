import { always, eventually } from '@antithesishq/bombadil'
import { actions, extract, weighted } from '@antithesishq/bombadil/browser'
import { clicks, drags, keys, ready, reveal } from './actions.ts'

export * from '@antithesishq/bombadil/browser/defaults/properties'
export { waitForPage } from './actions.ts'

const group = '.repo-resizable'
const grip = group + ' [role="separator"]'
const layout = extract(({ document, window }) => {
  const panes = [...document.querySelectorAll<HTMLElement>(group + ' [data-pane]')]
  const handles = [...document.querySelectorAll<HTMLElement>(grip)]
  const widths = panes.map((p) => p.getBoundingClientRect().width)
  const total = widths.reduce((a, b) => a + b, 0)
  const stacked =
    window.getComputedStyle(document.querySelector(group) ?? document.body).display === 'flex'
  return {
    loaded: panes.length === 3 && handles.length === 2,
    stacked,
    focused: !!document.activeElement?.matches(grip),
    visible: panes.every((pane, i) => pane.inert === (widths[i] === 0)),
    aligned: handles.every((handle) => {
      if (stacked) return !handle.getClientRects().length
      const controlled = panes.findIndex((pane) => pane.id === handle.getAttribute('aria-controls'))
      const reported = Number(handle.getAttribute('aria-valuenow'))
      return (
        reported >= Number(handle.getAttribute('aria-valuemin')) &&
        reported <= Number(handle.getAttribute('aria-valuemax')) &&
        Math.abs(reported - (100 * widths[controlled]!) / total) < 0.15
      )
    }),
  }
})
export const groupLoads = eventually(() => ready.current && layout.current.loaded).within(
  5,
  'seconds',
)
export const separatorsMatchPanes = always(() => !ready.current || layout.current.aligned)
export const visiblePanesStayInteractive = always(() =>
  eventually(() => layout.current.visible).within(2, 'seconds'),
)

const narrow = actions(() => [{ SetViewport: { width: 390, height: 844 } }])
const wide = actions(() => [{ SetViewport: { width: 1180, height: 850 } }])
export const explore = weighted([
  [4, reveal(group)],
  [15, clicks(grip)],
  [
    14,
    drags(grip, [
      [-160, 0],
      [160, 0],
      [-46, 0],
      [46, 0],
    ]),
  ],
  [
    20,
    keys('Left', 'Right', 'Enter').when(() => layout.current.focused && !layout.current.stacked),
  ],
  [3, narrow.when(() => !layout.current.stacked)],
  [10, wide.when(() => layout.current.stacked)],
  [6, clicks(group + ' .rf-tree-row').when(() => layout.current.stacked)],
]).when(ready)
