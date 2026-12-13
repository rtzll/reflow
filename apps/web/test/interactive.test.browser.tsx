import { Breadcrumb, Dropdown, Tabs } from '@rtzll/reflow'
import { equal, ok } from 'remix/assert'
import { render } from 'remix/component/test'
import { describe, it } from 'remix/test'
import { waitFor } from './browser-helpers.ts'

function press(node: Element, key: string) {
  node.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }))
}

describe('Reflow interactive controls', () => {
  it('moves focus past disabled tabs and selects only after explicit activation', async (t) => {
    const { $, act, cleanup } = render(
      <Tabs
        label="Workspace"
        items={[
          { value: 'overview', label: 'Overview', panel: 'Project summary' },
          { value: 'members', label: 'Members', disabled: true },
          { value: 'activity', label: 'Activity', panel: 'Recent changes' },
        ]}
      />,
    )
    t.after(cleanup)

    const overview = $('[role="tab"][aria-label="Overview"]')
    const activity = $('[role="tab"][aria-label="Activity"]')
    const selection = $('[data-rf-selection-layer]')
    const ring = $('[data-rf-focus-layer]')
    ok(overview instanceof HTMLElement)
    ok(activity instanceof HTMLElement)
    ok(selection instanceof HTMLElement)
    ok(ring instanceof HTMLElement)

    equal(overview.getAttribute('aria-selected'), 'true')
    await waitFor(() => selection.hasAttribute('data-visible'))
    const firstPosition = selection.style.transform

    overview.focus()
    await waitFor(() => ring.hasAttribute('data-visible'))
    const firstFocusPosition = ring.style.transform
    await act(() => press(overview, 'ArrowRight'))
    equal(document.activeElement, activity)
    await waitFor(() => ring.style.transform !== firstFocusPosition)
    equal(selection.style.transform, firstPosition)
    equal(overview.getAttribute('aria-selected'), 'true')
    equal($('[role="tabpanel"]:not([hidden])')?.textContent, 'Project summary')
    await act(() => press(activity, 'Enter'))
    equal(activity.getAttribute('aria-selected'), 'true')
    equal($('[role="tabpanel"]:not([hidden])')?.textContent, 'Recent changes')
    await waitFor(() => selection.style.transform !== firstPosition)
  })

  it('opens a submenu by keyboard, selects its item, and restores the trigger focus', async (t) => {
    let selected = ''
    const { $, act, cleanup } = render(
      <Dropdown
        label="Actions"
        items={[
          { value: 'disabled', label: 'Disabled', disabled: true },
          {
            value: 'more',
            label: 'More',
            children: [{ value: 'rename', label: 'Rename' }],
          },
        ]}
        onSelect={(value) => {
          selected = value
        }}
      />,
    )
    t.after(cleanup)

    const trigger = $('button[aria-haspopup="menu"]')
    const submenu = $('[role="menuitem"][aria-haspopup="menu"]')
    const rename = $('[role="menu"][aria-label="More"] [role="menuitem"]')
    ok(trigger instanceof HTMLElement)
    ok(submenu instanceof HTMLElement)
    ok(rename instanceof HTMLElement)

    trigger.focus()
    await act(() => press(trigger, 'ArrowDown'))
    await waitFor(() => document.activeElement === submenu)
    equal(trigger.getAttribute('aria-expanded'), 'true')

    await act(() => press(submenu, 'ArrowRight'))
    await waitFor(() => document.activeElement === rename)
    equal(submenu.getAttribute('aria-expanded'), 'true')

    await act(() => press(rename, 'Enter'))
    await waitFor(() => selected === 'rename' && document.activeElement === trigger)
    equal(trigger.getAttribute('aria-expanded'), 'false')
  })
})

it('offers the existing item when a creation query matches its value', async (t) => {
  const { $, act, cleanup } = render(
    <Dropdown
      label="Dependencies"
      creatable
      items={[{ value: 'react-router', label: 'React Router' }]}
    />,
  )
  t.after(cleanup)
  const trigger = $('button[aria-haspopup="menu"]')
  const search = $('input[role="searchbox"]')
  ok(trigger instanceof HTMLButtonElement)
  ok(search instanceof HTMLInputElement)
  await act(() => trigger.click())
  await waitFor(() => document.activeElement === search)
  await act(() => {
    search.value = ' react-router '
    search.dispatchEvent(new InputEvent('input', { bubbles: true }))
  })
  equal($('[role="menuitem"]')?.textContent, 'React Router')
  equal($('.rf-menu-entry ~ .rf-menu-entry'), null)
})

