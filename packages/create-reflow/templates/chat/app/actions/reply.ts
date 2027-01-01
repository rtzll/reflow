import { setTimeout as delay } from 'node:timers/promises'
import type { ChatEvent, ChatRequest } from '../public/protocol.ts'

// Replace this generator with a provider. Keep keys, tool execution and
// authorization here on the server. Pass signal through to any upstream calls.
export async function* reply(input: ChatRequest, signal: AbortSignal): AsyncGenerator<ChatEvent> {
  const text = input.files.length ? input.files.map((file) => file.text).join('\n') : input.text
  const words = text.match(/\S+/gu)?.length ?? 0
  const minutes = Math.ceil(words / 200)
  const source = input.files.length
    ? input.files.map((file) => file.name).join(', ')
    : 'your message'
  yield { type: 'tool', label: 'Count words', detail: `Counted ${words} words in ${source}.` }
  const answer =
    `I found ${words} ${words === 1 ? 'word' : 'words'} in ${source}. ` +
    (words < 200
      ? 'That’s less than a minute of reading.'
      : `Allow about ${minutes} minutes to read it at 200 words per minute.`)
  for (const token of answer.match(/\S+\s*/gu) ?? []) {
    await delay(65, undefined, { signal })
    yield { type: 'text', value: token }
  }
}

function valid(input: unknown): input is ChatRequest {
  if (!input || typeof input !== 'object' || !('text' in input) || !('files' in input)) return false
  return (
    typeof input.text === 'string' &&
    input.text.length <= 16000 &&
    Array.isArray(input.files) &&
    input.files.length <= 3 &&
    (input.text.trim() !== '' || input.files.length > 0) &&
    input.files.every(
      (file) =>
        typeof file?.name === 'string' &&
        file.name.length <= 255 &&
        /\.(txt|md)$/i.test(file.name) &&
        typeof file.text === 'string' &&
        Buffer.byteLength(file.text) <= 65536,
    )
  )
}

export async function respond(request: Request) {
  if (request.headers.get('content-type')?.split(';')[0] !== 'application/json') {
    return new Response('Expected JSON', { status: 415 })
  }
  const maxBytes = 1024 * 1024
  const reader = request.body?.getReader()
  if (!reader) return new Response('Missing body', { status: 400 })
  let length = 0
  const chunks: Uint8Array[] = []
  for (;;) {
    const { value, done } = await reader.read()
    if (done) break
    length += value.byteLength
    if (length > maxBytes) {
      await reader.cancel()
      return new Response('Message too large', { status: 413 })
    }
    chunks.push(value)
  }
  let input: unknown
  try {
    input = JSON.parse(Buffer.concat(chunks).toString('utf8'))
  } catch {
    return new Response('Invalid JSON', { status: 400 })
  }
  if (!valid(input)) return new Response('Invalid message', { status: 400 })

  const stop = new AbortController()
  const events = reply(input, AbortSignal.any([request.signal, stop.signal]))
  const encoder = new TextEncoder()
  const stream = new ReadableStream({
    async pull(controller) {
      const { done, value } = await events.next()
      if (stop.signal.aborted) return
      controller.enqueue(encoder.encode(JSON.stringify(done ? { type: 'done' } : value) + '\n'))
      if (done) controller.close()
    },
    async cancel() {
      stop.abort()
      await events.return(undefined)
    },
  })
  return new Response(stream, {
    headers: {
      'Content-Type': 'application/x-ndjson; charset=utf-8',
      'Cache-Control': 'no-store, no-transform',
      'X-Content-Type-Options': 'nosniff',
    },
  })
}
