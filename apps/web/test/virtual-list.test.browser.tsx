import { VirtualList } from '@rtzll/reflow'
import { equal, ok } from 'remix/assert'
import { render } from 'remix/component/test'
import { it } from 'remix/test'

it('renders only the visible slice of a 10,000-row list and updates on scroll', async (t) => {
  const rows = Array.from({ length: 10_000 }, (_, i) => ({ id: `row-${i}`, label: `Commit #${i}` }))
  let latestRange = { start: -1, end: -1 }

  const { $, $$, act, cleanup } = render(
    <VirtualList
      label="Commit history"
      items={rows}
      itemHeight={32}
      height={160}
      overscan={2}
      getKey={(item) => item.id}
      renderItem={(item) => <span>{item.label}</span>}
      onRangeChange={(range) => {
        latestRange = range
      }}
    />,
  )
  t.after(cleanup)

  const renderedInitial = $$('.rf-virtual-list-row').length
  ok(renderedInitial < 20, `expected small window, got ${renderedInitial}`)
  equal(latestRange.start, 0)
  equal($('.rf-virtual-list-spacer')?.getAttribute('style'), 'height: 320000px;')

  // Scroll deep into the list (row 500 = 16,000px).
  const viewport = $('.rf-virtual-list') as HTMLDivElement
  await act(() => {
    viewport.scrollTop = 16_000
    viewport.dispatchEvent(new Event('scroll'))
  })
  ok(latestRange.start >= 490 && latestRange.start <= 500, `start=${latestRange.start}`)
  ok(
    Array.from($$('.rf-virtual-list-row')).some((el) => el.textContent?.includes('Commit #500')),
    'row 500 is rendered after scrolling',
  )
})

it('can jump to the same row again after the target is cleared', async (t) => {
  const view = (target?: number) => (
    <VirtualList
      items={Array.from({ length: 100 }, (_, i) => i)}
      height={100}
      itemHeight={20}
      scrollToIndex={target}
      renderItem={(item) => <span>{item}</span>}
    />
  )
  const { $, root, act, cleanup } = render(view())
  t.after(cleanup)
  const viewport = $('.rf-virtual-list') as HTMLElement
  await act(() => root.render(view(49)))
  equal(viewport.scrollTop, 900)
  await act(() => root.render(view()))
  await act(() => {
    viewport.scrollTop = 0
    viewport.dispatchEvent(new Event('scroll'))
  })
  equal($('[data-index="49"]'), null)
  await act(() => root.render(view(49)))
  ok($('[data-index="49"]'))
  equal(viewport.scrollTop, 900)
})

it('scrolls to newly added rows after the spacer grows', async (t) => {
  const view = (count: number, target?: number) => (
    <VirtualList
      items={Array.from({ length: count }, (_, i) => i)}
      height={100}
      itemHeight={20}
      scrollToIndex={target}
      renderItem={(item) => <span>{item}</span>}
    />
  )
  const { $, root, act, cleanup } = render(view(5, 99))
  t.after(cleanup)
  const viewport = $('.rf-virtual-list') as HTMLElement
  await act(() => root.render(view(100, 99)))
  equal(viewport.scrollTop, 1900)
  ok($('[data-index="99"]'))
  await act(() => root.render(view(0, 99)))
  await act(() => root.render(view(100, 99)))
  equal(viewport.scrollTop, 1900)
  ok($('[data-index="99"]'))
})

it('renders the empty fallback when items is empty', (t) => {
  const { $, cleanup } = render(
    <VirtualList
      label="Empty list"
      items={[]}
      itemHeight={32}
      height={160}
      renderItem={() => null}
      empty={<p data-empty="">No rows</p>}
    />,
  )
  t.after(cleanup)

  equal($('[data-empty]')?.textContent, 'No rows')
})
