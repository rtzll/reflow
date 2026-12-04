import { on, type Handle } from 'remix/component'
import * as dialog from '@remix-run/ui/dialog'
import { Icon } from './icon.tsx'
import { classList } from './systems/styling.ts'
import { DialogPortal } from './systems/dialog-portal.tsx'

export interface LightboxItem {
  id: string
  src: string
  alt: string
  /** Optional caption shown below the media stage. */
  caption?: string
  /** Optional secondary attribution or metadata line. */
  credit?: string
}

export interface LightboxProps {
  /** Media items displayed in the gallery viewer. */
  items: readonly LightboxItem[]
  /** Controlled open state. */
  open?: boolean
  /** Initial open state when uncontrolled. Default `false`. */
  defaultOpen?: boolean
  /** Called whenever the lightbox opens or closes. */
  onOpenChange?: (open: boolean) => void
  /** Controlled zero-based active slide index. */
  index?: number
  /** Initial active slide index when uncontrolled. Default `0`. */
  defaultIndex?: number
  /** Called when the active slide changes. */
  onIndexChange?: (index: number) => void
  /** Wraps from last slide back to first and vice versa. Default `true`. */
  loop?: boolean
  /** Shows clickable thumbnail strip when multiple items exist. Default `true`. */
  showThumbnails?: boolean
  /** Enables 1x / 2x zoom toggle. Default `true`. */
  allowZoom?: boolean
  /** Accessible name for the modal dialog. Default `'Media viewer'`. */
  label?: string
  class?: string
}

/**
 * Accessible full-viewport image gallery viewer
 * with keyboard navigation, zoom toggle, captions, and thumbnail strip.
 */
export function Lightbox(handle: Handle<LightboxProps>) {
  let uncontrolledOpen = Boolean(handle.props.defaultOpen)
  let uncontrolledIndex = handle.props.defaultIndex ?? 0
  let zoomed = false

  function isOpen(): boolean {
    return handle.props.open !== undefined ? handle.props.open : uncontrolledOpen
  }

  function currentIndex(): number {
    const raw = handle.props.index !== undefined ? handle.props.index : uncontrolledIndex
    const max = Math.max(0, handle.props.items.length - 1)
    return Math.max(0, Math.min(max, raw))
  }

  function setOpen(next: boolean) {
    if (handle.props.open === undefined) uncontrolledOpen = next
    if (!next) zoomed = false
    handle.props.onOpenChange?.(next)
    void handle.update()
  }

  function setIndex(next: number) {
    const total = handle.props.items.length
    if (total === 0) return
    const loop = handle.props.loop ?? true
    let resolved = next
    if (loop) resolved = ((next % total) + total) % total
    else resolved = Math.max(0, Math.min(total - 1, next))
    if (handle.props.index === undefined) uncontrolledIndex = resolved
    zoomed = false
    handle.props.onIndexChange?.(resolved)
    void handle.update()
  }

  return () => {
    const props = handle.props
    const open = isOpen()
    const total = props.items.length
    const idx = currentIndex()
    const active = props.items[idx]
    const loop = props.loop ?? true
    const allowZoom = props.allowZoom ?? true
    const showThumbs = (props.showThumbnails ?? true) && total > 1

    const canPrev = loop || idx > 0
    const canNext = loop || idx < total - 1

    return (
      <dialog.Context open={open && !!active} onOpenChange={setOpen}>
        <DialogPortal open={open && !!active}>
          <div class="rf-lightbox-backdrop" mix={dialog.backdrop()} />
          <dialog.SurfaceContext>
            <div
              class={classList('rf-lightbox', props.class)}
              aria-label={props.label ?? 'Media viewer'}
              data-zoomed={zoomed ? 'true' : undefined}
              mix={[
                dialog.surface(),
                on('click', (event) => {
                  if (event.target === event.currentTarget) setOpen(false)
                }),
                on('keydown', (event) => {
                  if (event.key === 'ArrowRight' && canNext) {
                    event.preventDefault()
                    setIndex(idx + 1)
                  } else if (event.key === 'ArrowLeft' && canPrev) {
                    event.preventDefault()
                    setIndex(idx - 1)
                  } else if (event.key === 'Home') {
                    event.preventDefault()
                    setIndex(0)
                  } else if (event.key === 'End') {
                    event.preventDefault()
                    setIndex(total - 1)
                  } else if (
                    (event.key === '+' || event.key === '=' || event.key === '0') &&
                    allowZoom
                  ) {
                    event.preventDefault()
                    zoomed = event.key === '0' ? false : !zoomed
                    void handle.update()
                  }
                }),
              ]}
            >
              {open && active && (
                <div class="rf-lightbox-shell">
                  <header class="rf-lightbox-bar">
                    <span class="rf-lightbox-counter" aria-live="polite">
                      {idx + 1} / {total}
                    </span>
                    <div class="rf-lightbox-controls">
                      {allowZoom && (
                        <button
                          type="button"
                          class="rf-lightbox-btn"
                          aria-pressed={zoomed}
                          aria-label={zoomed ? 'Zoom out' : 'Zoom in'}
                          mix={on('click', () => {
                            zoomed = !zoomed
                            void handle.update()
                          })}
                        >
                          <Icon name={zoomed ? 'minus' : 'plus'} size={15} />
                        </button>
                      )}
                      <button
                        type="button"
                        class="rf-lightbox-btn"
                        aria-label="Close media viewer"
                        mix={dialog.close()}
                      >
                        <Icon name="x" size={16} />
                      </button>
                    </div>
                  </header>

                  <div class="rf-lightbox-stage">
                    {total > 1 && (
                      <button
                        type="button"
                        class="rf-lightbox-nav rf-lightbox-prev"
                        aria-label="Previous image"
                        disabled={!canPrev}
                        mix={on('click', () => setIndex(idx - 1))}
                      >
                        <Icon name="chevron-left" size={18} />
                      </button>
                    )}

                    <figure class="rf-lightbox-figure">
                      <img
                        class="rf-lightbox-image"
                        src={active.src}
                        alt={active.alt}
                        mix={on('dblclick', () => {
                          if (!allowZoom) return
                          zoomed = !zoomed
                          void handle.update()
                        })}
                      />
                      {(active.caption || active.credit) && (
                        <figcaption class="rf-lightbox-caption">
                          {active.caption && <span>{active.caption}</span>}
                          {active.credit && <small>{active.credit}</small>}
                        </figcaption>
                      )}
                    </figure>

                    {total > 1 && (
                      <button
                        type="button"
                        class="rf-lightbox-nav rf-lightbox-next"
                        aria-label="Next image"
                        disabled={!canNext}
                        mix={on('click', () => setIndex(idx + 1))}
                      >
                        <Icon name="chevron-right" size={18} />
                      </button>
                    )}
                  </div>

                  {showThumbs && (
                    <div class="rf-lightbox-thumbs" role="tablist" aria-label="Gallery thumbnails">
                      {props.items.map((item, itemIdx) => (
                        <button
                          key={item.id}
                          type="button"
                          role="tab"
                          class="rf-lightbox-thumb"
                          aria-selected={itemIdx === idx}
                          aria-label={`View ${item.alt}`}
                          mix={on('click', () => setIndex(itemIdx))}
                        >
                          <img src={item.src} alt="" />
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>
          </dialog.SurfaceContext>
        </DialogPortal>
      </dialog.Context>
    )
  }
}
