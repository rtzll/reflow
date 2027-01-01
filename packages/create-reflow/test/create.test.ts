import assert from 'node:assert/strict'
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { after, test } from 'node:test'
import { buildTemplate } from '../scripts/template.ts'
import { create, packageName, readOptions } from '../src/create.ts'
import { designCommand, exportDesign, readDesign } from '../src/design.ts'
import type { Installer } from '../src/create.ts'

const temporary = mkdtempSync(join(tmpdir(), 'create-reflow-'))
after(() => rmSync(temporary, { recursive: true, force: true }))
const template = join(temporary, 'template')
buildTemplate(template)
const library = JSON.parse(
  readFileSync(new URL('../../reflow/package.json', import.meta.url), 'utf8'),
)
const noInstall: Installer = () => assert.fail('must not install')
const read = (path: string) => JSON.parse(readFileSync(path, 'utf8'))

test('reads the directory and flags', () => {
  assert.deepEqual(readOptions(['my-app']), {
    directory: 'my-app',
    install: true,
    template: 'starter',
    css: 'styles',
    tarball: undefined,
  })
  assert.deepEqual(readOptions(['my-app', '--no-install']), {
    directory: 'my-app',
    install: false,
    template: 'starter',
    css: 'styles',
    tarball: undefined,
  })
  assert.deepEqual(readOptions(['my-app', '--template', 'form']), {
    directory: 'my-app',
    install: true,
    template: 'form',
    css: 'core',
    tarball: undefined,
  })
  assert.deepEqual(readOptions(['my-app', '-t', 'minimal', '--css', 'styles']), {
    directory: 'my-app',
    install: true,
    template: 'minimal',
    css: 'styles',
    tarball: undefined,
  })
  assert.equal(readOptions(['--help']), 'help')
  assert.throws(() => readOptions([]), /one directory/)
  assert.throws(() => readOptions(['a', 'b']), /one directory/)
  assert.throws(() => readOptions(['a', '--template', 'nope']), /Unknown template/)
  assert.throws(() => readOptions(['a', '--css', 'nope']), /Unknown css bundle/)
  assert.throws(() => readOptions(['a', '--unknown']))
})

test('names the package after the directory', () => {
  assert.equal(packageName('apps/My App'), 'my-app')
  assert.equal(packageName('.hidden'), 'hidden')
  assert.equal(packageName('_'), 'reflow-app')
})

