// Domain entry for code review, CI, and telemetry components (pairs with @rtzll/reflow/code.css).
export {
  ActivityHeatmap,
  computeHeatmapLevel,
  type ActivityHeatmapProps,
  type HeatmapCell,
  type HeatmapLevel,
  type HeatmapTone,
} from './activity-heatmap.tsx'
export {
  CodeBlock,
  type CodeBlockProps,
  type CodeLine,
  type CodeToken,
  type HighlightedCode,
} from './code-block.tsx'
export {
  CodeBrowser,
  formatLineAnchor,
  type CodeBlameLine,
  type CodeBrowserProps,
  type CodeLineRange,
} from './code-browser.tsx'
export {
  CommentThread,
  type CommentAuthor,
  type CommentEntry,
  type CommentSuggestion,
  type CommentThreadProps,
} from './comment-thread.tsx'
export { DiffMinimap, type DiffMinimapFile, type DiffMinimapProps } from './diff-minimap.tsx'
export { DiffStat, computeDiffStatBlocks, type DiffStatProps } from './diff-stat.tsx'
export {
  LogViewer,
  type LogEntry,
  type LogGroup,
  type LogLevel,
  type LogLineRange,
  type LogStepStatus,
  type LogViewerProps,
} from './log-viewer.tsx'
export {
  MatrixGrid,
  type MatrixAxisItem,
  type MatrixCell,
  type MatrixCellStatus,
  type MatrixGridProps,
} from './matrix-grid.tsx'
export {
  MergeQueue,
  type MergeQueueEntry,
  type MergeQueueProps,
  type MergeQueueStatus,
} from './merge-queue.tsx'
export {
  MergeReadiness,
  type MergeGate,
  type MergeGateItem,
  type MergeGateStatus,
  type MergeReadinessProps,
  type MergeReadinessStatus,
} from './merge-readiness.tsx'
export { ObjectInspector, type ObjectInspectorProps } from './object-inspector.tsx'
export {
  PipelineGraph,
  type PipelineGraphProps,
  type PipelineJob,
  type PipelineJobStatus,
} from './pipeline-graph.tsx'
export {
  SizeDelta,
  computeSizeDelta,
  formatBytes,
  type SizeDeltaItem,
  type SizeDeltaProps,
  type SizeDeltaTone,
} from './size-delta.tsx'
export {
  StackGraph,
  type StackCheckStatus,
  type StackGraphProps,
  type StackNode,
  type StackNodeStatus,
  type StackReviewStatus,
} from './stack-graph.tsx'
export {
  StatusStrip,
  type StatusStripItem,
  type StatusStripProps,
  type StatusStripState,
} from './status-strip.tsx'
export {
  Terminal,
  parseAnsiLine,
  stripAnsi,
  type AnsiSpan,
  type TerminalProps,
  type TerminalStatus,
} from './terminal.tsx'
export {
  TestReport,
  type TestCaseResult,
  type TestCaseStatus,
  type TestReportProps,
} from './test-report.tsx'
export {
  Waterfall,
  formatDurationMs,
  type WaterfallProps,
  type WaterfallSpan,
  type WaterfallStatus,
} from './waterfall.tsx'
