import {
  DonutChart,
  NotificationCenter,
  computeDonutArcs,
  type NotificationItem,
} from '@rtzll/reflow'
import { createRoot } from 'remix/component'
import { equal, ok } from 'remix/assert'
import { it } from 'remix/test'

function mount(node: JSX.Element) {
  const container = document.createElement('div')
  document.body.append(container)
  const root = createRoot(container)
  root.render(node)
  return {
    container,
    cleanup() {
      root.dispose()
      container.remove()
    },
  }
}

it('NotificationCenter filters unread items, marks read, marks all read, and archives', async () => {
  const events: string[] = []
  const items: NotificationItem[] = [
    { id: '1', title: 'Deploy succeeded', read: false, tone: 'success' },
    { id: '2', title: 'Weekly digest', read: true, tone: 'info' },
  ]
  const { container, cleanup } = mount(
    <NotificationCenter
      variant="inline"
      items={items}
      onMarkRead={(id, read) => events.push(`read:${id}:${read}`)}
      onMarkAllRead={() => events.push('all')}
      onArchive={(id) => events.push(`archive:${id}`)}
    />,
  )
  try {
    equal(container.querySelectorAll('.rf-notification-item').length, 2)

    // Filter to unread only.
    const unreadRadio = container.querySelector<HTMLInputElement>('input[value="unread"]')!
    unreadRadio.click()
    await Promise.resolve()
    equal(container.querySelectorAll('.rf-notification-item').length, 1)

    // Mark single item read and archive.
    container.querySelector<HTMLButtonElement>('button[aria-label*="Mark"]')?.click()
    container.querySelector<HTMLButtonElement>('button[aria-label*="Archive"]')?.click()
    const markAll = Array.from(container.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('Mark all read'),
    )
    markAll?.click()
    equal(events.join(','), 'read:1:true,archive:1,all')
  } finally {
    cleanup()
  }
})

it('NotificationCenter popover renders unread badge count on the bell trigger', () => {
  const items: NotificationItem[] = [
    { id: '1', title: 'Alert A', read: false },
    { id: '2', title: 'Alert B', read: false },
  ]
  const { container, cleanup } = mount(<NotificationCenter items={items} />)
  try {
    const trigger = container.querySelector<HTMLButtonElement>('.rf-notification-trigger')!
    equal(trigger.getAttribute('aria-label'), 'Notifications (2 unread)')
    equal(container.querySelector('.rf-notification-badge')?.textContent, '2')
  } finally {
    cleanup()
  }
})

it('DonutChart computes arcs accurately and updates center readout on keyboard focus', async () => {
  let selectedId = ''
  const segments = [
    { id: 'ts', label: 'TypeScript', value: 75, tone: 'accent' as const },
    { id: 'css', label: 'CSS', value: 25, tone: 'info' as const },
  ]
  const computed = computeDonutArcs(segments, 100)
  equal(computed.total, 100)
  equal(computed.arcs.length, 2)
  equal(computed.arcs[0]!.percent, 75)
  equal(computed.arcs[1]!.dashOffset, -75)

  const { container, cleanup } = mount(
    <DonutChart
      label="Languages"
      centerLabel="Lines"
      segments={segments}
      onSelectSegment={(seg) => {
        selectedId = seg.id
      }}
    />,
  )
  try {
    equal(container.querySelector('.rf-donut-value')?.textContent, '100')
    equal(container.querySelector('.rf-donut-label')?.textContent, 'Lines')

    const legendButtons = container.querySelectorAll<HTMLButtonElement>('.rf-donut-legend-btn')
    equal(legendButtons.length, 2)
    legendButtons[0]!.dispatchEvent(new FocusEvent('focus'))
    await Promise.resolve()
    equal(container.querySelector('.rf-donut-label')?.textContent, 'TypeScript')
    ok(container.querySelector('.rf-donut-value')?.textContent?.includes('75%'))

    legendButtons[1]!.click()
    await Promise.resolve()
    equal(selectedId, 'css')
  } finally {
    cleanup()
  }
})
