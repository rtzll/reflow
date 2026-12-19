import { readBuildOutput } from '@cloudflare/build-output-utils'
import { Miniflare } from 'miniflare'
import { resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { parseArgs } from 'node:util'
import { readFile } from 'node:fs/promises'

const root = fileURLToPath(new URL('../', import.meta.url))

export async function startLocalWorker(port = 0) {
  const { workers } = await readBuildOutput(root)
  const { config, bundleDir, assetsDir } = workers.default
  if (!bundleDir || !assetsDir || !config.manifest) throw new Error('Incomplete showcase build')
  const { mainModule } = config.manifest
  const contents = await readFile(resolve(bundleDir, mainModule), 'utf8')
  const runtime = new Miniflare({
    host: '127.0.0.1',
    port,
    workers: [
      {
        config: {
          name: config.name,
          compatibilityDate: config.compatibilityDate,
          compatibilityFlags: config.compatibilityFlags,
          manifest: {
            mainModule,
            modulesRoot: bundleDir,
            modules: { [mainModule]: { type: 'esm', contents } },
          },
          assets: { ...config.assets, directory: assetsDir, hasUserWorker: true },
        },
      },
    ],
  })
  const url = await runtime.ready
  return { address: url.hostname, port: url.port, stop: () => runtime.dispose() }
}

if (import.meta.main) {
  const { values } = parseArgs({ options: { port: { type: 'string', default: '44101' } } })
  const server = await startLocalWorker(Number(values.port))
  console.log(`Listening on http://${server.address}:${server.port}`)
}
