import { BarChart, Button, LineChart, SegmentedControl } from '@rtzll/reflow'
import { navigate, on, type Handle, type RemixNode } from 'remix/component'
import type { activityBars } from '../../../analytics-data.ts'
import { sources, dayLabel, rangeLabel, type ActivityRange } from './activity.ts'

interface ChartProps {
  range: ActivityRange
  rangeRevision: number
  bars: typeof activityBars
  href: (range: ActivityRange) => string
  children: RemixNode
}

export function ActivityChart(handle: Handle<ChartProps>) {
  let selecting = false
  let firstDay: string | undefined
  let chartMode: 'bars' | 'trend' = 'bars'
  let previousRevision = handle.props.rangeRevision

  function cancel() {
    selecting = false
    firstDay = undefined
  }

  function interval(day: string): ActivityRange {
    if (!firstDay) return { start: day, end: day }
    return firstDay < day ? { start: firstDay, end: day } : { start: day, end: firstDay }
  }

  return () => {
    const { range, rangeRevision, href } = handle.props
    if (previousRevision !== rangeRevision) {
      cancel()
      previousRevision = rangeRevision
    }
    return (
      <section
        class="analytics-chart"
        aria-labelledby="daily-activity"
        mix={on('keydown', (event) => {
          if (event.key === 'Escape' && selecting) {
            event.preventDefault()
            cancel()
            void handle.update()
          }
        })}
      >
        <div class="analytics-section-heading">
          <h2 id="daily-activity">Daily activity</h2>
          <div class="analytics-chart-actions">
            <SegmentedControl
              label="Chart view"
              size="compact"
              value={chartMode}
              options={[
                { value: 'bars', label: 'Bars' },
                { value: 'trend', label: 'Trend' },
              ]}
              onValueChange={(next) => {
                chartMode = next === 'trend' ? 'trend' : 'bars'
                if (chartMode === 'trend') cancel()
                void handle.update()
              }}
            />
            {chartMode === 'bars' && (
              <Button
                variant="secondary"
                size="compact"
                aria-pressed={selecting}
                mix={on('click', () => {
                  if (selecting) cancel()
                  else selecting = true
                  void handle.update()
                })}
              >
                {selecting ? 'Cancel selection' : 'Select range'}
              </Button>
            )}
          </div>
        </div>
        <div class="analytics-chart-unit">Events per day</div>
        {chartMode === 'bars' ? (
          <BarChart
            label="Daily event counts"
            items={handle.props.bars}
            series={sources}
            layout="stacked"
            formatValue={(count) => count + ' events'}
            range={firstDay ? { start: firstDay, end: firstDay } : range}
            describedBy="chart-help"
            href={({ id }) => href(interval(id))}
            onSelect={({ id }, event) => {
              if (!selecting) return
              event.preventDefault()
              if (firstDay) {
                const destination = href(interval(id))
                cancel()
                void navigate(destination, { resetScroll: 'manual', resetFocus: 'manual' })
              } else firstDay = id
              void handle.update()
            }}
          />
        ) : (
          <LineChart
            label="Daily event trend"
            labels={handle.props.bars.map((bar) => bar.label)}
            series={sources.map((source, index) => ({
              id: source.label.toLowerCase().replaceAll(/\s+/g, '-'),
              label: source.label,
              values: handle.props.bars.map((bar) => bar.values[index] ?? 0),
              area: index === 0,
              dashed: index === 1,
            }))}
            height={176}
            formatValue={(count) => `${count} events`}
          />
        )}
        {handle.props.children}
        <p id="chart-help" role="status" class="analytics-hint">
          {chartMode === 'trend'
            ? 'Move pointer or use arrow keys to inspect daily studio edits and media imports.'
            : selecting
              ? firstDay
                ? dayLabel(firstDay) + ' selected. Choose the other end of the range.'
                : 'Choose the first day of the range.'
              : 'Use the arrow keys to inspect a day. Select a bar to see its events.'}
        </p>
        <span class="site-sr-only" aria-live="polite">
          Showing events for {rangeLabel(range)}.
        </span>
      </section>
    )
  }
}
