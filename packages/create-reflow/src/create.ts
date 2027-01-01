import { spawnSync } from 'node:child_process'
import {
  cpSync,
  existsSync,
  mkdirSync,
  readFileSync,
  readdirSync,
  renameSync,
  rmSync,
  statSync,
  writeFileSync,
} from 'node:fs'
import { basename, join, resolve } from 'node:path'
import { parseArgs } from 'node:util'
import {
  exportDesign,
  readDesign,
  templateNames,
  type Design,
  type TemplateName,
} from './design.ts'
import {
  applyTemplateVariant,
  cssBundles,
  defaultCssForTemplate,
  type CssBundle,
} from './templates.ts'

export const usage = `Usage: create-reflow <directory> [--template <${templateNames.join('|')}>] [--css <styles|core>] [--no-install]

Creates a Remix 3 app that uses Reflow components.

  -t, --template  starter (default), form, auth, minimal, chat, issues, admin or review
  --css           styles (all domains) or core (core plus required domain styles)
  --theme         system, light, dark
  --accent        Showcase color name or quoted "#RRGGBB"
  --shape         rounded, pill, sharp
  --density       default, compact
  --hover         fluid, standard
  --font          inter, geist-serif, or "google:Family Name" (loads Google Fonts)
  --font-weight   Heading weight: auto or 100 to 1000 in steps of 100
  --no-install    Copy the files without running pnpm install
  --help          Show this message`

export interface Options {
  directory: string
  install: boolean
  template?: TemplateName
  css?: CssBundle
  design?: Design
  /** A packed @rtzll/reflow to use instead of the npm release, for testing. */
  tarball?: string
}

export function readOptions(args: string[]): Options | 'help' {
  const { values, positionals } = parseArgs({
    args,
    allowPositionals: true,
    allowNegative: true,
    options: {
      install: { type: 'boolean', default: true },
      template: { type: 'string', short: 't' },
      css: { type: 'string' },
      theme: { type: 'string' },
      accent: { type: 'string' },
      shape: { type: 'string' },
      density: { type: 'string' },
      hover: { type: 'string' },
      font: { type: 'string' },
      'font-weight': { type: 'string' },
      tarball: { type: 'string' },
      help: { type: 'boolean', short: 'h' },
    },
  })
  if (values.help) return 'help'
  if (positionals.length !== 1) throw new Error('Name one directory to create.')

  const template = templateNames.find((name) => name === (values.template ?? 'starter'))
  if (!template) {
    throw new Error(`Unknown template "${values.template}". Choose ${templateNames.join(', ')}.`)
  }

  const css = (values.css ?? defaultCssForTemplate(template)) as CssBundle
  if (!cssBundles.includes(css)) {
    throw new Error(`Unknown css bundle "${values.css}". Choose ${cssBundles.join(', ')}.`)
  }

  const { theme, accent, shape, density, hover, font, 'font-weight': fontWeight } = values
  const appearance = { theme, accent, shape, density, hover, font, fontWeight }
  return {
    ...(Object.values(appearance).some((value) => value !== undefined)
      ? { design: readDesign(appearance) }
      : {}),
    directory: positionals[0],
    install: values.install,
    template,
    css,
    tarball: values.tarball && resolve(values.tarball),
  }
}

// A valid npm package name from the directory, such as "my-app".
export function packageName(directory: string) {
  const name = basename(resolve(directory))
    .toLowerCase()
    .replace(/[^a-z0-9._~-]+/g, '-')
    .replace(/^[._-]+|[-]+$/g, '')
  return name || 'reflow-app'
}

export type Installer = (cwd: string) => 'installed' | 'missing'

function applyDesign(destination: string, template: TemplateName, design: Design) {
  const { attributes, css, google } = exportDesign(design)
  const path = join(destination, 'app/actions/controller.tsx')
  let source = readFileSync(path, 'utf8')
  let root = attributes
  if (template === 'starter') {
    // Preserve the settings form's URL overrides, including a return to default density.
    source = source
      .replace("?? 'system'", `?? '${design.theme}'`)
      .replace("params.get('density') ===", `(params.get('density') ?? '${design.density}') ===`)
    root = root.replace(
      /data-theme="[^"]+" data-density="[^"]+"/,
      `data-theme={theme} data-density={compact ? 'compact' : 'default'}`,
    )
  }
  source = source.replace('<html lang="en">', `<html lang="en" ${root}>`)
  if (google)
    source = source.replace('<head>', `<head>\n        <link rel="stylesheet" href="${google}" />`)
  writeFileSync(path, source)
  const sheet = join(destination, 'app/public/starter.css')
  const fontDir = join(destination, 'fonts')
  const fonts = readFileSync(join(fontDir, 'fonts.css'), 'utf8')
  for (const asset of readdirSync(fontDir)) {
    if (asset === 'fonts.css' || (asset.startsWith('Geist') && design.font !== 'geist-serif'))
      continue
    renameSync(join(fontDir, asset), join(destination, 'app/public', asset))
  }
  const faces = design.font === 'geist-serif' ? fonts : fonts.split('\n\n')[0]
  writeFileSync(sheet, `${faces}\n${css}\n\n${readFileSync(sheet, 'utf8')}`)
}

const pnpmInstall: Installer = (cwd) => {
  const result = spawnSync('pnpm', ['install'], { cwd, stdio: 'inherit' })
  if ((result.error as NodeJS.ErrnoException | undefined)?.code === 'ENOENT') return 'missing'
  if (result.error) throw result.error
  if (result.status !== 0) throw new Error('pnpm install failed.')
  return 'installed'
}

export function create(
  options: Options,
  template: string,
  installer: Installer = pnpmInstall,
): { destination: string; installed: boolean } {
  const destination = resolve(options.directory)
  if (existsSync(destination)) {
    if (!statSync(destination).isDirectory() || readdirSync(destination).length > 0) {
      throw new Error(`${options.directory} already exists. Choose a new or empty directory.`)
    }
  }
  if (options.tarball && !existsSync(options.tarball)) {
    throw new Error(`${options.tarball} does not exist.`)
  }

  mkdirSync(destination, { recursive: true })
  cpSync(template, destination, {
    recursive: true,
    filter: (path) => path !== join(template, 'variants'),
  })
  renameSync(join(destination, '_gitignore'), join(destination, '.gitignore'))
  const templateName = options.template ?? 'starter'
  const cssBundle = options.css ?? defaultCssForTemplate(templateName)
  applyTemplateVariant(destination, templateName, cssBundle, template)
  if (options.design) applyDesign(destination, templateName, options.design)
  rmSync(join(destination, 'fonts'), { recursive: true, force: true })

  const file = join(destination, 'package.json')
  const manifest = JSON.parse(readFileSync(file, 'utf8'))
  manifest.name = packageName(destination)
  if (options.tarball) {
    mkdirSync(join(destination, 'vendor'))
    cpSync(options.tarball, join(destination, 'vendor/rtzll-reflow.tgz'))
    manifest.dependencies['@rtzll/reflow'] = 'file:vendor/rtzll-reflow.tgz'
  }
  writeFileSync(file, JSON.stringify(manifest, null, 2) + '\n')

  const installed = options.install && installer(destination) === 'installed'
  return { destination, installed }
}
