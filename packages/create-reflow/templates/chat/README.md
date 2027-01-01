# Reading time

Run `pnpm dev` and open the printed URL. Paste a paragraph or attach up to three `.txt` or `.md` files (64 KiB each). With attachments the server counts the files only. Expand **Word count**, stop the stream, retry it or queue a second message. **New chat** clears the in-memory conversation. Run `pnpm check` to type-check your edits.

## Connect your own backend

- Replace `reply()` in `app/actions/reply.ts`. The demo counts whitespace-separated words and streams an estimate at 200 words per minute. It calls no external model and stores no transcript.
- `POST /reply` receives one turn as `{ text, files: [{ name, text }] }`. `respond()` validates the input, encodes one JSON event per line and ends the stream with `done`. Yield `tool` events for completed steps and `text` events for chunks. Forward the abort signal to your provider. Keep credentials and tool permissions on the server.
- Edit the shared event types and decoder in `app/public/protocol.ts` and the chat UI in `app/public/app.tsx`. Files under `app/public` can reach the browser.
- Add authentication, rate limits and data handling rules before exposing a paid provider or accepting private files. Review each tool's permissions before letting a model invoke it.
