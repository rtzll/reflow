import {
  Badge,
  Button,
  CopyChip,
  Icon,
  Input,
  Kbd,
  MetadataList,
  ProportionBar,
  ReactionBar,
  RelativeTime,
  ResizableGroup,
  ShortcutSheet,
  Tabs,
  Toaster,
  Tree,
  VirtualList,
  attachKeymap,
  toast,
  type CodeLineRange,
  type HeatmapCell,
  type MergeQueueEntry,
  type ReactionItem,
} from '@rtzll/reflow'
import { ActivityHeatmap, CodeBrowser, MergeQueue } from '@rtzll/reflow/code'
import { FloatingActionBar } from '@rtzll/reflow/projects'
import { clientEntry, on, ref, type Handle } from 'remix/component'
import {
  commitHeatmap,
  repoFiles,
  repoLanguages,
  repoShortcuts,
  repoTree,
  type RepoCommit,
} from './fixtures.ts'

export interface RepoWorkspaceProps {
  releaseTag: string
  initialQueue: readonly MergeQueueEntry[]
  initialReactions: readonly ReactionItem[]
  commits: readonly RepoCommit[]
}

export const RepoWorkspace = clientEntry(
  import.meta.url,
  function RepoWorkspace(handle: Handle<RepoWorkspaceProps>) {
    let tab = 'code'
    let activeFile = 'packages/reflow/src/code-browser.tsx'
    let selectedRange: CodeLineRange | null = { start: 10, end: 14 }
    let queue = [...handle.props.initialQueue]
    let reactions = [...handle.props.initialReactions]
    let commitFilter = ''
    let dateFilter: string | null = null
    let selectedShas = new Set<string>()
    let shortcutsOpen = false
    const paneSizes = [22, 54, 24] as const
    let stacked = false

    const mountKeymap = ref<HTMLElement>((_node, signal) => {
      const mobile = matchMedia('(max-width: 820px)')
      function syncLayout() {
        if (stacked === mobile.matches) return
        stacked = mobile.matches
        void handle.update()
      }
      mobile.addEventListener('change', syncLayout, { signal })
      syncLayout()

      attachKeymap(
        document,
        [
          {
            keys: ['g', 'c'],
            label: 'Go to Code browser',
            handler: () => {
              tab = 'code'
              void handle.update()
            },
          },
          {
            keys: ['g', 'm'],
            label: 'Go to Merge queue',
            handler: () => {
              tab = 'queue'
              void handle.update()
            },
          },
          {
            keys: ['g', 'h'],
            label: 'Go to Commit history',
            handler: () => {
              tab = 'commits'
              void handle.update()
            },
          },
        ],
        signal,
      )
    })

    function toggleReaction(emoji: string, nextReacted: boolean) {
      const existing = reactions.find((item) => item.emoji === emoji)
      if (existing) {
        reactions = reactions
          .map((item) =>
            item.emoji === emoji
              ? {
                  ...item,
                  reacted: nextReacted,
                  count: Math.max(0, item.count + (nextReacted ? 1 : -1)),
                }
              : item,
          )
          .filter((item) => item.count > 0)
      } else if (nextReacted) {
        reactions = [...reactions, { emoji, label: emoji, count: 1, reacted: true }]
      }
      void handle.update()
    }

    function toggleCommit(sha: string) {
      const next = new Set(selectedShas)
      if (next.has(sha)) next.delete(sha)
      else next.add(sha)
      selectedShas = next
      void handle.update()
    }

    function clearSelection() {
      selectedShas = new Set()
      void handle.update()
    }

    function removeFromQueue(entry: MergeQueueEntry) {
      queue = queue
        .filter((item) => item.id !== entry.id)
        .map((item, index) => {
          if (index === 0 && item.status !== 'merging') {
            return { ...item, status: 'merging', checksPassed: item.checksTotal ?? 14, eta: '~20s' }
          }
          if (index === 1 && item.status === 'queued') {
            return { ...item, status: 'testing', eta: '~2m' }
          }
          return item
        })
      void handle.update()
    }

    function advanceQueue() {
      const landed = queue.find((item) => item.status === 'merging')
      if (landed) {
        removeFromQueue(landed)
        toast.success(`Merged ${landed.ref} into main`, { description: landed.title })
        return
      }
      toast('Merge queue is already clear')
    }

    return () => {
      const { releaseTag } = handle.props
      const file = repoFiles[activeFile] ?? repoFiles['packages/reflow/src/code-browser.tsx']!
      const needle = commitFilter.trim().toLowerCase()
      const filteredCommits = handle.props.commits.filter((commit) => {
        if (dateFilter && commit.date !== dateFilter) return false
        if (!needle) return true
        return (
          commit.sha.includes(needle) ||
          commit.subject.toLowerCase().includes(needle) ||
          commit.author.toLowerCase().includes(needle) ||
          commit.scope.toLowerCase().includes(needle)
        )
      })

      const fileTreePane = (
        <div class="repo-pane">
          <div class="repo-pane-head">
            <span>Files</span>
            <Badge color="gray">{Object.keys(repoFiles).length}</Badge>
          </div>
          <Tree
            label="Repository files"
            size="compact"
            items={repoTree}
            defaultExpanded={['packages', 'tools']}
            value={activeFile}
            onValueChange={(next) => {
              if (next in repoFiles) {
                activeFile = next
                selectedRange = null
                void handle.update()
              }
            }}
          />
        </div>
      )

      const browserPane = (
        <div class="repo-pane repo-pane-code">
          <CodeBrowser
            filename={file.path}
            refName="main"
            language={file.language}
            code={file.code}
            blame={file.blame}
            defaultShowBlame
            selectedRange={selectedRange}
            onSelectRange={(range) => {
              selectedRange = range
              void handle.update()
            }}
            size="compact"
          />
        </div>
      )

      const inspectorPane = (
        <div class="repo-pane repo-inspector">
          <div class="repo-pane-head">
            <span>About</span>
            <Badge color="green">Public</Badge>
          </div>
          <p class="repo-about-copy">
            Native Remix 3 UI library with spring motion, fluid hover, and domain-scoped assets.
          </p>
          <MetadataList
            size="compact"
            items={[
              {
                id: 'release',
                label: 'Latest',
                value: <CopyChip value={releaseTag} size="compact" />,
              },
              {
                id: 'updated',
                label: 'Updated',
                value: <RelativeTime date="2026-11-28T16:45:00Z" now="2026-11-28T17:50:00Z" />,
              },
              { id: 'file-size', label: 'File size', value: file.size },
              { id: 'license', label: 'License', value: 'MIT' },
            ]}
          />
          <div class="repo-languages">
            <h2 class="repo-subhead">Languages</h2>
            <ProportionBar
              label="Repository languages"
              segments={repoLanguages}
              size="compact"
              formatValue={(_v, pct) => `${pct.toFixed(1)}%`}
            />
          </div>
        </div>
      )

      return (
        <article class="repo-workspace" mix={mountKeymap}>
          <header class="repo-header">
            <div class="repo-title-group">
              <div class="repo-title-row">
                <h1>rtzll / reflow</h1>
                <Badge color="blue">{releaseTag}</Badge>
              </div>
              <p class="repo-subtitle">
                Browse source with git-blame heat, manage the speculative merge train, and inspect
                commit cadence.
              </p>
            </div>
            <div class="repo-header-actions">
              <CopyChip value="main" label="Branch" size="compact" />
              <Button
                variant="secondary"
                size="compact"
                mix={on('click', () => {
                  shortcutsOpen = true
                  void handle.update()
                })}
              >
                Shortcuts <Kbd size="compact">?</Kbd>
              </Button>
              <ShortcutSheet
                shortcuts={repoShortcuts}
                open={shortcutsOpen}
                onOpenChange={(next) => {
                  shortcutsOpen = next
                  void handle.update()
                }}
              />
            </div>
          </header>

          <Tabs
            label="Repository views"
            value={tab}
            onValueChange={(next) => {
              tab = next
              void handle.update()
            }}
            items={[
              {
                value: 'code',
                label: 'Code',
                panel: (
                  <div class="repo-code-stage">
                    <ResizableGroup
                      label="Repository layout"
                      class="repo-resizable"
                      collapsed={stacked ? [] : undefined}
                      values={stacked ? paneSizes : undefined}
                      panes={[
                        {
                          id: 'files',
                          label: 'Files',
                          defaultSize: paneSizes[0],
                          min: 15,
                          max: 35,
                          collapsible: true,
                          content: fileTreePane,
                        },
                        {
                          id: 'viewer',
                          label: 'Code viewer',
                          defaultSize: paneSizes[1],
                          min: 35,
                          content: browserPane,
                        },
                        {
                          id: 'inspector',
                          label: 'Inspector',
                          defaultSize: paneSizes[2],
                          min: 18,
                          max: 38,
                          collapsible: true,
                          content: inspectorPane,
                        },
                      ]}
                    />
                  </div>
                ),
              },
              {
                value: 'queue',
                label: `Merge queue (${queue.length})`,
                panel: (
                  <div class="repo-queue-stage">
                    <div class="repo-queue-toolbar">
                      <div>
                        <h2 class="repo-section-title">Speculative merge train</h2>
                        <p class="repo-section-note">
                          Batches verify against main in parallel and merge in deterministic order.
                        </p>
                      </div>
                      <Button
                        variant="primary"
                        size="compact"
                        disabled={queue.length === 0}
                        mix={on('click', advanceQueue)}
                      >
                        Advance train
                      </Button>
                    </div>
                    <MergeQueue
                      entries={queue}
                      onRemove={(entry) => {
                        removeFromQueue(entry)
                        toast.warning(`Dequeued ${entry.ref}`, { description: entry.title })
                      }}
                      onSelect={(entry) =>
                        toast(`${entry.ref} · ${entry.status}`, { description: entry.title })
                      }
                    />
                    <section class="repo-release-card" aria-label="Latest release">
                      <div class="repo-release-head">
                        <div class="repo-release-title-row">
                          <h3>{releaseTag}</h3>
                          <Badge color="green">Latest</Badge>
                        </div>
                        <a
                          class="repo-section-note"
                          href={`https://github.com/rtzll/reflow/releases/tag/${releaseTag}`}
                        >
                          Release notes and downloads
                        </a>
                      </div>
                      <ReactionBar
                        label="Release reactions"
                        reactions={reactions}
                        onToggle={toggleReaction}
                        size="compact"
                      />
                    </section>
                  </div>
                ),
              },
              {
                value: 'commits',
                label: `Commits (${filteredCommits.length})`,
                panel: (
                  <div
                    class="repo-commits-stage"
                    mix={on('keydown', (event) => {
                      if (event.key !== 'Escape' || event.defaultPrevented || !selectedShas.size)
                        return
                      if (
                        event.target instanceof HTMLInputElement &&
                        event.target.type === 'search'
                      )
                        return
                      event.preventDefault()
                      clearSelection()
                    })}
                  >
                    <ActivityHeatmap
                      label="12-week commit cadence"
                      cells={commitHeatmap}
                      unit="commits"
                      tone="success"
                      onSelectCell={(cell: HeatmapCell) => {
                        dateFilter = dateFilter === cell.date ? null : cell.date
                        void handle.update()
                      }}
                    />
                    <div class="repo-commits-bar">
                      <Input
                        type="search"
                        size="compact"
                        aria-label="Filter commits"
                        placeholder="Filter by SHA, author, or subject…"
                        value={commitFilter}
                        mix={on('input', (event) => {
                          commitFilter = event.currentTarget.value
                          void handle.update()
                        })}
                      />
                      {dateFilter && (
                        <Button
                          variant="secondary"
                          size="compact"
                          mix={on('click', () => {
                            dateFilter = null
                            void handle.update()
                          })}
                        >
                          Date: {dateFilter}
                          <Icon name="x" size={12} />
                        </Button>
                      )}
                    </div>
                    <VirtualList
                      label="Commit history"
                      items={filteredCommits}
                      itemHeight={52}
                      height={364}
                      getKey={(commit) => commit.sha}
                      renderItem={(commit) => {
                        const checked = selectedShas.has(commit.sha)
                        return (
                          <div class="repo-commit-row" data-selected={checked ? 'true' : undefined}>
                            <input
                              type="checkbox"
                              class="repo-commit-check"
                              aria-label={`Select commit ${commit.sha}`}
                              checked={checked}
                              mix={on('change', () => toggleCommit(commit.sha))}
                            />
                            <div class="repo-commit-main">
                              <strong class="repo-commit-subject">{commit.subject}</strong>
                              <span class="repo-commit-meta">
                                {commit.author} · {commit.date} · +{commit.additions} / −
                                {commit.deletions}
                              </span>
                            </div>
                            <CopyChip value={commit.sha} size="compact" />
                          </div>
                        )
                      }}
                    />
                    <FloatingActionBar
                      label="Selected commit actions"
                      count={selectedShas.size}
                      position="sticky"
                      onClear={clearSelection}
                      actions={
                        <>
                          <Button
                            variant="primary"
                            size="compact"
                            mix={on('click', () => {
                              const count = selectedShas.size
                              clearSelection()
                              toast.success(
                                `Queued ${count} ${count === 1 ? 'commit' : 'commits'} for cherry-pick`,
                              )
                            })}
                          >
                            Cherry-pick to release
                          </Button>
                        </>
                      }
                    />
                  </div>
                ),
              },
            ]}
          />
          <Toaster position="bottom-right" />
        </article>
      )
    }
  },
)
