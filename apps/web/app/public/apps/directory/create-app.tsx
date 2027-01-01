import { clientEntry, type Handle } from 'remix/component'
import { DesignDialog } from '../../install-prompt.tsx'

// Keep the dialog in the directory's own Remix browser bundle. The directory
// always renders rounded corners, but exports the visitor's saved shape.
export const CreateApp = clientEntry(
  import.meta.url,
  function CreateApp(handle: Handle<{ savedShape: string }>) {
    return () => <DesignDialog savedShape={handle.props.savedShape} />
  },
)
