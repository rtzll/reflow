import * as dialog from '@remix-run/ui/dialog'
import { ref, type Handle, type RemixNode } from 'remix/component'

const themeAttributes = ['data-theme', 'data-density', 'data-shape', 'data-hover']

/** Carry the originating Reflow theme to a dialog rendered at the document body. */
export function DialogPortal(handle: Handle<{ open: boolean; children?: RemixNode }>) {
  let origin: HTMLElement | undefined
  let destination: HTMLElement | undefined
  let observer: MutationObserver | undefined
  let copied: string[] = []

  function syncTheme() {
    if (!origin || !destination) return
    for (const name of copied) destination.style.removeProperty(name)
    copied = []
    for (const name of themeAttributes) {
      const local = origin.closest(`[${name}]`)
      const inherited = destination.parentElement?.closest(`[${name}]`)
      if (local && local !== inherited) destination.setAttribute(name, local.getAttribute(name)!)
      else destination.removeAttribute(name)
    }
    const sourceStyle = getComputedStyle(origin)
    const targetStyle = getComputedStyle(destination)
    const properties = ['color-scheme', 'direction', 'font-family', '--rmx-layer-base']
    for (const name of Array.from(sourceStyle)) if (name.startsWith('--rf-')) properties.push(name)
    const overrides = properties.flatMap((name) => {
      const value = sourceStyle.getPropertyValue(name)
      return value && value !== targetStyle.getPropertyValue(name) ? [{ name, value }] : []
    })
    for (const { name, value } of overrides) {
      destination.style.setProperty(name, value)
      copied.push(name)
    }
  }

  function start() {
    if (!handle.props.open) {
      observer?.disconnect()
      observer = undefined
      return
    }
    if (observer || !origin || !destination) return
    syncTheme()
    observer = new MutationObserver(syncTheme)
    for (let node: HTMLElement | null = origin.parentElement; node; node = node.parentElement) {
      observer.observe(node, {
        attributes: true,
        attributeFilter: [...themeAttributes, 'class', 'style', 'dir'],
      })
    }
  }

  const originRef = ref<HTMLSpanElement>((node) => {
    origin = node
    start()
  })
  const destinationRef = ref<HTMLDivElement>((node, signal) => {
    destination = node
    start()
    signal.addEventListener(
      'abort',
      () => {
        observer?.disconnect()
        observer = undefined
        destination = undefined
        copied = []
      },
      { once: true },
    )
  })

  return () => {
    handle.queueTask(start)
    return (
      <>
        <span hidden aria-hidden="true" mix={originRef} />
        <dialog.Portal>
          <div style={{ display: 'contents' }} mix={destinationRef}>
            {handle.props.children}
          </div>
        </dialog.Portal>
      </>
    )
  }
}
