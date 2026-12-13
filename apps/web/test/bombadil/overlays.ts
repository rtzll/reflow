import { always, eventually, next } from '@antithesishq/bombadil'
import { actions, extract, registerCustomAction, weighted } from '@antithesishq/bombadil/browser'
import { clicks, escaped, keys, ready, reveal } from './actions.ts'

export * from '@antithesishq/bombadil/browser/defaults/properties'

const trigger = '#nested button[aria-haspopup="dialog"]'
const child = '.rf-drawer[data-open] button[aria-haspopup="dialog"]'

const stack = extract(({ document }) => {
  const panels = [...document.querySelectorAll('.rf-drawer[data-open]')]
  const top = panels.at(-1)
  return {
    depth: panels.length,
    closing: top?.getAttribute('data-state') === 'closed',
    moving: !!top?.getAnimations().length,
    nested: !!top?.hasAttribute('data-nested'),
    backdrops: document.querySelectorAll('.rf-drawer-backdrop[data-open]').length,
    focusInside: !!top?.contains(document.activeElement),
    focusedTrigger: document.activeElement?.getAttribute('aria-controls') ?? null,
    panel: top?.id ?? null,
  }
})

export const opensDrawer = eventually(() => stack.current.depth > 0).within(5, 'seconds')
export const noOrphanedLayers = always(() => {
  const { depth, nested, backdrops } = stack.current
  return depth <= 2 && nested === (depth === 2) && depth === backdrops
})
export const dismissalCompletes = always(() => {
  const { depth, closing } = stack.current
  return !closing || eventually(() => stack.current.depth < depth).within(2, 'seconds')
})
export const focusStaysInFront = always(() => {
  const { depth, closing, focusInside } = stack.current
  return !depth || closing || focusInside
})
export const escapeReturnsToTrigger = always(() => {
  const { depth, panel } = stack.current
  if (!depth || stack.current.closing) return true
  return next(() => {
    if (!escaped.current) return true
    return eventually(
      () => stack.current.depth === depth - 1 && stack.current.focusedTrigger === panel,
    ).within(2, 'seconds')
  })
})

const scrollToExample = actions(() => [reveal(trigger)]).when(() => !stack.current.depth)

// Give the nested trigger time to enter the viewport, but also try interrupting entry.
// On exit the focus trap remains active until the last transition finishes.
const settle = registerCustomAction('settle', async (document) => {
  const animations = [
    ...document.querySelectorAll('.rf-drawer[data-open], .rf-drawer-backdrop[data-open]'),
  ].flatMap((element) => element.getAnimations())
  await Promise.allSettled(animations.map((animation) => animation.finished))
})
export const waitForPage = actions(() => ['Wait']).when(() => !ready.current)
export const waitForExit = actions(() => [settle()]).when(() => stack.current.closing)
export const explore = weighted([
  [1, scrollToExample],
  [42, actions(() => [settle()]).when(() => stack.current.moving)],
  [25, clicks(trigger)],
  [20, clicks(child)],
  [6, clicks('.rf-drawer[data-open] .rf-segment, .rf-drawer[data-open] [role="switch"]')],
  [5, clicks('.rf-drawer-backdrop[data-open]')],
  [6, keys('Tab', 'Left', 'Right', 'Space').when(() => stack.current.depth > 0)],
  [8, keys('Escape').when(() => stack.current.depth > 0)],
]).when(() => ready.current && !stack.current.closing)
