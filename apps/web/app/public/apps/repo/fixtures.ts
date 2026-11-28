import type {
  CodeBlameLine,
  HeatmapCell,
  MergeQueueEntry,
  ProportionSegment,
  ReactionItem,
  ShortcutSheetItem,
  TreeItem,
} from '@rtzll/reflow'

export interface RepoFile {
  path: string
  language: string
  size: string
  lines: number
  code: string
  blame: readonly CodeBlameLine[]
}

export interface RepoCommit {
  sha: string
  date: string
  author: string
  scope: string
  subject: string
  additions: number
  deletions: number
}

export const repoTree: readonly TreeItem[] = [
  {
    value: 'packages',
    label: 'packages/reflow/src',
    children: [
      { value: 'packages/reflow/src/code-browser.tsx', label: 'code-browser.tsx' },
      { value: 'packages/reflow/src/merge-queue.tsx', label: 'merge-queue.tsx' },
      { value: 'packages/reflow/src/virtual-list.tsx', label: 'virtual-list.tsx' },
    ],
  },
  {
    value: 'tools',
    label: 'tools',
    children: [{ value: 'tools/release.ts', label: 'release.ts' }],
  },
]

export const repoFiles: Record<string, RepoFile> = {
  'packages/reflow/src/code-browser.tsx': {
    path: 'packages/reflow/src/code-browser.tsx',
    language: 'tsx',
    size: '8.4 KB',
    lines: 18,
    code: [
      "import { on, type Handle } from 'remix/component'",
      "import { CopyChip } from './copy-chip.tsx'",
      "import { RelativeTime } from './relative-time.tsx'",
      '',
      'export interface CodeLineRange {',
      '  start: number',
      '  end: number',
      '}',
      '',
      'export function formatLineAnchor(range: CodeLineRange): string {',
      '  const low = Math.min(range.start, range.end)',
      '  const high = Math.max(range.start, range.end)',
      '  return low === high ? `#L${low}` : `#L${low}-L${high}`',
      '}',
      '',
      'export function CodeBrowser(handle: Handle<CodeBrowserProps>) {',
      '  // Shift+Click extends the active anchor and updates the permalink chip.',
      '  return () => <section class="rf-code-browser" />',
      '}',
    ].join('\n'),
    blame: [
      {
        line: 1,
        sha: 'cef8e38',
        author: 'Mina Ortiz',
        date: '2026-11-24T14:12:00Z',
        summary: 'feat(components): add StackGraph, MergeReadiness, DiffMinimap, and CodeBrowser',
        heat: 0.9,
      },
      {
        line: 5,
        sha: 'cef8e38',
        author: 'Mina Ortiz',
        date: '2026-11-24T14:12:00Z',
        summary: 'Define CodeLineRange anchor type',
        heat: 0.9,
      },
      {
        line: 10,
        sha: 'c6d185c',
        author: 'Leo Park',
        date: '2026-11-25T16:40:00Z',
        summary: 'refactor(web): dogfood Wave 16 and Wave 17 components',
        heat: 1,
      },
      {
        line: 16,
        sha: 'ef84bba',
        author: 'Iris Chen',
        date: '2026-11-28T17:04:00Z',
        summary: 'feat(reflow): add chat, code, and projects domain subpath entries',
        heat: 1,
      },
    ],
  },
  'packages/reflow/src/merge-queue.tsx': {
    path: 'packages/reflow/src/merge-queue.tsx',
    language: 'tsx',
    size: '5.1 KB',
    lines: 14,
    code: [
      "import { on, type Handle } from 'remix/component'",
      "import { Badge } from './badge.tsx'",
      "import { ProportionBar } from './proportion-bar.tsx'",
      '',
      "export type MergeQueueStatus = 'merging' | 'testing' | 'queued' | 'failed' | 'merged'",
      '',
      'export function MergeQueue(handle: Handle<MergeQueueProps>) {',
      '  return () => {',
      '    const { entries } = handle.props',
      '    return (',
      '      <section class="rf-merge-queue" aria-label="Merge queue">',
      '        <ol class="rf-merge-queue-list">{entries.length} PRs</ol>',
      '      </section>',
      '    )',
      '  }',
      '}',
    ].join('\n'),
    blame: [
      {
        line: 1,
        sha: 'ef24609',
        author: 'Sam Reed',
        date: '2026-11-23T11:30:00Z',
        summary: 'feat(components): add TestReport, MatrixGrid, MergeQueue, SizeDelta',
        heat: 0.75,
      },
      {
        line: 7,
        sha: 'ef24609',
        author: 'Sam Reed',
        date: '2026-11-23T11:30:00Z',
        summary: 'Render speculative merge batches with check progress',
        heat: 0.75,
      },
    ],
  },
  'packages/reflow/src/virtual-list.tsx': {
    path: 'packages/reflow/src/virtual-list.tsx',
    language: 'tsx',
    size: '4.9 KB',
    lines: 12,
    code: [
      "import { computeVirtualRange, scrollOffsetForIndex } from './behaviors/virtualizer.ts'",
      '',
      'export function VirtualList<T>(handle: Handle<VirtualListProps<T>>) {',
      '  let scrollTop = 0',
      '  return () => {',
      '    const range = computeVirtualRange({',
      '      count: handle.props.items.length,',
      '      itemHeight: handle.props.itemHeight,',
      '      viewportHeight: 320,',
      '      scrollTop,',
      '    })',
      '    return <div data-visible-count={range.end - range.start} />',
      '  }',
      '}',
    ].join('\n'),
    blame: [
      {
        line: 1,
        sha: '7845cb2',
        author: 'Mina Ortiz',
        date: '2026-11-21T09:05:00Z',
        summary: 'feat(components): add VirtualList and pure virtualizer behavior',
        heat: 0.55,
      },
    ],
  },
  'tools/release.ts': {
    path: 'tools/release.ts',
    language: 'ts',
    size: '6.2 KB',
    lines: 10,
    code: [
      '// Verify version parity, pack tarballs, and publish with npm provenance.',
      'export function assertReleaseReady(version: string, committed: boolean) {',
      '  if (!committed) throw new Error(`Version ${version} must be committed before release.`)',
      '  return {',
      '    packages: ["@rtzll/reflow", "@rtzll/create-reflow"],',
      '    provenance: true,',
      '    tag: `v${version}`,',
      '  }',
      '}',
    ].join('\n'),
    blame: [
      {
        line: 1,
        sha: 'a3d9292',
        author: 'Iris Chen',
        date: '2026-11-27T18:55:00Z',
        summary: 'chore(release): bump to 0.22.0',
        heat: 1,
      },
    ],
  },
}

