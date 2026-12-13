import { spawn } from 'node:child_process'
import { once } from 'node:events'
import { mkdirSync, statSync, unlinkSync } from 'node:fs'
import { basename } from 'node:path'
import { parseArgs } from 'node:util'
import { soundPreferenceKey } from '../app/public/site-settings.ts'
import { startLocalWorker } from './local-worker.ts'

const suites = new Map([
  ['issues', '/apps/issues'],
  ['overlays', '/docs/drawer#nested'],
  ['calendar', '/apps/calendar'],
  ['chat', '/apps/chat'],
  ['data-table', '/docs/data-table'],
  ['admin', '/apps/admin'],
  ['analytics', '/apps/analytics'],
  ['ci', '/apps/ci'],
  ['repo', '/apps/repo'],
  ['review', '/apps/review'],
  ['combobox', '/docs/combobox#create-from-the-query'],
  ['kanban-board', '/docs/kanban-board'],
  ['date-picker', '/docs/date-picker#booked-days'],
  ['trigger-menu', '/docs/trigger-menu#in-a-composer'],
  ['time-grid', '/docs/time-grid#bookings'],
  ['resizable-group', '/apps/repo'],
  ['color-picker', '/docs/color-picker#controlled'],
  ['markdown-editor', '/docs/markdown-editor'],
  ['dropdown', '/docs/dropdown#submenus'],
  ['context-menu', '/docs/context-menu'],
  ['toaster', '/docs/toaster#action'],
  ['ask-user-questions', '/docs/ask-user-questions#controlled'],
  ['filter-bar', '/docs/filter-bar'],
  ['command-menu', '/docs/command-menu#footer-hints'],
  ['slider', '/docs/slider#range'],
  ['time-field', '/docs/time-field'],
  ['key-value-editor', '/docs/key-value-editor'],
  ['otp-input', '/docs/otp-input'],
  ['tag-input', '/docs/tag-input'],
  ['virtual-list', '/docs/virtual-list'],
])
const { values } = parseArgs({
  options: {
    suite: { type: 'string' },
    duration: { type: 'string' },
    mobile: { type: 'boolean' },
    'keep-trace': { type: 'boolean' },
    reproduce: { type: 'string' },
  },
})
const { reproduce, duration } = values
if (duration !== undefined && !/^[1-9]\d*[smhd]$/.test(duration)) {
  throw new Error('Use a positive duration such as 30s or 2m.')
}
if (reproduce !== undefined) {
  if (duration || values.mobile || values.suite) {
    throw new Error('Replay uses the original suite, viewport and duration.')
  }
  if (!statSync(reproduce, { throwIfNoEntry: false })?.isFile()) {
    throw new Error(`Trace not found: ${reproduce}`)
  }
}

const [recordedSuite, viewport] = reproduce ? basename(reproduce).split('.') : []
if (reproduce && viewport !== 'mobile' && viewport !== 'desktop') {
  throw new Error('Keep the original trace filename so replay can restore the viewport.')
}
const suite = recordedSuite ?? values.suite
if (suite !== undefined && !suites.has(suite)) {
  throw new Error(`Unknown suite. Choose from ${[...suites.keys()].join(', ')}.`)
}
const mobile = values.mobile || viewport === 'mobile'
// Leave each suite enough time to check its five-second page load deadline.
const timeLimit = duration ?? (suite ? '60s' : '6s')
const directory = '.cache/bombadil'
mkdirSync(directory, { recursive: true })

async function run(args: string[]) {
  // The npm executable wraps a native child. Stop both on interruption.
  const child = spawn('bombadil', args, { stdio: 'inherit', detached: true })
  function stop() {
    if (child.pid && child.exitCode === null) process.kill(-child.pid, 'SIGTERM')
  }
  process.once('SIGINT', stop)
  process.once('SIGTERM', stop)
  try {
    const [code] = await once(child, 'exit')
    return code ?? 1
  } finally {
    process.off('SIGINT', stop)
    process.off('SIGTERM', stop)
  }
}

const worker = await startLocalWorker()
try {
  for (const [name, path] of suites) {
    if (suite && suite !== name) continue
    const output = `${directory}/${name}.${mobile ? 'mobile' : 'desktop'}.${Date.now()}.bin`
    console.log(`Exploring ${path} → ${output}`)
    const code = await run([
      'browser',
      'test',
      '--headless',
      '--cookie',
      `${soundPreferenceKey}=off; Path=/`,
      '--output-path',
      output,
      ...(mobile ? ['--width', '390', '--height', '844'] : []),
      ...(reproduce
        ? ['--reproduce', reproduce]
        : ['--time-limit', timeLimit, '--exit-on-violation']),
      `http://${worker.address}:${worker.port}${path}`,
      `apps/web/test/bombadil/${name}.ts`,
    ])
    if (code === 0 && !values['keep-trace']) {
      unlinkSync(output)
      console.log(`Passed ${name}. Removed trace. Use --keep-trace to retain it.`)
    } else if (statSync(output, { throwIfNoEntry: false })?.isFile()) {
      console.log(`Inspect with pnpm exec bombadil browser inspect ${output}`)
      console.log(`Replay with pnpm test:explore --reproduce ${output}`)
    }
    if (code !== 0) {
      process.exitCode = code
      break
    }
  }
} finally {
  await worker.stop()
}
