# Admin console

Run `pnpm dev` and open the printed URL. Reveal a sample key, rotate it and inspect the audit log. Run `pnpm check` after editing.

`app/actions/workspace.tsx` supplies the fixtures in `app/public/fixtures.ts` to `app/public/workspace.tsx`. The keys, MFA and permissions are simulated. Keep real secrets out of public modules and client props. Implement authenticated, authorized server actions and durable auditing before connecting to real accounts.
