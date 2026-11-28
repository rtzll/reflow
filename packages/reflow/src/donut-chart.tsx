import { on, type Handle, type RemixNode } from 'remix/component'
import { classList, type ControlSize } from './systems/styling.ts'

export type DonutChartTone = 'accent' | 'info' | 'success' | 'warning' | 'danger' | 'neutral'

export interface DonutChartSegment {
  id: string
  label: string
  value: number
  /** Semantic color tone. */
  tone?: DonutChartTone
  /** Optional explicit CSS color override. */
  color?: string
}

export interface ComputedDonutArc {
  segment: DonutChartSegment
  percent: number
  color: string
  dashLength: number
  dashOffset: number
}

export interface DonutChartProps {
  /** Segments plotted clockwise from 12 o'clock. */
  segments: readonly DonutChartSegment[]
  /** Accessible name for the chart figure. */
  label: string
  /** Default label shown in the center hole when no segment is hovered/focused. */
  centerLabel?: string
  /** Default value shown in the center hole; defaults to formatted total. */
  centerValue?: RemixNode
  /** Outer diameter in pixels. Default `168`. */
  diameter?: number
  /** Ring stroke thickness in pixels. Default `22`. */
  thickness?: number
  /** Shows the interactive legend beside or beneath the ring. Default `true`. */
  showLegend?: boolean
  /** Formats segment values for legend and active center readouts. */
  formatValue?: (value: number, percent: number) => string
  /** Called when a segment is clicked or activated via keyboard. */
  onSelectSegment?: (segment: DonutChartSegment) => void
  /** Controls spacing and typography scale. */
  size?: ControlSize
  class?: string
}

const TONE_COLOR: Record<DonutChartTone, string> = {
  accent: 'var(--rf-accent)',
  info: 'var(--rf-info)',
  success: 'var(--rf-success)',
  warning: 'var(--rf-warning)',
  danger: 'var(--rf-danger)',
  neutral: 'var(--rf-neutral-fill)',
}

const DEFAULT_ORDER: readonly DonutChartTone[] = [
  'accent',
  'info',
  'success',
  'warning',
  'danger',
  'neutral',
]

export function computeDonutArcs(
  segments: readonly DonutChartSegment[],
  circumference: number,
): { total: number; arcs: ComputedDonutArc[] } {
  const valid = segments.filter((s) => Number.isFinite(s.value) && s.value > 0)
  const total = valid.reduce((sum, s) => sum + s.value, 0)
  if (total <= 0) return { total: 0, arcs: [] }

  let consumed = 0
  const arcs: ComputedDonutArc[] = valid.map((segment, index) => {
    const ratio = segment.value / total
    const percent = ratio * 100
    const dashLength = ratio * circumference
    const dashOffset = -consumed
    consumed += dashLength
    const color =
      segment.color ?? TONE_COLOR[segment.tone ?? DEFAULT_ORDER[index % DEFAULT_ORDER.length]!]
    return { segment, percent, color, dashLength, dashOffset }
  })
  return { total, arcs }
}

function defaultFormat(value: number, percent: number): string {
  const formatted = Number.isInteger(value) ? value.toLocaleString('en-US') : value.toFixed(1)
  return `${formatted} (${Math.round(percent)}%)`
}

/**
 * Responsive SVG donut chart with dynamic center readout, pointer hover,
 * keyboard segment scrubbing, and interactive swatch legend.
 */
