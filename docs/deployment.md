# Website build and deployment

The Cloudflare target hosts the existing `apps/web` showcase: `/` for the gallery, `/docs` and `/docs/:slug` for documentation, and `/apps` and `/apps/:slug` for example workspaces. It needs no database, account binding, or application secret. The library package and the generated starter remain independent of Cloudflare.

## Build and preview locally

Use the Node and pnpm versions described in [development](development.md).

```sh
pnpm install --frozen-lockfile
pnpm preview:web
```

Open `http://127.0.0.1:44101`. This builds the library and website, then serves the packaged Worker and assets locally with Miniflare. It does not upload a Worker or change DNS. Stop it with Ctrl+C. For a different port, build first and run `pnpm --filter @reflow/web preview --port 44102`.

The existing `pnpm dev` command still uses Remix's Node asset server for development. Changes to source require rebuilding before testing the production preview.

## Production build

`pnpm build:web` creates these ignored files under `apps/web/build`:

- `client/`: bundled JavaScript, CSS, fonts, explicitly copied public images, and license notices. This is the only directory uploaded as public static assets.
- `worker/index.js`: the server bundle, containing the existing router, server rendering, and an embedded asset manifest.
- `manifest.json` and `metadata.json`: local build inspection data, outside the public assets directory.

The final step copies only the Worker bundle and public assets into `apps/web/.cloudflare/output` using Cloudflare’s Build Output Specification. The cf CLI deploys that package without rebundling.

The build discovers modules under `app/public` that call `clientEntry(...)`. Keep those calls in browser modules, use `import.meta.url` as the source ID, and export the named component. The build replaces those source URLs with stable, project-relative IDs in both bundles. Function names are preserved because Remix uses them to resolve hydration exports.

For the Worker bundle only, the build replaces `app/assets.ts` with `worker/assets.ts`, replaces `app/code-samples.ts` with `worker/code-samples.ts` (inlining build-time highlighted samples and example sources so the Worker never bundles Shiki), and stubs the client-only drag adapter. This resolves script entries from the generated manifest instead of compiling files at request time. Development continues to use the original asset server. A shared browser module graph keeps the Remix runtime consistent across hydrated entries.

Cloudflare serves static files before invoking the Worker. Hashed assets use immutable caching; server-rendered responses use `private, no-store` because appearance settings can come from cookies. Missing routes and assets return 404, without an SPA fallback. Source maps are disabled. No environment variables are injected into browser code other than the constant production mode.

## Local validation

```sh
pnpm check
pnpm lint
pnpm fmt:check
pnpm --filter @reflow/web exec playwright install chromium
pnpm test:deployment
pnpm --filter @reflow/web deploy:dry-run
pnpm --filter @reflow/web exec remix doctor
```

`test:deployment` rebuilds and starts a temporary local Worker. It checks asset content types and caching, missing and private-file URLs, playground edits, mobile composition, and server rendering with JavaScript disabled. It also checks hydration and overflow on every docs page in desktop dark and mobile light layouts. Set `REFLOW_SCREENSHOT_DIR` to an absolute directory to capture the Button and skill docs in both layouts. The test inspects the bundles for local filesystem paths and verifies that the Node asset compiler is absent from the Worker. The browser and Worker are stopped afterward. CI runs the same checks without Cloudflare credentials.

The dry run checks packaging without uploading anything. These checks do not establish live account permissions, hostname availability, DNS, or TLS behavior.

Run `pnpm --filter @reflow/web types` after changing Worker bindings. Generated types live in the ignored `.cloudflare/types` directory.

## Cloudflare Workers Builds

Use the repository root for both builds. Keep preview URLs and branch previews enabled.

| Target | Build command | Deploy command |
| --- | --- | --- |
| Production | `pnpm build:web` | `pnpm --filter @reflow/web exec cf deploy --prebuilt` |
| Branch previews | `pnpm build:web --preview` | `pnpm --filter @reflow/web exec cf previews deploy --prebuilt` |

The preview flag marks the output as a preview. Rebuild for production before a manual release.

## Keep operator configuration private

`apps/web/cloudflare.config.ts` declares the Worker without account details or a custom domain. The production `workers.dev` URL is disabled. Manage domain assignments in Cloudflare. Use `cf auth login` locally and keep automation credentials in a CI secret store. Keep private hostnames, tokens, local variable files, and generated state out of Git.

To release manually, run `pnpm build:web`, check the package with `pnpm --filter @reflow/web deploy:dry-run`, and run the production deploy command above.

References include [Workers Static Assets](https://developers.cloudflare.com/workers/static-assets/), [Custom Domains](https://developers.cloudflare.com/workers/configuration/routing/custom-domains/), and [cf configuration](https://developers.cloudflare.com/cf/projects/cloudflare-config/).