it('searches a menu and restores the unfiltered list when reopened', async (t) => {
  let selected = ''
  const { $, act, cleanup } = render(
    <Dropdown
      label="Actions"
      searchable
      items={[
        { value: 'edit', label: 'Edit' },
        { value: 'archive', label: 'Archive', disabled: true },
        { value: 'rename', label: 'Rename' },
      ]}
      onSelect={(value) => {
        selected = value
      }}
    />,
  )
  t.after(cleanup)
  const trigger = $('button[aria-haspopup="menu"]')
  const search = $('input[role="searchbox"]')
  ok(trigger instanceof HTMLButtonElement)
  ok(search instanceof HTMLInputElement)
  await act(() => trigger.click())
  await waitFor(() => document.activeElement === search)

  await act(() => {
    search.value = 'unknown'
    search.dispatchEvent(new InputEvent('input', { bubbles: true }))
  })
  equal($('[role="status"]')?.textContent, 'No results')
  equal($('[role="menuitem"]'), null)

  await act(() => {
    search.value = 'name'
    search.dispatchEvent(new InputEvent('input', { bubbles: true }))
  })
  const match = $('[role="menuitem"]')
  ok(match instanceof HTMLElement)
  equal(match.textContent, 'Rename')
  await act(() => press(search, 'ArrowDown'))
  await waitFor(() => document.activeElement === match)
  await act(() => press(match, 'Enter'))
  await waitFor(() => selected === 'rename' && document.activeElement === trigger)

  await act(() => trigger.click())
  await waitFor(() => document.activeElement === search)
  equal(search.value, '')
  equal($('[role="menuitem"]')?.textContent, 'Edit')
})

it('keeps checkbox menus open for pointer and keyboard selections, then restores focus on Escape', async (t) => {
  const changes: Array<[string, boolean | undefined]> = []
  const { $, act, cleanup } = render(
    <Dropdown
      label="Status"
      items={[
        { value: 'open', label: 'Open', type: 'checkbox' },
        { value: 'done', label: 'Done', type: 'checkbox' },
      ]}
      onSelect={(value, checked) => {
        changes.push([value, checked])
      }}
    />,
  )
  t.after(cleanup)
  const trigger = $('button[aria-haspopup="menu"]') as HTMLButtonElement
  await act(() => trigger.click())
  const open = $('[data-persistent-menu-item="open"]') as HTMLElement
  const done = $('[data-persistent-menu-item="done"]') as HTMLElement
  await waitFor(() => document.activeElement?.getAttribute('role') === 'menu')
  await act(() => open.click())
  equal(open.getAttribute('aria-checked'), 'true')
  equal(trigger.getAttribute('aria-expanded'), 'true')
  await act(() => press(open, 'ArrowDown'))
  await waitFor(() => document.activeElement === done)
  await act(() => press(done, ' '))
  equal(done.getAttribute('aria-checked'), 'true')
  equal(trigger.getAttribute('aria-expanded'), 'true')
  equal(
    JSON.stringify(changes),
    JSON.stringify([
      ['open', true],
      ['done', true],
    ]),
  )
  await act(() => press(done, 'Enter'))
  equal(done.getAttribute('aria-checked'), 'false')
  await act(() => press(done, 'Escape'))
  await waitFor(() => document.activeElement === trigger)
  equal(trigger.getAttribute('aria-expanded'), 'false')
})

