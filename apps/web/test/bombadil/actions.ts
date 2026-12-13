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
