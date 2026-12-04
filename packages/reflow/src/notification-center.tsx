import { on, type Handle } from 'remix/component'
import { Avatar } from './avatar.tsx'
import { Badge } from './badge.tsx'
import { Button } from './button.tsx'
import { EmptyState } from './empty-state.tsx'
import { Icon } from './icon.tsx'
import { Popover, type PopoverPlacement } from './popover.tsx'
import { RelativeTime } from './relative-time.tsx'
import { SegmentedControl } from './segmented-control.tsx'
import { fluidHover } from './systems/fluid-hover.ts'
import { classList, type ControlSize } from './systems/styling.ts'

export type NotificationTone = 'neutral' | 'info' | 'success' | 'warning' | 'danger'

export interface NotificationItem {
  id: string
  /** Primary headline of the notification. */
  title: string
  /** Optional supporting summary. */
  description?: string
  /** Timestamp rendered with `RelativeTime`. */
  timestamp?: Date | string | number
  /** Whether the notification has been read. Default `false`. */
  read?: boolean
  /** Semantic status dot tone. Default `'info'`. */
  tone?: NotificationTone
  /** Optional category tag (e.g. `'Security'`, `'Review'`). */
  category?: string
  /** Optional person or system name rendered as an `Avatar`. */
  actor?: string
  /** Optional destination URL when clicked. */
  href?: string
}

export interface NotificationCenterProps {
  /** Notification items ordered newest first. */
  items: readonly NotificationItem[]
  /** Presentation mode: anchored `'popover'` bell trigger or standalone `'inline'` inbox panel. Default `'popover'`. */
  variant?: 'popover' | 'inline'
  /** Called when a notification row is activated. */
  onSelect?: (item: NotificationItem) => void
  /** Called when a notification's read state is toggled. */
  onMarkRead?: (id: string, read: boolean) => void
  /** Called when the user clicks "Mark all read". */
  onMarkAllRead?: () => void
  /** Called when a notification is archived/dismissed. */
  onArchive?: (id: string) => void
  /** Panel heading. Default `'Notifications'`. */
  title?: string
  /** Accessible name for the trigger or inbox region. Default `'Notifications'`. */
  label?: string
  /** Popover placement when `variant="popover"`. Default `'bottom-end'`. */
  placement?: PopoverPlacement
  /** Optional pinned reference timestamp for deterministic SSR/tests. */
  now?: Date | string | number
  /** Heading shown when no items match the current filter. Default `'All caught up'`. */
  emptyTitle?: string
  /** Description shown when no items match the current filter. */
  emptyDescription?: string
  /** Controls spacing and typography scale. */
  size?: ControlSize
  class?: string
}

/**
 * Notification inbox panel or anchored bell popover with unread badge counts,
 * All / Unread filtering, per-item read/archive controls, and mark-all-read.
 */