export function DonutChart(handle: Handle<DonutChartProps>) {
  let activeId: string | null = null

  function setActive(id: string | null) {
    if (activeId === id) return
    activeId = id
    void handle.update()
  }

  return () => {
    const props = handle.props
    const diameter = Math.max(88, props.diameter ?? (props.size === 'compact' ? 136 : 168))
    const thickness = Math.max(
      8,
      Math.min(diameter / 3, props.thickness ?? (props.size === 'compact' ? 18 : 22)),
    )
    const radius = (diameter - thickness) / 2
    const circumference = 2 * Math.PI * radius
    const center = diameter / 2
    const { total, arcs } = computeDonutArcs(props.segments, circumference)
    const format = props.formatValue ?? defaultFormat
    const active = activeId ? arcs.find((arc) => arc.segment.id === activeId) : undefined
    const showLegend = props.showLegend ?? true

    const readoutValue = active
      ? format(active.segment.value, active.percent)
      : (props.centerValue ?? total.toLocaleString('en-US'))
    const readoutLabel = active ? active.segment.label : (props.centerLabel ?? 'Total')

    return (
      <figure
        class={classList('rf-donut-chart', props.class)}
        data-size={props.size}
        aria-label={props.label}
      >
        <div
          class="rf-donut-ring-wrap"
          style={{ width: `${diameter}px`, height: `${diameter}px` }}
          mix={on('pointerleave', () => setActive(null))}
        >
          <svg
            class="rf-donut-svg"
            width={diameter}
            height={diameter}
            viewBox={`0 0 ${diameter} ${diameter}`}
            role="img"
            aria-label={props.label}
          >
            <circle
              class="rf-donut-track"
              cx={center}
              cy={center}
              r={radius}
              stroke-width={thickness}
              fill="none"
            />
            {arcs.map((arc) => {
              const isActive = active?.segment.id === arc.segment.id
              const dimmed = active !== undefined && !isActive
              return (
                <circle
                  key={arc.segment.id}
                  class="rf-donut-arc"
                  cx={center}
                  cy={center}
                  r={radius}
                  fill="none"
                  stroke={arc.color}
                  stroke-width={isActive ? thickness + 3 : thickness}
                  stroke-dasharray={`${arc.dashLength} ${Math.max(0, circumference - arc.dashLength)}`}
                  stroke-dashoffset={arc.dashOffset}
                  transform={`rotate(-90 ${center} ${center})`}
                  data-active={isActive ? 'true' : undefined}
                  data-dimmed={dimmed ? 'true' : undefined}
                  mix={[
                    on('pointerenter', () => setActive(arc.segment.id)),
                    on('click', () => props.onSelectSegment?.(arc.segment)),
                  ]}
                >
                  <title>{`${arc.segment.label}: ${format(arc.segment.value, arc.percent)}`}</title>
                </circle>
              )
            })}
          </svg>
          <div class="rf-donut-center" aria-live="polite">
            <strong class="rf-donut-value">{readoutValue}</strong>
            <span class="rf-donut-label">{readoutLabel}</span>
          </div>
        </div>

        {showLegend && arcs.length > 0 && (
          <ul class="rf-donut-legend" role="list">
            {arcs.map((arc, index) => {
              const isActive = active?.segment.id === arc.segment.id
              return (
                <li key={arc.segment.id} class="rf-donut-legend-item">
                  <button
                    type="button"
                    class="rf-donut-legend-btn"
                    data-active={isActive ? 'true' : undefined}
                    mix={[
                      on('pointerenter', () => setActive(arc.segment.id)),
                      on('pointerleave', () => setActive(null)),
                      on('focus', () => setActive(arc.segment.id)),
                      on('blur', () => setActive(null)),
                      on('click', () => {
                        setActive(arc.segment.id)
                        props.onSelectSegment?.(arc.segment)
                      }),
                      on('keydown', (event) => {
                        if (
                          event.key !== 'ArrowDown' &&
                          event.key !== 'ArrowUp' &&
                          event.key !== 'Home' &&
                          event.key !== 'End'
                        ) {
                          return
                        }
                        event.preventDefault()
                        const buttons = Array.from(
                          event.currentTarget
                            .closest('.rf-donut-legend')!
                            .querySelectorAll<HTMLButtonElement>('.rf-donut-legend-btn'),
                        )
                        if (buttons.length === 0) return
                        let next = index
                        if (event.key === 'ArrowDown') next = (index + 1) % buttons.length
                        else if (event.key === 'ArrowUp')
                          next = (index - 1 + buttons.length) % buttons.length
                        else if (event.key === 'Home') next = 0
                        else if (event.key === 'End') next = buttons.length - 1
                        buttons[next]?.focus()
                      }),
                    ]}
                  >
                    <span
                      class="rf-donut-swatch"
                      style={{ background: arc.color }}
                      aria-hidden="true"
                    />
                    <span class="rf-donut-legend-name">{arc.segment.label}</span>
                    <span class="rf-donut-legend-val">
                      {format(arc.segment.value, arc.percent)}
                    </span>
                  </button>
                </li>
              )
            })}
          </ul>
        )}
      </figure>
    )
  }
}
