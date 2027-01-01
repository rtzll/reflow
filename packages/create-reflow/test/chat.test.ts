import assert from 'node:assert/strict'
import { test } from 'node:test'
import { respond } from '../templates/chat/app/actions/reply.ts'
import { readReply } from '../templates/chat/app/public/protocol.ts'

async function collect(response: Response) {
  const events = []
  for await (const event of readReply(response)) events.push(event)
  return events
}

function post(input: unknown, type = 'application/json') {
  return respond(
    new Request('http://localhost/reply', {
      method: 'POST',
      headers: { 'Content-Type': type },
      body: JSON.stringify(input),
    }),
  )
}

test('streams a local tool result and reading time using attached text', async () => {
  const response = await post({
    text: 'count these',
    files: [{ name: 'hello.md', text: 'Hello 🌎 again' }],
  })
  assert.equal(response.status, 200)
  const events = await collect(response)
  assert.deepEqual(events[0], {
    type: 'tool',
    label: 'Count words',
    detail: 'Counted 3 words in hello.md.',
  })
  assert.match(
    events.flatMap((event) => (event.type === 'text' ? [event.value] : [])).join(''),
    /3 words in hello\.md/,
  )
})

test('rejects empty messages, unknown files, oversized requests and other content types', async () => {
  for (const input of [
    {},
    { text: '  ', files: [] },
    { text: 'hello', files: [{ name: 'bad.exe', text: 'x' }] },
    { text: '', files: Array(4).fill({ name: 'a.md', text: 'a' }) },
    { text: 'a'.repeat(16001), files: [] },
  ]) {
    assert.equal((await post(input)).status, 400)
  }
  assert.equal((await post('a'.repeat(1024 * 1024))).status, 413)
  assert.equal((await post('hello', 'text/plain')).status, 415)
})

test('cancel after the tool event stops further reading', async () => {
  const reader = (await post({ text: 'hello', files: [] })).body!.getReader()
  assert.equal((await reader.read()).done, false)
  await reader.cancel()
  assert.equal((await reader.read()).done, true)
})

test('handles split UTF-8, coalesced events and incomplete streams', async () => {
  const value = '{"type":"text","value":"ü"}\n'
  const bytes = new TextEncoder().encode(value + '{"type":"done"}\n')
  const stream = new ReadableStream({
    start(controller) {
      const split = bytes.indexOf(195) + 1
      controller.enqueue(bytes.slice(0, split))
      controller.enqueue(bytes.slice(split))
      controller.close()
    },
  })
  assert.deepEqual(await collect(new Response(stream)), [{ type: 'text', value: 'ü' }])
  await assert.rejects(collect(new Response(value)), /early/)
  await assert.rejects(collect(new Response('{"type":"bad"}\n')), /Invalid/)
})
