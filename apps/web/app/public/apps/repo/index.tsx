import reflowPackage from '../../../../../../packages/reflow/package.json' with { type: 'json' }
import type { ExampleApp } from '../types.ts'
import { initialMergeQueue, initialReleaseReactions, seedCommits } from './fixtures.ts'
import { RepoWorkspace } from './workspace.tsx'

export const repoApp: ExampleApp = {
  slug: 'repo',
  name: 'Repository Hub',
  description:
    'Browse code with git-blame heat, manage a speculative merge queue, and inspect commit history.',
  render() {
    return (
      <RepoWorkspace
        releaseTag={`v${reflowPackage.version}`}
        initialQueue={initialMergeQueue}
        initialReactions={initialReleaseReactions}
        commits={seedCommits}
      />
    )
  },
}
