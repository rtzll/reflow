import { packageWorker } from './package-worker.ts'
import { build } from 'esbuild'
import type { BuildOptions, Metafile, Plugin } from 'esbuild'
import { copyFile, mkdir, readFile, readdir, rm, writeFile } from 'node:fs/promises'
import { dirname, extname, relative, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { allPageStyles, appPageStyles, showcaseStyles } from '../app/page-styles.ts'

const root = fileURLToPath(new URL('../', import.meta.url))
interface DomainConfig {
  peers: readonly string[]
  workerStub?: boolean
}

const domains = JSON.parse(
  await readFile(resolve(root, '../../packages/reflow/domains.json'), 'utf8'),
) as Record<string, DomainConfig>
const workerStubDomains = Object.entries(domains).filter(([, domain]) => domain.workerStub)
const output = resolve(root, 'build')
const publicDir = resolve(root, 'app/public')
const clientEntries = new Map<string, string>()
for (const file of await readdir(publicDir, { recursive: true })) {
  if (!/\.tsx?$/.test(file) || /\.test\./.test(file)) continue
  const path = resolve(publicDir, file)
  if (/\bclientEntry\s*\(/.test(await readFile(path, 'utf8'))) {
    clientEntries.set(path, `file:///${relative(root, path).replaceAll('\\', '/')}`)
  }
}

const clientEntryPlugin: Plugin = {
  name: 'reflow-client-entries',
  setup(builder) {
    builder.onLoad({ filter: /\.tsx?$/ }, async ({ path }) => {
      const id = clientEntries.get(path)
      if (!id) return
      const source = await readFile(path, 'utf8')
      if (!source.includes('import.meta.url')) throw new Error(`Missing entry ID in ${path}`)
      return {
        contents: source.replaceAll('import.meta.url', JSON.stringify(id)),
        loader: path.endsWith('.tsx') ? 'tsx' : 'ts',
      }
    })
  },
}

await rm(output, { recursive: true, force: true })
const common: BuildOptions = {
  absWorkingDir: root,
  bundle: true,
  format: 'esm',
  target: 'es2022',
  minify: true,
  // Remix resolves client exports using component function names.
  keepNames: true,
  metafile: true,
  sourcemap: false,
  define: { 'process.env.NODE_ENV': '"production"' },
  plugins: [clientEntryPlugin],
}
const appSlugs = (await readdir(resolve(publicDir, 'apps'), { withFileTypes: true }))
  .filter((entry) => entry.isDirectory())
  .map(({ name }) => name)
  .sort()
const appStyles = appSlugs.map((name) => [name, `app/public/apps/${name}/styles.css`] as const)
const pageEntry = 'app/public/entry.ts'
const appEntryPaths = new Map<string, string[]>()
const entryToAppSlug = new Map<string, string>()
for (const slug of appSlugs) {
  const dirPrefix = resolve(publicDir, 'apps', slug) + '/'
  const paths = [...clientEntries.keys()].filter((file) => file.startsWith(dirPrefix))
  appEntryPaths.set(slug, paths)
  for (const file of paths) entryToAppSlug.set(file, slug)
}
const browserOptions: BuildOptions = {
  ...common,
  outdir: resolve(output, 'client'),
  assetNames: 'assets/[name]-[hash]',
  publicPath: '/',
  platform: 'browser',
  splitting: true,
  loader: { '.woff2': 'file' },
}
const [client, appBuilds, samples, sources, diffs] = await Promise.all([
  build({
    ...browserOptions,
    entryPoints: [
      pageEntry,
      ...[...clientEntries.keys()].filter((path) => !entryToAppSlug.has(path)),
      ...allPageStyles,
      ...appStyles.map(([slug, path]) => ({ in: path, out: `app-${slug}` })),
    ],
    entryNames: 'assets/[name]-[hash]',
    chunkNames: 'assets/chunk-[hash]',
  }),
  // Each example app uses document navigation and gets its own browser graph so
  // it shares Remix internally without fetching the full showcase component graph.
  Promise.all(
    appSlugs.map(async (slug) => {
      const built = await build({
        ...browserOptions,
        entryPoints: [pageEntry, ...(appEntryPaths.get(slug) ?? [])],
        entryNames: `assets/${slug}-[name]-[hash]`,
        chunkNames: `assets/${slug}-chunk-[hash]`,
      })
      if (!built.metafile) throw new Error(`esbuild returned no metafile for ${slug}`)
      return [slug, built.metafile] as const
    }),
  ),
  // Highlight the CodeBlock samples while bundling, so the worker never includes Shiki.
  import('../app/code-samples.ts').then(({ codeSamples }) => codeSamples()),
  import('../app/code-samples.ts').then(({ exampleSources }) => exampleSources()),
  // Pre-render showcase diffs into Declarative Shadow DOM HTML, so the worker ships zero-flash SSR diffs with no @pierre/diffs runtime.
  import('../app/diff-samples.ts').then(({ diffSamples }) => diffSamples()),
])

if (!client.metafile) throw new Error('esbuild returned no metafile')
const clientOutputs = client.metafile.outputs
const appOutputsBySlug = new Map(appBuilds.map(([slug, meta]) => [slug, meta.outputs]))

function outputOf(source: string, outputs: Metafile['outputs']) {
  const entry = Object.entries(outputs).find(
    ([, value]) => value.entryPoint && resolve(root, value.entryPoint) === resolve(root, source),
  )
  if (!entry) throw new Error(`Missing browser output for ${source}`)
  return entry[0]
}
function publicHref(file: string) {
  return '/' + relative(resolve(output, 'client'), resolve(root, file)).replaceAll('\\', '/')
}
function href(source: string) {
  return publicHref(outputOf(source, clientOutputs))
}
// Every chunk a module imports statically, however deep. Preloading them lets
// the browser fetch a page's scripts at once instead of one import level per
// round trip, which on a slow connection costs seconds before hydration.
function staticImports(file: string, outputs: Metafile['outputs'], found = new Set<string>()) {
  for (const { path, kind, external } of outputs[file]?.imports ?? []) {
    if (kind !== 'import-statement' || external || found.has(path)) continue
    found.add(path)
    staticImports(path, outputs, found)
  }
  return found
}
/** The hashed copy of a file that a stylesheet references, such as a font. */
function fileHref(source: string) {
  const file = Object.entries(clientOutputs).find(
    ([path, { inputs }]) =>
      path.endsWith(extname(source)) &&
      Object.keys(inputs).some((input) => resolve(root, input) === resolve(root, source)),
  )
  if (!file) throw new Error(`Missing browser file for ${source}`)
  return publicHref(file[0])
}
function scriptEntry(source: string, outputs = clientOutputs) {
  const file = outputOf(source, outputs)
  return {
    href: publicHref(file),
    importMap: { imports: {} },
    preloads: [file, ...staticImports(file, outputs)].map(publicHref),
  }
}

// Copy only explicitly public images and license notices, never the source tree.
for (const file of [
  'favicon.svg',
  'demo-avatar.svg',
  'reflow-preview.png',
  'og.png',
  'Inter-LICENSE.txt',
  'GeistSerif-LICENSE.txt',
  'icons/Tabler-LICENSE.txt',
  'icons/Phosphor-LICENSE.txt',
  'icons/HugeIcons-LICENSE.txt',
]) {
  const destination = resolve(output, 'client', file)
  await mkdir(dirname(destination), { recursive: true })
  await copyFile(resolve(publicDir, file), destination)
}
await copyFile(
  new URL('./LICENSE', import.meta.resolve('@anaarsonist/ruido/package.json')),
  resolve(output, 'client/Ruido-LICENSE.txt'),
)
await writeFile(
  resolve(output, 'client/_headers'),
  '/assets/*\n  Cache-Control: public, max-age=31536000, immutable\n  X-Content-Type-Options: nosniff\n',
)

const manifest = {
  appEntries: Object.fromEntries(
    appSlugs.map((slug) => [slug, scriptEntry(pageEntry, appOutputsBySlug.get(slug)!)]),
  ),
  appStylesheets: Object.fromEntries(
    appSlugs.map((slug) => [slug, (appPageStyles[slug] ?? showcaseStyles).map(href)]),
  ),
  appStyles: Object.fromEntries(appStyles.map(([slug, path]) => [slug, href(path)])),
  page: {
    entry: scriptEntry(pageEntry),
    stylesheets: showcaseStyles.map(href),
    font: fileHref('app/public/Inter-core.woff2'),
    favicon: '/favicon.svg',
    ogImage: '/og.png',
    images: { sidebarAvatar: '/demo-avatar.svg', thinkingPreview: '/reflow-preview.png' },
  },
  entries: Object.fromEntries(
    [...clientEntries].map(([path, id]) => {
      const slug = entryToAppSlug.get(path)
      return [id, scriptEntry(path, slug ? appOutputsBySlug.get(slug)! : clientOutputs)]
    }),
  ),
}
const worker = await build({
  ...common,
  entryPoints: ['worker/index.ts'],
  outfile: resolve(output, 'worker/index.js'),
  platform: 'browser',
  conditions: ['workerd', 'worker', 'browser'],
  external: ['node:async_hooks'],
  define: {
    ...common.define,
    REFLOW_ASSETS: JSON.stringify(manifest),
    REFLOW_EXAMPLE_SOURCES: JSON.stringify(sources),
    REFLOW_CODE_SAMPLES: JSON.stringify(samples),
    REFLOW_DIFF_SAMPLES: JSON.stringify(diffs),
  },
  plugins: [
    clientEntryPlugin,
    {
      name: 'reflow-worker-assets',
      setup(builder) {
        builder.onResolve({ filter: /assets\.ts$/ }, ({ path, resolveDir }) => {
          if (resolve(resolveDir, path) === resolve(root, 'app/assets.ts'))
            return { path: resolve(root, 'worker/assets.ts') }
        })
        builder.onResolve({ filter: /code-samples\.ts$/ }, ({ path, resolveDir }) => {
          if (resolve(resolveDir, path) === resolve(root, 'app/code-samples.ts'))
            return { path: resolve(root, 'worker/code-samples.ts') }
        })
        builder.onResolve({ filter: /diff-samples\.ts$/ }, ({ path, resolveDir }) => {
          if (resolve(resolveDir, path) === resolve(root, 'app/diff-samples.ts'))
            return { path: resolve(root, 'worker/diff-samples.ts') }
        })
        for (const [name, domain] of workerStubDomains) {
          const namespace = `reflow-worker-${name}-stub`
          const pattern = new RegExp(
            `^(?:${domain.peers.map((peer) => peer.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|')})(?:\\/.*)?$`,
          )
          builder.onResolve({ filter: pattern }, ({ path }) => ({ path, namespace }))
          builder.onLoad({ filter: /.*/, namespace }, () => ({
            contents: 'export {}\n',
            loader: 'js',
          }))
        }
        // Server-rendered demos import sound handlers, but only the browser plays them.
        builder.onLoad({ filter: /showcase-audio\.ts$/ }, () => ({
          contents:
            'export function play() {} export function setSoundEnabled() {} export async function unlockSound() { return false }',
        }))
        builder.onLoad({ filter: /drag-adapter\.ts$/ }, ({ path }) => {
          if (path === resolve(root, 'app/public/apps/issues/drag-adapter.ts')) {
            return {
              contents:
                'export const draggable = () => () => {}\nexport const dropTargetForElements = () => () => {}\nexport const setIssueDragPreview = () => {}\n',
              loader: 'ts',
            }
          }
        })
      },
    },
  ],
})
await writeFile(resolve(output, 'manifest.json'), JSON.stringify(manifest, null, 2) + '\n')
await writeFile(
  resolve(output, 'metadata.json'),
  JSON.stringify(
    {
      client: client.metafile,
      apps: Object.fromEntries(appBuilds),
      worker: worker.metafile,
    },
    null,
    2,
  ) + '\n',
)
await packageWorker(root, process.argv.includes('--preview'))
console.log(`Built showcase with ${clientEntries.size} client entry modules.`)