export const repoLanguages: readonly ProportionSegment[] = [
  { id: 'ts', label: 'TypeScript', value: 74.2, tone: 'accent' },
  { id: 'css', label: 'CSS', value: 21.4, tone: 'info' },
  { id: 'md', label: 'Markdown', value: 3.1, tone: 'success' },
  { id: 'json', label: 'Config', value: 1.3, tone: 'neutral' },
]

const heatmapCounts = [
  1, 3, 2, 0, 4, 2, 1, 2, 5, 3, 6, 4, 2, 0, 3, 4, 7, 5, 2, 1, 0, 4, 6, 8, 5, 3, 1, 2, 2, 5, 6, 9, 4,
  2, 1, 3, 7, 6, 8, 5, 2, 0, 4, 5, 11, 7, 6, 3, 1, 2, 6, 8, 9, 5, 2, 1, 3, 7, 10, 8, 6, 3, 1, 4, 6,
  9, 12, 7, 4, 2, 5, 8, 11, 9, 6, 3, 1, 4, 9, 12, 10, 7, 5, 3,
]

export const commitHeatmap: readonly HeatmapCell[] = heatmapCounts.map((count, index) => {
  const base = Date.UTC(2026, 8, 6) + index * 86_400_000
  const date = new Date(base).toISOString().slice(0, 10)
  return { date, count }
})

