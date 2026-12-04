import { Button, Icon, Kbd, TimeGrid } from '@rtzll/reflow'
import { clientEntry, on, ref, type Handle } from 'remix/component'
import { persistWeekEvent, restoreWeekEvents } from './local-events.ts'
import { EventEditor } from './event-editor.tsx'
import {
  calendars,
  coversDay,
  days,
  eventLabel,
  eventWhen,
  seedEvents,
  timeLabel,
  type WeekEvent,
} from './events.ts'

export const WeekView = clientEntry(import.meta.url, function WeekView(handle: Handle) {
  let events = [...seedEvents]
  let selectedId: string | undefined = 'kickoff'
  let activeDay = 0
  let draft: WeekEvent | undefined
  let schedule: HTMLElement
  let invoker: HTMLElement | undefined
  let editorReturnId: string | undefined
  let sequence = 0
  let message = ''
  let lastAdjustment: { event: WeekEvent; verb: string } | undefined
  const restoreSchedule = ref((node) => {
    schedule = node as HTMLElement
    events = restoreWeekEvents()
    activeDay = events.find((event) => event.id === selectedId)?.day ?? 0
    handle.update()
  })

  function showEditor(event?: WeekEvent) {
    invoker =
      schedule?.ownerDocument.activeElement instanceof HTMLElement
        ? schedule.ownerDocument.activeElement
        : undefined
    editorReturnId = event?.id
    draft = event ?? {
      id: '',
      title: '',
      day: activeDay,
      start: 540,
      duration: 60,
      calendar: 'Studio',
    }
    handle.update()
  }

  function showEditorAfterDrag(event: WeekEvent) {
    // Let the click following pointerup finish before the dialog handles outside clicks.
    requestAnimationFrame(() => {
      if (!handle.signal.aborted) showEditor(event)
    })
  }

  function findEvent(id: string) {
    return schedule?.querySelector<HTMLElement>(`[data-event="${CSS.escape(id)}"]`) ?? undefined
  }

  function select(event: WeekEvent) {
    selectedId = event.id
    if (!coversDay(event, activeDay)) activeDay = event.day
    handle.update()
  }

  function save(event: WeekEvent, prefix = '') {
    if (!event.id) {
      event = { ...event, id: crypto.randomUUID?.() ?? `event-${++sequence}` }
      events = [...events, event]
    } else {
      events = events.map((entry) => (entry.id === event.id ? event : entry))
    }
    persistWeekEvent(event)
    const savedFromEditor = !!draft
    if (savedFromEditor) {
      editorReturnId = event.id
      invoker = undefined
    }
    draft = undefined
    message = prefix + eventLabel(event) + (lastAdjustment ? '. Undo available.' : '')
    select(event)
    if (!savedFromEditor) handle.queueTask(() => findEvent(event.id)?.focus())
  }

  function reschedule(event: WeekEvent) {
    const before = events.find((entry) => entry.id === event.id)
    if (
      !before ||
      (before.day === event.day &&
        before.start === event.start &&
        before.duration === event.duration &&
        before.span === event.span)
    )
      return
    lastAdjustment = {
      event: before,
      verb: before.duration === event.duration && before.span === event.span ? 'Moved' : 'Resized',
    }
    save(event)
  }

  function undoAdjustment() {
    if (!lastAdjustment) return
    const previous = lastAdjustment.event
    lastAdjustment = undefined
    save(previous, 'Restored ')
  }

  return () => {
    const selected = events.find((event) => event.id === selectedId)
    return (
      <article class="week-app">
        <header class="week-header">
          <div>
            <h1>Calendar</h1>
            <p>November 16–22, 2026</p>
          </div>
          <Button leadingIcon={<Icon name="plus" />} mix={on('click', () => showEditor())}>
            New event
          </Button>
        </header>
        <section class="week-schedule" aria-label="Studio schedule" mix={restoreSchedule}>
          <div class="week-toolbar">
            <h2>
              <Icon name="calendar" />
              Week 47
            </h2>
            <ul aria-label="Calendars">
              {calendars.map((name) => (
                <li key={name} data-calendar={name}>
                  <span class="week-dot" />
                  {name}
                </li>
              ))}
            </ul>
          </div>
          <div class="week-day-picker" role="group" aria-label="Day to display">
            {days.map((name, day) => (
              <button
                key={name}
                type="button"
                aria-label={name}
                aria-pressed={day === activeDay}
                mix={on('click', () => {
                  const keep = events.some((e) => e.id === selectedId && coversDay(e, day))
                  activeDay = day
                  if (!keep) {
                    selectedId = events
                      .filter((event) => coversDay(event, day))
                      .sort((a, b) => a.start - b.start)[0]?.id
                  }
                  handle.update()
                })}
              >
                <span>{name.slice(0, 3)}</span>
                <strong>{16 + day}</strong>
              </button>
            ))}
          </div>
          <div class="week-dates">
            <span class="week-zone">UTC</span>
            {days.map((name, day) => (
              <div key={name} data-active={day === activeDay} data-weekend={day >= 5}>
                <span>{name.slice(0, 3)}</span>
                <strong>{16 + day}</strong>
              </div>
            ))}
          </div>
          <TimeGrid
            label="Timed events"
            days={days}
            events={events}
            compactDay={activeDay}
            selectedId={selectedId}
            onSelect={select}
            onActivate={showEditor}
            onEventChange={reschedule}
            onCreate={(range) =>
              showEditorAfterDrag({ ...range, id: '', title: '', calendar: 'Studio' })
            }
            onCreateAllDay={({ day, span }) =>
              showEditorAfterDrag({
                id: '',
                title: '',
                calendar: 'Studio',
                day,
                span,
                start: 0,
                duration: 0,
                allDay: true,
              })
            }
            getEventClass={(event) => 'week-' + event.calendar}
            getEventLabel={eventLabel}
          />
          {selected ? (
            <div class="week-detail" data-calendar={selected.calendar}>
              <div>
                <span class="week-dot" />
                <strong>{selected.title}</strong>
                <span>
                  {selected.allDay
                    ? `${eventWhen(selected)} · All day`
                    : selected.start + selected.duration > 1440
                      ? eventWhen(selected, ' ')
                      : `${days[selected.day]} · ${timeLabel(selected.start)}–${timeLabel(selected.start + selected.duration)} UTC`}
                </span>
              </div>
              <Button
                variant="secondary"
                size="compact"
                leadingIcon={<Icon name="pencil" size={13} />}
                mix={on('click', () => showEditor(selected))}
              >
                Edit event
              </Button>
            </div>
          ) : (
            <div class="week-detail">No events on {days[activeDay]}.</div>
          )}
          {lastAdjustment && (
            <div class="week-undo">
              <span>
                {lastAdjustment.verb} <strong>{lastAdjustment.event.title}</strong>
              </span>
              <Button variant="secondary" size="compact" mix={on('click', undoAdjustment)}>
                Undo
              </Button>
            </div>
          )}
        </section>
        <p class="week-hint">
          Drag down an empty time slot to create an event. Drag an event to move it or its bottom
          edge to resize. Use arrow keys to move, <Kbd size="compact">Shift</Kbd> +{' '}
          <Kbd size="compact">↑</Kbd> or <Kbd size="compact">↓</Kbd> to resize, and{' '}
          <Kbd size="compact">Enter</Kbd> to edit.
        </p>
        <span class="site-sr-only" role="status">
          {message}
        </span>
        <EventEditor
          draft={draft}
          finalFocus={() => {
            if (invoker?.isConnected && invoker !== schedule?.ownerDocument.body) return invoker
            if (editorReturnId) return findEvent(editorReturnId)
          }}
          close={() => {
            draft = undefined
            handle.update()
          }}
          save={(event) => {
            lastAdjustment = undefined
            save(event)
          }}
        />
      </article>
    )
  }
})
