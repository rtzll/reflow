// Builds the template this package ships from examples/starter, with the
// versions of the Reflow release it belongs to.
import { cpSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs'
import { basename, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { applicationNames } from '../src/design.ts'

const root = fileURLToPath(new URL('../../../', import.meta.url))

type Manifest = Record<string, any>
const readManifest = (directory: string): Manifest =>
  JSON.parse(readFileSync(join(directory, 'package.json'), 'utf8'))

export function buildTemplate(destination: string) {
  const workspace = readManifest(root)
  const library = readManifest(join(root, 'packages/reflow'))
  const own = readManifest(join(root, 'packages/create-reflow'))
  if (own.version !== library.version) {
    throw new Error(
      `@rtzll/create-reflow ${own.version} must match @rtzll/reflow ${library.version}`,
    )
  }

  rmSync(destination, { recursive: true, force: true })
  cpSync(join(root, 'examples/starter'), destination, {
    recursive: true,
    filter: (path) =>
      !['node_modules', '.git', 'pnpm-lock.yaml', 'vendor'].includes(basename(path)),
  })
  // npm leaves .gitignore files out of published packages.
  renameSync(join(destination, '.gitignore'), join(destination, '_gitignore'))
  // The showcase cuts Inter down to what it uses. New projects get the full font.
  for (const file of ['fonts.css', 'InterVariable.woff2']) {
    cpSync(join(root, 'packages/create-reflow/fonts', file), join(destination, 'fonts', file))
  }
  for (const file of ['Inter-LICENSE.txt', 'GeistSerif-Regular.woff2', 'GeistSerif-LICENSE.txt']) {
    cpSync(join(root, 'apps/web/app/public', file), join(destination, 'fonts', file))
  }

  const manifest = readManifest(destination)
  manifest.packageManager = workspace.packageManager
  manifest.engines = workspace.engines
  manifest.dependencies = {
    '@rtzll/reflow': library.version,
    remix: library.peerDependencies.remix,
  }
  manifest.devDependencies = {
    '@types/node': workspace.devDependencies['@types/node'],
    typescript: workspace.devDependencies.typescript,
  }
  writeFileSync(join(destination, 'package.json'), JSON.stringify(manifest, null, 2) + '\n')
  const web = readManifest(join(root, 'apps/web'))
  const variants = join(destination, 'variants')
  cpSync(join(root, 'packages/create-reflow/templates'), variants, { recursive: true })
  for (const name of applicationNames) {
    if (name === 'chat') continue
    const variant = join(variants, name)
    const app = join(variant, 'app')
    const files = join(app, 'public')
    const origin = join(root, 'apps/web/app/public/apps', name)
    const deps = {
      admin: [],
      issues: ['@remix-run/ui', '@atlaskit/pragmatic-drag-and-drop'],
      review: ['@pierre/diffs', '@pierre/trees', 'pele'],
    }[name]
    const extra = Object.fromEntries(deps.map((dep) => [dep, web.dependencies[dep]]))
    if (name !== 'admin') extra.esbuild = web.devDependencies.esbuild
    writeFileSync(
      join(variant, 'package.json'),
      JSON.stringify(
        { ...manifest, dependencies: { ...manifest.dependencies, ...extra } },
        null,
        2,
      ) + '\n',
    )
    const config = JSON.parse(readFileSync(join(destination, 'remix.json'), 'utf8'))
    config.assets.allowPackages.push(...deps)
    writeFileSync(join(variant, 'remix.json'), JSON.stringify(config, null, 2) + '\n')
    const sources =
      name === 'issues'
        ? ['issue-tracker.tsx', 'issue-placement.ts', 'cycle-overview.tsx', 'drag-adapter.ts']
        : ['workspace.tsx']
    cpSync(join(origin, 'fixtures.ts'), join(files, 'fixtures.ts'))
    for (const file of sources) {
      const code = readFileSync(join(origin, file), 'utf8')
        .replace("import { playCopyError, playCopySuccess } from '../../showcase-sound.ts'\n", '')
        .replace(/^ +onCopy(?:Error)?=\{playCopy(?:Success|Error)\}\n/gm, '')
      writeFileSync(join(files, file), code)
    }
    const base = readFileSync(join(root, 'packages/create-reflow/scripts/base.css'), 'utf8')
    writeFileSync(
      join(files, 'starter.css'),
      base + '\n' + readFileSync(join(origin, 'styles.css'), 'utf8'),
    )
    // Both the issue drag adapter and the diff engine use CommonJS modules.
    if (name !== 'admin')
      cpSync(join(root, 'packages/create-reflow/scripts/assets.ts.txt'), join(app, 'assets.ts'))
  }
}

if (import.meta.main) {
  const destination = fileURLToPath(new URL('../template/', import.meta.url))
  buildTemplate(destination)
  console.log(
    `Built the template for @rtzll/reflow ${readManifest(destination).dependencies['@rtzll/reflow']}.`,
  )
}
