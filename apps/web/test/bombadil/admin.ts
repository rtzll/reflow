import { always, eventually, next } from '@antithesishq/bombadil'
import { actions, extract, weighted } from '@antithesishq/bombadil/browser'
import { clicks, keys, ready, reveal } from './actions.ts'

export * from '@antithesishq/bombadil/browser/defaults/properties'

const consoleState = extract(({ document }) => {
  const keys = [...document.querySelectorAll('.admin-key-card')]
  const active = keys.filter((card) => card.getAttribute('data-status') === 'active')
  const banner = document.querySelector('.admin-fresh-secret .rf-copy-value')
  const metrics = document.querySelectorAll('.admin-metrics .rf-metric-value')
  const entries = document.querySelectorAll('.admin-audit-item')
  const current = document.querySelectorAll('.admin-audit-item[aria-current="true"]')
  const detail = document.querySelector('.admin-audit-detail h3')
  const field = document.querySelector<HTMLInputElement>(
    '.rf-dialog[data-state="open"] [name="keyName"]',
  )
  return {
    active: active.length,
    count: Number(metrics[0]?.textContent),
    unique: new Set(keys.map((card) => card.getAttribute('data-key-id'))).size === keys.length,
    revokedHidden: keys.every(
      (card) =>
        active.includes(card) || !card.querySelector('[data-revealed="true"], .admin-key-actions'),
    ),
    bannerMatches:
      !banner ||
      active.some(
        (card) => card.querySelector('[data-revealed="true"]')?.textContent === banner.textContent,
      ),
    audit: Number(metrics[3]?.textContent),
    auditMatches: entries.length
      ? current.length === 1 &&
        current[0]?.querySelector('code')?.textContent === detail?.textContent
      : !detail,
    typing: !!field && field === document.activeElement && !field.value,
    modal: !!document.querySelector(
      '.rf-dialog[data-open], [aria-haspopup="listbox"][aria-expanded="true"]',
    ),
    settings: !!document
      .querySelector('.admin-settings-form')
      ?.closest('[role="tabpanel"]:not([hidden])'),
  }
})

export const consoleLoads = eventually(
  () => ready.current && consoleState.current.active > 0,
).within(5, 'seconds')
export const keysMatchOverview = always(() => {
  const { active, count, unique, revokedHidden, bannerMatches } = consoleState.current
  return !ready.current || (active === count && unique && revokedHidden && bannerMatches)
})
export const auditMatchesDetail = always(() => consoleState.current.auditMatches)
export const keyChangesAreLogged = always(() => {
  const { active, audit } = consoleState.current
  if (!ready.current) return true
  return next(() => {
    const after = consoleState.current
    return after.audit >= audit && (active === after.active || after.audit === audit + 1)
  })
})

const name = actions(() => [{ TypeText: { text: { Regexp: 'Preview [A-Z]{4}' } } }])
export const waitForPage = actions(() => ['Wait']).when(() => !ready.current)
export const explore = weighted([
  [12, clicks('.admin-console .rf-tab:not([aria-selected="true"])')],
  [10, clicks('.admin-toolbar-row:has([aria-label="Filter API keys"]) > button')],
  [10, clicks('.admin-key-secret-row button[aria-pressed], .admin-key-actions button')],
  [9, clicks('.rf-dialog[data-state="open"] [name="keyName"]')],
  [28, name.when(() => consoleState.current.typing)],
  [
    18,
    clicks('.rf-dialog[data-state="open"] :is(button[type="submit"], .rf-dialog-footer button)'),
  ],
  [6, keys('Escape').when(() => consoleState.current.modal)],
  [8, clicks('.admin-switch-list input, .admin-form-actions button:enabled')],
  [9, clicks('.admin-member-row button[aria-haspopup="listbox"], [role="option"]')],
  [8, clicks('.admin-audit-item, .admin-audit-back')],
  [
    7,
    clicks(
      '.rf-tab-panel:not([hidden]):has(.admin-audit-split, .admin-member-list) .rf-filter-presets button, .rf-filter-bar-clear',
    ),
  ],
  [6, reveal('.admin-console .rf-tabs-list')],
  [7, actions(() => [reveal('.admin-switch-list')]).when(() => consoleState.current.settings)],
]).when(ready)
