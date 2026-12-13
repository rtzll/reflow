import { always, eventually, next } from '@antithesishq/bombadil'
import { actions, extract, weighted } from '@antithesishq/bombadil/browser'
import { back, forward } from '@antithesishq/bombadil/browser/defaults/actions'
import { clicks, keys, ready } from './actions.ts'

export * from '@antithesishq/bombadil/browser/defaults/properties'

const chat = extract(({ document, window, lastAction }) => {
  const id = new URLSearchParams(window.location.search).get('thread')
  const panes = document.querySelectorAll('.studio-pane:not([hidden])')
  const pane = panes[0]
  const field = pane?.querySelector('textarea')
  const title = document.querySelector('.studio-title')?.textContent
  const active = document.querySelector<HTMLAnchorElement>(
    '.rf-sidebar-panel .rf-sidebar-nav a[aria-current]',
  )
  const prefix = 'reflow.chat.v1.'
  const drafts: Record<string, string> = {}
  for (const key of Object.keys(window.localStorage)) {
    if (!key.startsWith(prefix)) continue
    const saved = JSON.parse(window.localStorage.getItem(key)!)
    if (saved.draft) drafts[key.slice(prefix.length)] = saved.draft
  }
  const saved = JSON.parse(window.localStorage.getItem(prefix + id) ?? '{}')
  const drawer = document.querySelector('.rf-drawer[data-open]')
  const target =
    lastAction && typeof lastAction === 'object' && 'Click' in lastAction
      ? lastAction.Click.fingerprint
      : null
  // Bombadil 0.8 serializes the declared textContent field as text_content in lastAction.
  const clicked =
    target && 'text_content' in target && typeof target.text_content === 'string'
      ? target.text_content
      : (target?.textContent ?? null)
  return {
    id,
    count: panes.length,
    titleMatches:
      !!title &&
      pane?.getAttribute('aria-label') === title &&
      (!saved.title || saved.title === title),
    current: active ? new URL(active.href).searchParams.get('thread') : null,
    listed: !!field?.value.trim() || !!pane?.querySelector('[role="log"] article'),
    deleted: saved.deleted === true,
    draft: field?.value ?? null,
    drafts,
    clicked,
    navigating: lastAction === 'Reload' || lastAction === 'Back' || lastAction === 'Forward',
    drawerOpen: drawer?.getAttribute('data-state') === 'open',
    typing: document.activeElement === field,
    overlay:
      !!drawer ||
      !!document.querySelector('[aria-label="Conversation options"][aria-expanded="true"]'),
    moving: !!drawer?.getAnimations().length,
  }
})

export const chatLoads = eventually(() => ready.current && !!chat.current.id).within(5, 'seconds')
export const oneConversation = always(() => {
  const { count, titleMatches, current, listed, deleted, id } = chat.current
  return (
    !ready.current || (count === 1 && titleMatches && !deleted && current === (listed ? id : null))
  )
})
export const composerMatchesThread = always(() => {
  const { id, draft, drafts } = chat.current
  return !ready.current || (!!id && draft === (drafts[id] ?? ''))
})
export const newChatClosesNavigation = always(
  () => chat.current.clicked !== 'New chat' || (!chat.current.listed && !chat.current.drawerOpen),
)

// Switching conversations, including through history, must leave the previous draft intact.
export const draftSurvivesNavigation = always(() => {
  const { id, drafts } = chat.current
  if (!ready.current) return true
  return next(() => {
    const after = chat.current
    return Object.entries(drafts).every(
      ([key, value]) =>
        (key === id && !after.navigating && (id === after.id || after.clicked === 'Delete')) ||
        after.drafts[key] === value,
    )
  })
})

const type = actions(() => [{ TypeText: { text: { Regexp: '[A-Z][a-z]{5,10}' } } }])
export const waitForPage = actions(() => ['Wait']).when(() => !ready.current || chat.current.moving)
export const explore = weighted([
  [12, clicks('.rf-sidebar-drawer-trigger, .studio-new')],
  [18, clicks('.rf-sidebar-nav a, .studio-recent [role="button"]')],
  [8, clicks('.studio-starters button')],
  [16, clicks('.studio-pane textarea')],
  [32, type.when(() => chat.current.typing && !chat.current.draft)],
  [16, keys('Enter').when(() => chat.current.typing && !!chat.current.draft)],
  [15, clicks('.rf-composer-send[type="submit"]:enabled, [aria-label="Stop response"]')],
  [6, clicks('[aria-label="Conversation options"]')],
  [24, clicks('[role="menuitem"]')],
  [5, keys('Escape').when(() => chat.current.overlay)],
  [5, back],
  [3, forward],
  [2, 'Reload'],
]).when(() => ready.current && !chat.current.moving)