export const initialMergeQueue: readonly MergeQueueEntry[] = [
  {
    id: 'mq-482',
    ref: '#482',
    title: 'perf(web): ship per-app domain stylesheets and isolated client builds',
    author: 'Mina Ortiz',
    status: 'merging',
    batch: 'Batch A · speculative',
    checksPassed: 14,
    checksTotal: 14,
    eta: '~35s',
  },
  {
    id: 'mq-485',
    ref: '#485',
    title: 'feat(reflow): add chat, code, and projects domain subpath entries',
    author: 'Iris Chen',
    status: 'testing',
    batch: 'Batch A · speculative',
    checksPassed: 11,
    checksTotal: 14,
    eta: '~2m',
  },
  {
    id: 'mq-489',
    ref: '#489',
    title: 'feat(web): wire InlinePropertyPicker and LabelPicker into Issue Tracker',
    author: 'Leo Park',
    status: 'queued',
    batch: 'Batch B',
    checksPassed: 6,
    checksTotal: 14,
    eta: '~5m',
  },
  {
    id: 'mq-491',
    ref: '#491',
    title: 'feat(web): add Sparkline and LineChart trend view to Analytics',
    author: 'Sam Reed',
    status: 'queued',
    batch: 'Batch B',
    checksPassed: 4,
    checksTotal: 14,
    eta: '~7m',
  },
]

export const initialReleaseReactions: readonly ReactionItem[] = [
  { emoji: '🚀', label: 'Rocket', count: 18, reacted: true, users: ['Mina Ortiz', 'Leo Park'] },
  { emoji: '👍', label: 'Thumbs up', count: 11, reacted: false, users: ['Iris Chen'] },
  { emoji: '🎉', label: 'Celebrate', count: 7, reacted: false, users: ['Sam Reed'] },
]

const commitAuthors = ['Mina Ortiz', 'Leo Park', 'Iris Chen', 'Sam Reed']
const commitScopes = ['reflow', 'web', 'create-reflow', 'docs', 'ci']
const commitVerbs = [
  'feat(reflow): refine spring settlement timing for',
  'perf(web): split domain stylesheet chunks for',
  'fix(reflow): preserve keyboard focus return in',
  'test(web): cover mobile density and reduced motion in',
  'docs: document native FormData keys and reset for',
]
const commitTargets = [
  'CodeBrowser blame gutter',
  'MergeQueue batch progress',
  'VirtualList range clamping',
  'FloatingActionBar Escape handling',
  'InlinePropertyPicker radio selection',
  'ActivityHeatmap arrow scrubbing',
  'ProportionBar legend formatting',
  'ShortcutSheet chord matching',
  'ReactionBar picker placement',
  'ResizableGroup pane collapse',
]

export const seedCommits: readonly RepoCommit[] = Array.from({ length: 120 }, (_, index) => {
  const dayIndex = commitHeatmap.length - 1 - Math.floor(index / 2)
  const date = commitHeatmap[Math.max(0, dayIndex)]?.date ?? '2026-11-28'
  const sha = (0x812971e - index * 0x13b7).toString(16).slice(-7).padStart(7, '0')
  return {
    sha,
    date,
    author: commitAuthors[index % commitAuthors.length]!,
    scope: commitScopes[index % commitScopes.length]!,
    subject: `${commitVerbs[index % commitVerbs.length]} ${commitTargets[index % commitTargets.length]}`,
    additions: 12 + ((index * 17) % 140),
    deletions: 3 + ((index * 7) % 45),
  }
})

export const repoShortcuts: readonly ShortcutSheetItem[] = [
  { keys: ['g', 'c'], label: 'Go to Code browser', group: 'Navigation' },
  { keys: ['g', 'm'], label: 'Go to Merge queue', group: 'Navigation' },
  { keys: ['g', 'h'], label: 'Go to Commit history', group: 'Navigation' },
  { keys: '?', label: 'Open keyboard shortcuts', group: 'General' },
  { keys: 'Shift+Click', label: 'Extend line range anchor (#L10-L14)', group: 'Code browser' },
  { keys: 'Escape', label: 'Clear selected commits', group: 'Commit history' },
]
