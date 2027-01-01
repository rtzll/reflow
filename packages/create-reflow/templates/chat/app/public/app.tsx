import {
  Badge,
  Button,
  ChatLayout,
  ChatMessage,
  InputMessage,
  ToolCalls,
  type ComposerMessage,
  type ToolCall,
} from '@rtzll/reflow'
import { clientEntry, on, type Handle } from 'remix/component'
import { readReply, type ChatRequest } from './protocol.ts'

interface Turn {
  input: ChatRequest
  calls: ToolCall[]
  answer: string
  status: 'streaming' | 'done' | 'stopped' | 'failed'
}

export const App = clientEntry(import.meta.url, function App(handle: Handle) {
  const turns: Turn[] = []
  let active: AbortController | undefined
  let readingFiles = false
  let error = ''
  let session = 0
  handle.signal.addEventListener('abort', () => active?.abort(), { once: true })

  function stop() {
    if (!active) return
    active.abort()
    active = undefined
    turns.at(-1)!.status = 'stopped'
    void handle.update()
  }

  async function run(turn: Turn) {
    if (active) return
    const request = new AbortController()
    active = request
    turn.answer = ''
    turn.calls = []
    turn.status = 'streaming'
    void handle.update()
    try {
      const response = await fetch('/reply', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(turn.input),
        signal: request.signal,
      })
      for await (const event of readReply(response)) {
        if (request.signal.aborted) return
        if (event.type === 'text') turn.answer += event.value
        if (event.type === 'tool')
          turn.calls.push({
            id: String(turn.calls.length),
            label: event.label,
            detail: event.detail,
          })
        void handle.update()
      }
      if (!request.signal.aborted) turn.status = 'done'
    } catch {
      if (!request.signal.aborted) turn.status = 'failed'
    } finally {
      if (active === request && !handle.signal.aborted) {
        active = undefined
        void handle.update()
      }
    }
  }

  async function send({ text, files }: ComposerMessage) {
    const id = session
    error = ''
    if (
      text.length > 16000 ||
      files.some((file) => file.size > 65536 || !/\.(txt|md)$/i.test(file.name))
    ) {
      error = 'Use up to 16,000 characters and .txt or .md files up to 64 KiB each.'
      void handle.update()
      throw new Error(error)
    }
    readingFiles = true
    void handle.update()
    let input: ChatRequest
    try {
      input = {
        text,
        files: await Promise.all(
          files.map(async (file) => ({ name: file.name, text: await file.text() })),
        ),
      }
    } finally {
      if (id === session && !handle.signal.aborted) {
        readingFiles = false
        void handle.update()
      }
    }
    if (id !== session || handle.signal.aborted) return
    const turn: Turn = { input, answer: '', calls: [], status: 'streaming' }
    turns.push(turn)
    void run(turn)
  }

  return () => (
    <main class="chat">
      <ChatLayout
        scroll="anchor"
        busy={Boolean(active)}
        header={
          <div class="chat-header">
            <strong>Reading time</strong>
            <Badge>Local demo</Badge>
            <Button
              size="compact"
              variant="secondary"
              disabled={!turns.length}
              mix={on('click', () => {
                stop()
                session++
                readingFiles = false
                turns.length = 0
                error = ''
                void handle.update()
                handle.queueTask(() => document.querySelector('textarea')?.focus())
              })}
            >
              New chat
            </Button>
          </div>
        }
        empty={
          <div class="chat-intro">
            <h1>How long is the read?</h1>
            <p>
              Paste a passage or attach up to three text files. The local server counts words and
              estimates reading time.
            </p>
          </div>
        }
        composer={
          <>
            {error && <p role="alert">{error}</p>}
            <InputMessage
              key={session}
              label="Message"
              placeholder="Paste text or attach .txt or .md files…"
              attachments
              accept=".txt,.md"
              maxFiles={3}
              onSend={send}
              onValueChange={() => {
                if (error) {
                  error = ''
                  void handle.update()
                }
              }}
              status={active ? 'streaming' : 'idle'}
              onStop={stop}
            />
          </>
        }
      >
        {turns.flatMap((turn, index) => [
          <ChatMessage
            key={`user-${index}`}
            role="user"
            attachments={turn.input.files.map(({ name }) => ({ name }))}
          >
            {turn.input.text}
          </ChatMessage>,
          <ChatMessage key={`reply-${index}`} role="assistant">
            {turn.calls.length > 0 && <ToolCalls calls={turn.calls} summary="Word count" />}
            {turn.answer || (turn.status === 'streaming' ? 'Reading…' : '')}
            {(turn.status === 'stopped' || turn.status === 'failed') && (
              <div class="chat-interrupted">
                {turn.status === 'stopped' ? 'Stopped.' : 'Could not finish the reply.'}
                {!active && !readingFiles && index === turns.length - 1 && (
                  <Button
                    variant="secondary"
                    size="compact"
                    mix={on('click', () => void run(turn))}
                  >
                    Retry
                  </Button>
                )}
              </div>
            )}
          </ChatMessage>,
        ])}
      </ChatLayout>
    </main>
  )
})
