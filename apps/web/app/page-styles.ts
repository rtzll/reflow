const fonts = 'app/public/fonts.css'
const site = 'app/public/site.css'
const core = '../../packages/reflow/dist/core.css'
const charts = '../../packages/reflow/dist/charts.css'
const dates = '../../packages/reflow/dist/dates.css'
const chat = '../../packages/reflow/dist/chat.css'
const code = '../../packages/reflow/dist/code.css'
const projects = '../../packages/reflow/dist/projects.css'
const diffs = '../../packages/reflow/dist/diffs.css'
const trees = '../../packages/reflow/dist/trees.css'
const diagrams = '../../packages/reflow/dist/diagrams.css'
const markdown = '../../packages/reflow/dist/markdown.css'

export const showcaseStyles = [
  fonts,
  '../../packages/reflow/dist/styles.css',
  site,
  'app/public/examples.css',
] as const

export const appPageStyles: Record<string, readonly string[]> = {
  directory: [fonts, core, charts, code, site],
  admin: [fonts, core, charts, code, site],
  analytics: [fonts, core, charts, dates, code, site],
  calendar: [fonts, core, dates, site],
  chat: [fonts, core, chat, code, markdown, diffs, site],
  ci: [fonts, core, charts, code, diffs, trees, site],
  issues: [fonts, core, projects, site],
  repo: [fonts, core, charts, code, projects, site],
  review: [fonts, core, code, chat, diffs, trees, diagrams, markdown, site],
}

export function pageStyles(appSlug?: string): readonly string[] {
  if (!appSlug) return showcaseStyles
  return appPageStyles[appSlug] ?? showcaseStyles
}

export const allPageStyles = [
  ...new Set([...showcaseStyles, ...Object.values(appPageStyles).flat()]),
]
