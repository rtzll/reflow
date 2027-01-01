import { prerenderDiff } from '@rtzll/reflow/diffs/ssr'
import { prerenderFileTree } from '@rtzll/reflow/trees/ssr'
import { prerenderDiagram } from '@rtzll/reflow/diagrams/ssr'
import { ReviewWorkspace } from '../public/workspace.tsx'
import {
  buildReviewTreeDecorations,
  buildReviewTreeGitStatus,
  pullRequest,
  reviewFiles,
  seedActivity,
  seedChecks,
  seedThreads,
} from '../public/fixtures.ts'

// These fixtures are static. For live data, scope the results to the current revision.
const diffs = Object.fromEntries(
  await Promise.all(
    reviewFiles.map(async (file) => {
      const { prerenderedHTML } = await prerenderDiff({
        oldFile: file.oldFile,
        newFile: file.newFile,
        wrap: true,
        lineAnnotations: seedThreads
          .filter((thread) => thread.filePath === file.path)
          .map(({ side, lineNumber, id }) => ({ side, lineNumber, metadata: { id } })),
      })
      return [file.path, prerenderedHTML]
    }),
  ),
)
const tree = prerenderFileTree({
  id: 'review-files-tree',
  paths: reviewFiles.map((file) => file.path),
  defaultValue: reviewFiles[0]?.path,
  gitStatus: buildReviewTreeGitStatus(reviewFiles),
  rowDecorations: buildReviewTreeDecorations(reviewFiles, new Set(), seedThreads),
  size: 'compact',
})
const diagrams = { [pullRequest.diagram.trim()]: prerenderDiagram(pullRequest.diagram).svg }

export function App() {
  return () => (
    <ReviewWorkspace
      pullRequest={pullRequest}
      files={[...reviewFiles]}
      initialThreads={seedThreads.map((thread) => ({ ...thread, comments: [...thread.comments] }))}
      checks={[...seedChecks]}
      initialActivity={[...seedActivity]}
      prerenderedDiffs={diffs}
      prerenderedTree={tree}
      prerenderedDiagrams={diagrams}
    />
  )
}
