import { ref } from 'remix/component'

/** Observe visibility after the primitive positions the surface and while it exits. */
export function onOverlayVisibility(change: (open: boolean, surface: HTMLElement) => void) {
  return ref<HTMLElement>((surface, signal) => {
    let open = false
    function sync() {
      const visible = surface.hasAttribute('data-open')
      if (visible === open) return
      open = visible
      change(open, surface)
    }
    const observer = new MutationObserver(sync)
    observer.observe(surface, { attributes: true, attributeFilter: ['data-open'] })
    signal.addEventListener('abort', () => observer.disconnect(), { once: true })
    sync()
  })
}