export function NotificationCenter(handle: Handle<NotificationCenterProps>) {
  let filter: 'all' | 'unread' = 'all'
  const hover = fluidHover({ fastHover: true })

  return () => {
    const props = handle.props
    const variant = props.variant ?? 'popover'
    const unreadCount = props.items.filter((item) => !item.read).length
    const visible = filter === 'unread' ? props.items.filter((item) => !item.read) : props.items
    const title = props.title ?? 'Notifications'
    const label = props.label ?? title

    const panel = (
      <section
        class={classList('rf-notification-panel', variant === 'inline' ? props.class : undefined)}
        aria-label={label}
        data-variant={variant}
        data-size={props.size}
      >
        <header class="rf-notification-head">
          <div class="rf-notification-title-row">
            <h2 class="rf-notification-title">{title}</h2>
            {unreadCount > 0 && <Badge color="blue">{unreadCount}</Badge>}
          </div>
          {props.onMarkAllRead && (
            <Button
              variant="ghost"
              size="compact"
              // Keep focus in the panel when this action clears the unread count.
              aria-disabled={unreadCount === 0 || undefined}
              mix={unreadCount > 0 && on('click', () => props.onMarkAllRead?.())}
            >
              Mark all read
            </Button>
          )}
        </header>

        <div class="rf-notification-filter">
          <SegmentedControl
            label="Filter notifications"
            size="compact"
            value={filter}
            options={[
              { value: 'all', label: `All (${props.items.length})` },
              { value: 'unread', label: `Unread (${unreadCount})` },
            ]}
            onValueChange={(next) => {
              filter = next === 'unread' ? 'unread' : 'all'
              void handle.update()
            }}
          />
        </div>

        {visible.length === 0 ? (
          <div class="rf-notification-empty">
            <EmptyState
              size="compact"
              surface="plain"
              icon={<Icon name="bell" size={18} />}
              title={
                filter === 'unread'
                  ? 'No unread notifications'
                  : (props.emptyTitle ?? 'All caught up')
              }
              description={
                props.emptyDescription ??
                (filter === 'unread'
                  ? 'You have read every notification in your inbox.'
                  : 'New alerts, review mentions, and activity will appear here.')
              }
            />
          </div>
        ) : (
          <ul class="rf-notification-list" role="list" mix={hover}>
            <li class="rf-hover-layer" data-rf-hover-layer aria-hidden="true" />
            {visible.map((item) => {
              const unread = !item.read
              const rowBody = (
                <>
                  <span
                    class="rf-notification-dot"
                    data-unread={unread ? 'true' : undefined}
                    data-tone={item.tone ?? 'info'}
                    aria-hidden="true"
                  />
                  {item.actor && <Avatar name={item.actor} size={24} decorative />}
                  <span class="rf-notification-copy">
                    <span class="rf-notification-item-head">
                      <strong class="rf-notification-item-title">{item.title}</strong>
                      {item.category && <Badge color="gray">{item.category}</Badge>}
                    </span>
                    {item.description && (
                      <span class="rf-notification-item-desc">{item.description}</span>
                    )}
                    {item.timestamp !== undefined && (
                      <span class="rf-notification-item-time">
                        <RelativeTime date={item.timestamp} now={props.now} tooltip={false} />
                      </span>
                    )}
                  </span>
                </>
              )

              return (
                <li
                  key={item.id}
                  class="rf-notification-item"
                  data-unread={unread ? 'true' : undefined}
                  data-rf-hover-item=""
                >
                  {item.href ? (
                    <a
                      class="rf-notification-main"
                      href={item.href}
                      mix={on('click', () => {
                        props.onSelect?.(item)
                        if (unread) props.onMarkRead?.(item.id, true)
                      })}
                    >
                      {rowBody}
                    </a>
                  ) : (
                    <button
                      type="button"
                      class="rf-notification-main"
                      mix={on('click', () => {
                        props.onSelect?.(item)
                        if (unread) props.onMarkRead?.(item.id, true)
                      })}
                    >
                      {rowBody}
                    </button>
                  )}

                  {(props.onMarkRead || props.onArchive) && (
                    <div class="rf-notification-actions">
                      {props.onMarkRead && (
                        <button
                          type="button"
                          class="rf-notification-action"
                          aria-label={
                            unread ? `Mark "${item.title}" read` : `Mark "${item.title}" unread`
                          }
                          title={unread ? 'Mark read' : 'Mark unread'}
                          mix={on('click', () => props.onMarkRead?.(item.id, unread))}
                        >
                          <Icon name={unread ? 'check' : 'circle'} size={13} />
                        </button>
                      )}
                      {props.onArchive && (
                        <button
                          type="button"
                          class="rf-notification-action"
                          aria-label={`Archive "${item.title}"`}
                          title="Archive"
                          mix={on('click', () => props.onArchive?.(item.id))}
                        >
                          <Icon name="x" size={13} />
                        </button>
                      )}
                    </div>
                  )}
                </li>
              )
            })}
          </ul>
        )}
      </section>
    )

    if (variant === 'inline') return panel

    const triggerLabel = unreadCount > 0 ? `${label} (${unreadCount} unread)` : label
    return (
      <div class={classList('rf-notification-center', props.class)} data-size={props.size}>
        <Popover
          label={label}
          placement={props.placement ?? 'bottom-end'}
          renderTrigger={(triggerProps) => (
            <button
              {...triggerProps}
              type="button"
              class="rf-notification-trigger"
              aria-label={triggerLabel}
              data-unread={unreadCount > 0 ? 'true' : undefined}
            >
              <Icon name="bell" size={16} />
              {unreadCount > 0 && (
                <span class="rf-notification-badge" aria-hidden="true">
                  {unreadCount > 99 ? '99+' : unreadCount}
                </span>
              )}
            </button>
          )}
        >
          {panel}
        </Popover>
      </div>
    )
  }
}
