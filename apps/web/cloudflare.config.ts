import { defineConfig } from 'cf/config'

export const worker = {
  name: 'reflow',
  entrypoint: './build/worker/index.js',
  compatibilityDate: '2026-11-08',
  compatibilityFlags: ['nodejs_compat'],
  workersDev: false,
  previewUrls: true,
  assets: { notFoundHandling: 'none' as const },
  observability: {
    enabled: true,
    logs: { enabled: true, headSamplingRate: 1 },
    traces: { enabled: true, headSamplingRate: 0.01 },
  },
}

export default defineConfig({ worker })
