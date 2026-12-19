import {
  cleanBuildOutputDir,
  getWorkerBundleDir,
  writeAssets,
  writeRootConfig,
  writeWorkerConfig,
} from '@cloudflare/build-output-utils'
import { loadAndParseConfig } from '@cloudflare/config'
import { copyFile, mkdir } from 'node:fs/promises'
import { resolve } from 'node:path'

export async function packageWorker(root: string, isPreview: boolean) {
  const buildContext = { isPreview, mode: 'production' }
  const { config } = await loadAndParseConfig(resolve(root, 'cloudflare.config.ts'), buildContext)
  const worker = config.worker
  if (!worker?.entrypoint) throw new Error('Expected a Worker entrypoint')
  await cleanBuildOutputDir(root)
  const bundle = getWorkerBundleDir(root)
  await mkdir(bundle, { recursive: true })
  await copyFile(resolve(root, worker.entrypoint), resolve(bundle, 'index.js'))
  await writeAssets({ root, sourceDirectory: resolve(root, 'build/client') })
  await writeWorkerConfig({
    root,
    config: worker,
    manifest: { type: 'partial', mainModule: 'index.js', modules: {} },
  })
  await writeRootConfig({ root, buildContext })
}
