import { always, eventually, next } from '@antithesishq/bombadil'
import { actions, extract, weighted } from '@antithesishq/bombadil/browser'
import { clicks, keys, ready, reveal } from './actions.ts'

export * from '@antithesishq/bombadil/browser/defaults/properties'

const review = extract(({ document, lastAction }) => {
  const field = document.querySelector<HTMLInputElement>('.review-sidebar-search input')
  const query = field?.value.trim().toLowerCase() ?? ''
  const markers = [...document.querySelectorAll<HTMLButtonElement>('.rf-diff-minimap-marker')]
  const cards = [...document.querySelectorAll<HTMLElement>('[data-review-file]')]
  const files = markers.map((marker) => ({
    path: marker.title.split(' (')[0]!,
    viewed: marker.hasAttribute('data-viewed'),
    active: marker.hasAttribute('data-active'),
    unresolved: Number(marker.title.match(/(\d+) unresolved/)?.[1] ?? 0),
  }))
  const matches = files.filter((file) => file.path.toLowerCase().includes(query))
  const layout = document.querySelector<HTMLInputElement>(
    '.review-header .rf-segment-input:checked',
  )?.value
  const progress = document.querySelector('.review-progress-wrap')?.textContent
  const viewed = files.filter((file) => file.viewed).map((file) => file.path)
  const unresolved = files.reduce((sum, file) => sum + file.unresolved, 0)
  const verdict = document.querySelector('.review-title-row .rf-badge')?.textContent ?? ''
  const status = document
    .querySelector('.review-conversation .rf-merge-readiness')
    ?.getAttribute('data-status')
  const focus = document.activeElement
  return {
    reloaded: lastAction === 'Reload',
    total: files.length,
    progress: progress === viewed.length + ' of ' + files.length + ' viewed',
    threads:
      parseInt(document.querySelector('.review-open-threads')?.textContent ?? '', 10) ===
      unresolved,
    saved: { viewed, verdict, unresolved: files.map((file) => file.unresolved) },
    verdictMatches:
      status ===
      (verdict === 'Approved' ? 'ready' : verdict === 'Changes requested' ? 'blocked' : 'pending'),
    filterMatches:
      matches.length === cards.length &&
      matches.filter((file) => file.active).length === Math.min(1, matches.length) &&
      matches.every(
        (file, i) =>
          file.path === cards[i]?.dataset.reviewFile &&
          file.active === cards[i]?.hasAttribute('data-active'),
      ),
    diffs: cards.every(
      (card, i) =>
        card.querySelector('.rf-diff-view')?.getAttribute('data-view') === layout &&
        card.querySelector('.review-file-actions [aria-pressed]')?.getAttribute('aria-pressed') ===
          String(matches[i]?.viewed) &&
        card.querySelectorAll('.rf-comment-thread:not([data-resolved])').length ===
          matches[i]?.unresolved,
    ),
    filesTab: !!field?.closest('[role="tabpanel"]:not([hidden])'),
    filtering: !!field && focus === field,
    query,
    composing: !!focus?.matches('.review-draft-comment textarea, .rf-comment-reply textarea'),
    empty: !!focus?.matches('textarea:placeholder-shown'),
    overlay: !!document.querySelector(
      '.rf-drawer[data-open], .rf-dialog[data-open], .review-header [aria-expanded="true"]',
    ),
    draft: !!document.querySelector('.review-draft-comment'),
  }
})

export const reviewLoads = eventually(() => ready.current && review.current.total > 0).within(
  5,
  'seconds',
)
export const progressMatchesFiles = always(
  () => !ready.current || (review.current.progress && review.current.threads),
)
export const filterKeepsActiveFile = always(() => !ready.current || review.current.filterMatches)
export const diffsMatchOverview = always(() => !ready.current || review.current.diffs)
export const verdictMatchesReadiness = always(() => !ready.current || review.current.verdictMatches)
export const reviewSurvivesReload = always(() => {
  if (!ready.current) return true
  const before = JSON.stringify(review.current.saved)
  return next(
    () =>
      !review.current.reloaded ||
      eventually(() => ready.current && JSON.stringify(review.current.saved) === before).within(
        5,
        'seconds',
      ),
  )
})

const filter = actions(() =>
  ['tsx', 'css', 'ssr', 'none'].map((value) => ({
    TypeText: { text: { CharSet: [{ Literal: value }] } },
  })),
)
const note = actions(() => [{ TypeText: { text: { Regexp: 'Check [a-z]{3,8}' } } }])
export const waitForPage = actions(() => ['Wait']).when(() => !ready.current)
export const inspectOverlay = weighted([
  [12, clicks('.review-submit-form .rf-radio')],
  [12, clicks('.review-submit-footer button')],
  [14, clicks('.rf-command-option, .rf-drawer-close')],
  [4, keys('Escape')],
  [3, 'Wait'],
]).when(() => ready.current && review.current.overlay)

export const explore = weighted([
  [6, clicks('.review-tabs-wrap .rf-tab[aria-selected="false"]')],
  [
    10,
    clicks('.review-header .rf-segment, .review-header-controls button[aria-haspopup="dialog"]'),
  ],
  [7, clicks('.review-check-row, .rf-merge-readiness-gate-btn')],
  [18, keys('Escape').when(() => review.current.filtering)],
  [10, clicks('.review-sidebar-search input, .review-split .rf-empty-state button')],
  [35, filter.when(() => review.current.filtering && !review.current.query)],
  [10, clicks('[data-item-type="file"]', '.review-tree-wrap file-tree-container')],
  [12, clicks('.rf-diff-minimap-marker, .rf-diff-minimap-jumps button:enabled')],
  [
    12,
    keys('J', 'K', 'V', 'U', 'S').when(
      () => review.current.filesTab && !review.current.filtering && !review.current.composing,
    ),
  ],
  [16, clicks('.review-file-actions button, .review-file-card .rf-diff-collapse')],
  [25, clicks('.rf-comment-header-actions button, .rf-comment-suggestion-header button:enabled')],
  [28, clicks('.review-draft-comment textarea, .rf-comment-reply textarea')],
  [65, note.when(() => review.current.composing && review.current.empty)],
  [9, clicks('.review-draft-actions button[type="button"]')],
  [55, clicks('.review-file-card button[type="submit"]:enabled')],
  [6, reveal('.review-header')],
  [5, reveal('.review-tabs-wrap .rf-tabs-list')],
  [
    7,
    actions(() => [
      reveal('.review-sidebar-search'),
      reveal('.rf-diff-minimap'),
      reveal('.rf-comment-header'),
      reveal('.rf-comment-reply'),
    ]).when(() => review.current.filesTab),
  ],
  [
    12,
    actions(() => [reveal('.review-draft-comment')]).when(
      () => review.current.draft && review.current.filesTab,
    ),
  ],
  [1, 'Reload'],
]).when(() => ready.current && !review.current.overlay)