test('exports the same first render and CSS for every template', () => {
  for (const name of ['starter', 'form', 'auth', 'minimal', 'chat', 'issues', 'review', 'admin']) {
    const directory = join(temporary, `styled-${name}`)
    const options = readOptions([
      directory,
      '-t',
      name,
      '--no-install',
      '--theme',
      'dark',
      '--accent',
      'violet',
      '--density',
      'compact',
      '--shape',
      'pill',
      '--hover',
      'standard',
      '--font',
      'geist-serif',
      '--font-weight',
      '600',
    ])
    if (options === 'help') throw new Error('Expected options')
    create(options, template, noInstall)
    const controller = readFileSync(join(directory, 'app/actions/controller.tsx'), 'utf8')
    assert.match(controller, /data-shape="pill" data-hover="standard"/)
    if (name === 'starter') {
      assert.match(controller, /data-theme=\{theme\}/)
      assert.match(controller, /\?\? 'dark'/)
      assert.match(controller, /density'\) \?\? 'compact'/)
    } else assert.match(controller, /data-theme="dark" data-density="compact"/)
    const css = readFileSync(join(directory, 'app/public/starter.css'), 'utf8')
    assert.match(css, /--rf-accent: light-dark\(#7F22FE, #A684FF\)/)
    assert.match(css, /--rf-heading-weight: 600/)
    assert.match(css, /Geist Serif/)
    assert.ok(existsSync(join(directory, 'app/public/GeistSerif-LICENSE.txt')))
  }
})

test('ships only the selected app and its dependencies', () => {
  for (const name of ['chat', 'issues', 'review', 'admin'] as const) {
    const directory = join(temporary, `app-${name}`)
    create({ directory, template: name, install: false }, template, noInstall)
    const files = (file: string) => existsSync(join(directory, file))
    assert.ok(!files('variants'))
    assert.ok(!files('app/public/settings.tsx'))
    assert.equal(files('app/actions/reply.ts'), name === 'chat')
    assert.equal(files('app/public/fixtures.ts'), name !== 'chat')
    const { dependencies } = read(join(directory, 'package.json'))
    assert.equal('@pierre/diffs' in dependencies, name === 'review')
    assert.equal('@atlaskit/pragmatic-drag-and-drop' in dependencies, name === 'issues')
    const controller = readFileSync(join(directory, 'app/actions/controller.tsx'), 'utf8')
    assert.ok(controller.includes('@rtzll/reflow/core.css'))
    assert.equal(
      controller.includes('@rtzll/reflow/chat.css'),
      name === 'chat' || name === 'review',
    )
  }
})

test('quotes custom colors and multi-word Google Fonts for a shell', () => {
  const design = readDesign({ accent: '#aAbBcc', font: 'google:DM Sans', fontWeight: '500' })
  assert.equal(
    designCommand(design, 'form'),
    'pnpm create @rtzll/reflow my-app --template form --accent "#aAbBcc" --font "google:DM Sans" --font-weight 500',
  )
  const { css, google } = exportDesign(design)
  assert.match(css, /--rf-accent: #aAbBcc;/)
  assert.equal(google, 'https://fonts.googleapis.com/css2?family=DM+Sans:wght@500&display=swap')
})

test('rejects invalid appearance before creating files', () => {
  for (const flag of ['theme', 'shape', 'density', 'hover', 'accent', 'font', 'font-weight']) {
    assert.throws(() => readOptions(['app', `--${flag}`, 'bad";}']), new RegExp(flag))
  }
  assert.throws(() => readOptions(['app', '--accent', 'constructor']), /accent/)
  assert.throws(() => readOptions(['app', '--font', 'google:Foo$(echo)']), /font/)
})

test('creates an app for the matching Reflow release', () => {
  const directory = join(temporary, 'My App')
  const result = create({ directory, install: false }, template, noInstall)
  assert.deepEqual(result, { destination: directory, installed: false })
  const manifest = read(join(directory, 'package.json'))
  assert.equal(manifest.name, 'my-app')
  assert.equal(manifest.private, true)
  assert.deepEqual(manifest.dependencies, {
    '@rtzll/reflow': library.version,
    remix: library.peerDependencies.remix,
  })
  assert.ok(existsSync(join(directory, '.gitignore')))
  assert.ok(!existsSync(join(directory, '_gitignore')))
  assert.ok(existsSync(join(directory, 'app/public/settings.tsx')))
  assert.ok(!existsSync(join(directory, 'node_modules')))
})

test('installs with pnpm unless asked not to', () => {
  const calls: string[] = []
  const directory = join(temporary, 'installed')
  const result = create({ directory, install: true }, template, (cwd) => {
    calls.push(cwd)
    return 'installed'
  })
  assert.deepEqual(calls, [directory])
  assert.equal(result.installed, true)
  const missing = create(
    { directory: join(temporary, 'no-pnpm'), install: true },
    template,
    () => 'missing',
  )
  assert.equal(missing.installed, false)
})

test('uses a packed Reflow when given one', () => {
  const tarball = join(temporary, 'rtzll-reflow.tgz')
  writeFileSync(tarball, 'packed')
  const directory = join(temporary, 'packed')
  create({ directory, install: false, tarball }, template, noInstall)
  assert.equal(
    read(join(directory, 'package.json')).dependencies['@rtzll/reflow'],
    'file:vendor/rtzll-reflow.tgz',
  )
  assert.equal(readFileSync(join(directory, 'vendor/rtzll-reflow.tgz'), 'utf8'), 'packed')
  assert.throws(
    () =>
      create(
        { directory: join(temporary, 'gone'), install: false, tarball: `${tarball}x` },
        template,
        noInstall,
      ),
    /does not exist/,
  )
})

test('accepts an empty directory but never overwrites files', () => {
  const empty = join(temporary, 'empty')
  mkdirSync(empty)
  create({ directory: empty, install: false }, template, noInstall)
  assert.throws(
    () => create({ directory: empty, install: false }, template, noInstall),
    /already exists/,
  )
  const file = join(temporary, 'file')
  writeFileSync(file, '')
  assert.throws(
    () => create({ directory: file, install: false }, template, noInstall),
    /already exists/,
  )
})

test('scaffolds form and minimal templates and supports --css core', () => {
  const formDir = join(temporary, 'form-app')
  create({ directory: formDir, install: false, template: 'form' }, template, noInstall)
  assert.ok(existsSync(join(formDir, 'app/public/form-workspace.tsx')))
  assert.ok(!existsSync(join(formDir, 'app/public/settings.tsx')))
  const formController = readFileSync(join(formDir, 'app/actions/controller.tsx'), 'utf8')
  assert.match(formController, /@rtzll\/reflow\/core\.css/)
  assert.match(formController, /request\.formData\(\)/)

  const minimalDir = join(temporary, 'minimal-app')
  create({ directory: minimalDir, install: false, template: 'minimal' }, template, noInstall)
  assert.ok(existsSync(join(minimalDir, 'app/public/app.tsx')))
  assert.ok(!existsSync(join(minimalDir, 'app/public/settings.tsx')))
  assert.match(
    readFileSync(join(minimalDir, 'app/actions/controller.tsx'), 'utf8'),
    /@rtzll\/reflow\/core\.css/,
  )

  const authDir = join(temporary, 'auth-app')
  create({ directory: authDir, install: false, template: 'auth' }, template, noInstall)
  assert.ok(existsSync(join(authDir, 'app/public/auth-workspace.tsx')))
  assert.ok(!existsSync(join(authDir, 'app/public/settings.tsx')))
  const authWorkspace = readFileSync(join(authDir, 'app/public/auth-workspace.tsx'), 'utf8')
  assert.match(authWorkspace, /PasswordInput/)
  assert.match(authWorkspace, /OtpInput/)
  assert.match(authWorkspace, /Stepper/)
  assert.match(
    readFileSync(join(authDir, 'app/actions/controller.tsx'), 'utf8'),
    /@rtzll\/reflow\/core\.css/,
  )

  const coreStarterDir = join(temporary, 'core-starter')
  create(
    { directory: coreStarterDir, install: false, template: 'starter', css: 'core' },
    template,
    noInstall,
  )
  assert.match(
    readFileSync(join(coreStarterDir, 'app/actions/controller.tsx'), 'utf8'),
    /@rtzll\/reflow\/core\.css/,
  )
})
