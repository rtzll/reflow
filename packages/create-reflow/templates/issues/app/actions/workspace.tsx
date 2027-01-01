import { IssueTracker } from '../public/issue-tracker.tsx'
import { issues } from '../public/fixtures.ts'

export function App() {
  return () => <IssueTracker initialIssues={issues} />
}
