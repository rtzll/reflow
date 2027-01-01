import { AdminWorkspace } from '../public/workspace.tsx'
import {
  initialApiKeys,
  initialAuditEvents,
  initialMembers,
  initialSettings,
} from '../public/fixtures.ts'

export function App() {
  return () => (
    <AdminWorkspace
      initialSettings={initialSettings}
      initialKeys={initialApiKeys}
      initialMembers={initialMembers}
      initialAudit={initialAuditEvents}
    />
  )
}
