import {
  actions,
  extract,
  getFingerprint,
  registerCustomAction,
} from '@antithesishq/bombadil/browser'

// Hydration enables the sound control. Never interact until the test cookie took effect.
export const ready = extract(({ document }) =>
  Boolean(document.querySelector('[data-site-sound]:enabled[aria-pressed="false"]')),
)

export const waitForPage = actions(() => ['Wait']).when(() => !ready.current)

export function typeText(...values: string[]) {
  return actions(() =>
    values.map((value) => ({ TypeText: { text: { CharSet: [{ Literal: value }] } } })),
  )
}

// Exercise paste handlers without reading or writing the system clipboard.
const paste = registerCustomAction('pasteText', async (document, _window, text: string) => {
  const data = new DataTransfer()
  data.setData('text', text)
  document.activeElement?.dispatchEvent(
    new ClipboardEvent('paste', { clipboardData: data, bubbles: true, cancelable: true }),
  )
})

export function pasteText(...values: string[]) {
  return actions(() => values.map((value) => paste(value)))
}

export const pastedText = extract(({ lastAction }) => {
  if (!lastAction || typeof lastAction !== 'object' || !('Custom' in lastAction)) return null
  const action = lastAction.Custom
  if (action.name !== 'pasteText') return null
  // Bombadil 0.8 serializes Custom.args as "arguments".
  const args =
    'arguments' in action && Array.isArray(action.arguments) ? action.arguments : action.args
  return typeof args?.[0] === 'string' ? args[0] : null
})

// Only offer clicks that would reach their target, even under sticky bars or a backdrop.
export function clicks(selector: string, shadowHost?: string) {
  const targets = extract(({ document, window }) => {
    const root = shadowHost ? document.querySelector(shadowHost)?.shadowRoot : document
    if (!root) return []
    return [...root.querySelectorAll(selector)].flatMap((element) => {
      const rect = element.getBoundingClientRect()
      const x = rect.left + rect.width / 2
      const y = rect.top + rect.height / 2
      if (x < 0 || y < 0 || x >= window.innerWidth || y >= window.innerHeight) return []
      if ('host' in root && document.elementFromPoint(x, y) !== root.host) return []
      if (!element.contains(root.elementFromPoint(x, y))) return []
      return [{ Click: { point: { x, y }, fingerprint: getFingerprint(element) } }]
    })
  })
  return actions(() => targets.current)
}

export function drags(selector: string, offsets: [number, number][]) {
  const viewport = extract(({ window }) => ({
    width: window.innerWidth,
    height: window.innerHeight,
  }))
  return clicks(selector).flatMap((action) => {
    if (typeof action === 'string' || !('Click' in action)) return []
    const { x, y } = action.Click.point
    if (typeof x !== 'number' || typeof y !== 'number') return []
    const { width, height } = viewport.current
    return offsets
      .map(([dx, dy]) => ({ x: x + dx, y: y + dy }))
      .filter((to) => to.x >= 0 && to.x < width && to.y >= 0 && to.y < height)
      .map((to) => ({ MouseDrag: { from: { x, y }, to, steps: 6, delayMillis: 10 } }))
  })
}

// PressKey accepts a single key code. Dispatch modified shortcuts to the focused control.
export const shortcut = registerCustomAction(
  'shortcut',
  async (document, _window, key: string, modifier: 'alt' | 'ctrl' | 'shift') => {
    document.activeElement?.dispatchEvent(
      new KeyboardEvent('keydown', {
        key,
        bubbles: true,
        cancelable: true,
        [modifier + 'Key']: true,
      }),
    )
  },
)

const codes = {
  Backspace: 8,
  Tab: 9,
  Enter: 13,
  Escape: 27,
  Space: 32,
  End: 35,
  Home: 36,
  Left: 37,
  Up: 38,
  Right: 39,
  Down: 40,
  Delete: 46,
  J: 74,
  K: 75,
  S: 83,
  U: 85,
  V: 86,
}

export const escaped = extract(
  ({ lastAction }) =>
    !!lastAction &&
    typeof lastAction === 'object' &&
    'PressKey' in lastAction &&
    lastAction.PressKey.code === codes.Escape,
)

export function keys(...names: (keyof typeof codes)[]) {
  return actions(() => names.map((name) => ({ PressKey: { code: codes[name] } })))
}

export const reveal = registerCustomAction(
  'reveal',
  async (document, _window, selector: string) => {
    document.querySelector(selector)?.scrollIntoView({ block: 'center', behavior: 'instant' })
  },
)
