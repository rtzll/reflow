export interface ChatRequest {
  text: string
  files: { name: string; text: string }[]
}

export type ChatEvent =
  | { type: 'tool'; label: string; detail: string }
  | { type: 'text'; value: string }
  | { type: 'done' }

export async function* readReply(response: Response): AsyncGenerator<ChatEvent> {
  if (!response.ok || !response.body) throw new Error('Request failed')
  let pending = ''
  for await (const chunk of response.body.pipeThrough(new TextDecoderStream())) {
    pending += chunk
    const lines = pending.split('\n')
    pending = lines.pop()!
    for (const line of lines) {
      const event = JSON.parse(line)
      if (event.type === 'done') return
      if (
        event.type === 'tool' &&
        typeof event.label === 'string' &&
        typeof event.detail === 'string'
      )
        yield event
      else if (event.type === 'text' && typeof event.value === 'string') yield event
      else throw new Error('Invalid event')
    }
  }
  throw new Error('Reply ended early')
}