it('flips a dropdown above the trigger and keeps its submenu inside the viewport', async (t) => {
  const { $, act, cleanup } = render(
    <div style={{ position: 'fixed', bottom: '12px', right: '12px' }}>
      <Dropdown
        label="Long menu"
        align="end"
        items={[
          { value: 'more', label: 'More', children: [{ value: 'detail', label: 'Detail' }] },
          ...Array.from({ length: 32 }, (_, index) => ({
            value: String(index),
            label: `Option ${index}`,
          })),
        ]}
      />
    </div>,
  )
  t.after(cleanup)
  const trigger = $('button[aria-haspopup="menu"]') as HTMLButtonElement
  await act(() => trigger.click())
  const popup = $('.rf-dropdown-surface') as HTMLElement
  await waitFor(() => popup.dataset.anchorPlacement?.startsWith('top') === true)
  const parent = $('[role="menuitem"][aria-haspopup="menu"]') as HTMLElement
  parent.focus()
  await act(() => press(parent, 'ArrowRight'))
  const child = $('.rf-dropdown-surface[data-menu-submenu]') as HTMLElement
  await waitFor(
    () => child.matches('[data-popover][data-open]') && child.hasAttribute('data-anchor-placement'),
  )
  const bounds = child.getBoundingClientRect()
  ok(
    bounds.left >= 0 &&
      bounds.right <= innerWidth &&
      bounds.top >= 0 &&
      bounds.bottom <= innerHeight,
  )
  // Escape closes the whole menu, submenus included, as Remix UI's menu does.
  await act(() => press(document.activeElement!, 'Escape'))
  await waitFor(() => document.activeElement === trigger)
  ok(!child.matches('[data-popover][data-open]') && !popup.matches('[data-popover][data-open]'))
})

describe('Dropdown openOnHover', () => {
  const pointer = (node: Element, type: string, pointerType = 'mouse') =>
    node.dispatchEvent(
      new PointerEvent(type, {
        pointerType,
        bubbles: type !== 'pointerenter' && type !== 'pointerleave',
      }),
    )
  const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))

  function setup(t: { after(fn: () => void): void }) {
    const outside = document.createElement('button')
    outside.textContent = 'Outside'
    document.body.append(outside)
    const result = render(
      <Dropdown
        label="Recent"
        openOnHover
        delay={20}
        closeDelay={40}
        items={[
          { value: 'one', label: 'One' },
          { value: 'two', label: 'Two' },
        ]}
      />,
    )
    t.after(() => {
      result.cleanup()
      outside.remove()
    })
    const trigger = result.$('button[aria-haspopup="menu"]')
    const surface = result.$('.rf-dropdown-surface')
    ok(trigger instanceof HTMLElement)
    ok(surface instanceof HTMLElement)
    const expanded = () => trigger.getAttribute('aria-expanded') === 'true'
    return { ...result, outside, trigger, surface, expanded }
  }

  it('opens after the rest delay without moving focus and closes after the close delay', async (t) => {
    const { outside, trigger, expanded } = setup(t)
    outside.focus()
    pointer(trigger, 'pointerenter')
    await wait(5)
    equal(expanded(), false)
    await waitFor(expanded)
    await wait(30)
    equal(document.activeElement, outside)
    pointer(trigger, 'pointerleave')
    await waitFor(() => !expanded())
    equal(document.activeElement, outside)
  })

  it('keeps the menu while the pointer crosses into it, then closes when it leaves', async (t) => {
    const { trigger, surface, expanded } = setup(t)
    pointer(trigger, 'pointerenter')
    await waitFor(expanded)
    pointer(trigger, 'pointerleave')
    await wait(15)
    pointer(surface, 'pointerenter')
    await wait(100)
    equal(expanded(), true)
    pointer(surface, 'pointerleave')
    await waitFor(() => !expanded())
  })

  it('leaves a click-opened menu alone and pins a hover-opened one on click', async (t) => {
    const { act, trigger, expanded } = setup(t)
    await act(() => trigger.click())
    equal(expanded(), true)
    pointer(trigger, 'pointerenter')
    pointer(trigger, 'pointerleave')
    await wait(100)
    equal(expanded(), true, 'A click-opened menu stays')

    await act(() => press(document.activeElement!, 'Escape'))
    await waitFor(() => !expanded())
    pointer(trigger, 'pointerenter')
    await waitFor(expanded)
    await act(() => trigger.click())
    pointer(trigger, 'pointerleave')
    await wait(100)
    equal(expanded(), true, 'A click pins a hover-opened menu')
  })

  it('ignores touch hover', async (t) => {
    const { trigger, expanded } = setup(t)
    pointer(trigger, 'pointerenter', 'touch')
    await wait(60)
    equal(expanded(), false)
  })
})

