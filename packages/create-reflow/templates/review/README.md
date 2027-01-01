# Code review

Run `pnpm dev` and open the printed URL. Browse the sample changes, comment on a file and mark it viewed. Run `pnpm check` after editing.

`app/actions/workspace.tsx` renders the diff, file tree and diagram from `app/public/fixtures.ts`. `app/public/workspace.tsx` owns the interactive review. This demo stores review state in the browser. It never writes to a repository. For live revisions, authorize access on the server, scope pre-rendered results and draft storage to the user and revision, and submit reviews through your own backend.
