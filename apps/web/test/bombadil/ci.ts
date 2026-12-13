import { always, eventually } from '@antithesishq/bombadil'
import { actions, extract, weighted } from '@antithesishq/bombadil/browser'
import { clicks, keys, ready, reveal } from './actions.ts'

export * from '@antithesishq/bombadil/browser/defaults/properties'

const pipeline = extract(({ document }) => {
  const run = document.querySelector('.ci-title-row')
  const history = document.querySelector('[data-strip-id][aria-selected="true"]')
  const job = document.querySelector('.ci-job-row[aria-current="true"]')
  const name = job?.querySelector('.ci-job-name')?.textContent
  const graph = document.querySelector('[data-pipeline-job][aria-pressed="true"]')
  const titles = [...document.querySelectorAll('.ci-workspace .rf-log-title')]
  const artifact = document
    .querySelector('.ci-tree-card file-tree-container')
    ?.shadowRoot?.querySelector('[data-item-type="file"][aria-selected="true"]')
    ?.getAttribute('data-item-path')
  const preview = document.querySelector('.ci-artifacts-grid .rf-code-filename')
  return {
    id: run?.querySelector('.ci-run-number')?.textContent ?? '',
    status: run?.querySelector('.rf-badge')?.textContent.toLowerCase() ?? '',
    selected: history?.getAttribute('data-strip-id') ?? '',
    state: history?.getAttribute('data-status') ?? '',
    rerunning: !!document.querySelector('.ci-header-controls button[aria-busy="true"]'),
    retryStatus:
      document.querySelector('[data-strip-id="4577"]')?.getAttribute('data-status') ?? '',
    logs:
      !!name && titles.length === 2 && titles.every((title) => title.textContent.includes(name)),
    graph:
      !document.querySelector('[data-pipeline-job]') ||
      (graph?.querySelector('.rf-pipeline-node-name')?.textContent === name &&
        graph?.getAttribute('data-status') === job?.getAttribute('data-status')),
    artifactMatches:
      !artifact ||
      (artifact.endsWith('.patch')
        ? !!document.querySelector('.ci-artifacts-grid .rf-diff-view')
        : preview?.textContent === artifact),
    focused: !!document.activeElement?.matches(
      '[data-pipeline-job], [data-strip-id], [data-waterfall-id]',
    ),
    panel: document.querySelector('.ci-workspace .rf-tab[aria-selected="true"]')?.textContent ?? '',
  }
})

export const pipelineLoads = eventually(() => ready.current && !!pipeline.current.id).within(
  5,
  'seconds',
)
export const runMatchesHistory = always(() => {
  const { id, status, selected, state, rerunning } = pipeline.current
  return (
    !ready.current ||
    (id === '#' + selected && status === state && rerunning === (status === 'running'))
  )
})
export const jobMatchesLogs = always(
  () => !ready.current || (pipeline.current.graph && pipeline.current.logs),
)
export const selectedArtifactIsPreviewed = always(() => pipeline.current.artifactMatches)
export const rerunCompletes = always(
  () =>
    pipeline.current.retryStatus !== 'running' ||
    eventually(() => pipeline.current.retryStatus === 'passed').within(3, 'seconds'),
)

export const waitForPage = actions(() => ['Wait']).when(() => !ready.current)
export const explore = weighted([
  [10, clicks('.ci-workspace .rf-tab:not([aria-selected="true"])')],
  [10, clicks('[data-strip-id="4577"], [data-strip-id="4578"]')],
  [3, clicks('.ci-header-controls > button:last-child:enabled')],
  [15, clicks('[data-pipeline-job], .ci-job-row, .ci-step-row, .ci-rail-toggle')],
  [14, clicks('[data-waterfall-id], .rf-waterfall-toggle')],
  [12, keys('Left', 'Right', 'Up', 'Down', 'Enter').when(() => pipeline.current.focused)],
  [8, clicks('.ci-failure-actions button, .rf-log-group-header, .rf-log-fields-toggle')],
  [9, clicks('.rf-log-filters button, .rf-log-field-chip, .rf-log-facet-clear')],
  [14, clicks('[data-item-type="file"]', '.ci-tree-card file-tree-container')],
  [
    8,
    clicks('.ci-artifacts-grid .rf-segment, .ci-workspace .rf-data-sort, .rf-test-report-filter'),
  ],
  [5, reveal('.ci-header')],
  [4, reveal('.ci-workspace .rf-tabs-list')],
  [
    7,
    actions(() => [reveal('.ci-job-rail'), reveal('.ci-log-column')]).when(
      () => pipeline.current.panel === 'Graph & logs',
    ),
  ],
  [
    8,
    actions(() => [reveal('.ci-tree-card')]).when(
      () => pipeline.current.panel === 'Suites & artifacts',
    ),
  ],
]).when(ready)