describe('Breadcrumb', () => {
  it('renders a labelled trail that ends on the current page', async (t) => {
    const { $, cleanup } = render(
      <Breadcrumb
        items={[
          { label: 'Home', href: '/' },
          { label: 'Components', href: '/docs' },
          { label: 'Breadcrumb' },
        ]}
      />,
    )
    t.after(cleanup)
    const nav = $('nav')
    ok(nav instanceof HTMLElement)
    equal(nav.getAttribute('aria-label'), 'Breadcrumb')
    const links = Array.from(nav.querySelectorAll('ol > li a'))
    equal(links.length, 2)
    equal(links[1]?.getAttribute('href'), '/docs')
    const page = nav.querySelector('[aria-current="page"]')
    equal(page?.textContent, 'Breadcrumb')
    equal(page?.closest('a'), null)
    equal(nav.querySelectorAll('.rf-breadcrumb-separator').length, 2)
    ok(
      Array.from(nav.querySelectorAll('.rf-breadcrumb-separator')).every(
        (node) => node.getAttribute('aria-hidden') === 'true',
      ),
    )
  })

  it('opens a step menu from its crumb and reports the choice', async (t) => {
    let chosen = ''
    const { $, act, cleanup } = render(
      <Breadcrumb
        separator={null}
        items={[
          { label: 'Home', href: '/' },
          {
            label: 'Components',
            menu: [
              { value: 'components', label: 'Components' },
              { value: 'systems', label: 'Systems' },
            ],
            onMenuSelect: (value) => {
              chosen = value
            },
          },
          { label: 'Breadcrumb' },
        ]}
      />,
    )
    t.after(cleanup)
    equal($('.rf-breadcrumb-separator'), null)
    const trigger = $('button[aria-haspopup="menu"]')
    ok(trigger instanceof HTMLElement)
    equal(trigger.textContent?.trim(), 'Components')
    await act(() => trigger.click())
    equal(trigger.getAttribute('aria-expanded'), 'true')
    const systems = Array.from(document.querySelectorAll('[role="menuitem"]')).find(
      (item) => item.textContent === 'Systems',
    )
    ok(systems instanceof HTMLElement)
    await act(() => systems.click())
    await waitFor(() => chosen === 'systems')
  })
})

it('shows badges, hints, a submenu note and a switch row that stays open', async (t) => {
  const changes: Array<[string, boolean | undefined]> = []
  const { $, act, cleanup } = render(
    <Dropdown
      label="Model"
      items={[
        { value: 'one', label: 'Model one', type: 'radio', checked: true, badge: 'Default' },
        {
          value: 'effort',
          label: 'Effort',
          hint: 'Balanced',
          note: 'More effort answers more thoroughly but takes longer.',
          children: [{ value: 'light', label: 'Light', type: 'radio' }],
        },
        { value: 'quick', label: 'Quick replies', type: 'switch' },
      ]}
      onSelect={(value, checked) => {
        changes.push([value, checked])
      }}
    />,
  )
  t.after(cleanup)
  const trigger = $('button[aria-haspopup="menu"]') as HTMLButtonElement
  await act(() => trigger.click())
  equal($('.rf-menu-badge')?.textContent, 'Default')
  equal($('.rf-menu-hint')?.textContent, 'Balanced')
  equal(
    $('[role="menu"][aria-label="Effort"] .rf-menu-note')?.textContent,
    'More effort answers more thoroughly but takes longer.',
  )
  const quick = $('[data-persistent-menu-item="quick"]') as HTMLElement
  equal(quick.getAttribute('role'), 'menuitemcheckbox')
  ok(quick.querySelector('.rf-menu-switch'))
  equal(quick.querySelector('.rf-menu-check'), null)
  await act(() => quick.click())
  equal(quick.getAttribute('aria-checked'), 'true')
  equal(trigger.getAttribute('aria-expanded'), 'true', 'a switch row keeps the menu open')
  equal(JSON.stringify(changes), JSON.stringify([['quick', true]]))
})
