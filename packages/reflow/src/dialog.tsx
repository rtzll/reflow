import { Icon } from './icon.tsx'
import * as dialog from '@remix-run/ui/dialog'
import { ref, type Handle, type RemixNode } from 'remix/component'
import { Button, type ButtonProps } from './button.tsx'
import { dialogForm } from './behaviors/dialog-form.ts'
import { DialogPortal } from './systems/dialog-portal.tsx'

export interface DialogProps {
  /** Contents of the button that opens the dialog. */
  trigger?: RemixNode
  triggerVariant?: ButtonProps['variant']
  triggerSize?: ButtonProps['size']
  title: string
  description?: string
  children?: RemixNode
  /** Render footer actions with a callback that requests dismissal. */
  footer?: RemixNode | ((close: () => void) => RemixNode)
  size?: 'sm' | 'lg' | 'xl'
  position?: 'center' | 'top'
  /** Let a child composition fill the panel and visually hide the title. */
  flush?: boolean
  open?: boolean
  defaultOpen?: boolean
  onOpenChange?: (open: boolean) => void
  /** Element to focus after dismissal, or a callback that resolves it after rendering. */
  finalFocus?: dialog.DialogFocusTarget
  showCloseButton?: boolean
  dismissOnBackdrop?: boolean
  modal?: boolean
}

export function Dialog(handle: Handle<DialogProps>) {
  return () => <DialogSurface {...handle.props} />
}

interface DialogSurfaceProps extends DialogProps {
  role?: 'alertdialog'
  command?: boolean
}

export function DialogSurface(handle: Handle<DialogSurfaceProps>) {
  let internalOpen = handle.props.defaultOpen ?? false
  const open = () => handle.props.open ?? internalOpen

  function requestOpen(next: boolean) {
    if (open() === next) return
    internalOpen = next
    handle.props.onOpenChange?.(next)
    void handle.update()
  }

  function close() {
    requestOpen(false)
  }

  const submit = dialogForm(close)
  let panel: HTMLElement | undefined
  const panelRef = ref<HTMLElement>((node, signal) => {
    panel = node
    signal.addEventListener(
      'abort',
      () => {
        if (panel === node) panel = undefined
      },
      { once: true },
    )
  })

  return () => {
    const props = handle.props
    const footer = typeof props.footer === 'function' ? props.footer(close) : props.footer
    const surface = (
      <dialog.SurfaceContext>
        <div
          role={props.role}
          class={props.command ? 'rf-dialog rf-command-surface' : 'rf-dialog'}
          data-size={props.size ?? 'sm'}
          data-flush={props.flush || undefined}
          data-position={props.position ?? 'center'}
          mix={[
            panelRef,
            dialog.surface({
              initialFocus: () => panel?.querySelector<HTMLElement>('[autofocus]'),
              finalFocus: props.finalFocus,
            }),
            submit,
          ]}
        >
          <header class="rf-dialog-header">
            <h2 mix={dialog.title()}>{props.title}</h2>
            {props.description && <p mix={dialog.description()}>{props.description}</p>}
          </header>
          {props.children != null && <div class="rf-dialog-body">{props.children}</div>}
          {footer != null && <footer class="rf-dialog-footer">{footer}</footer>}
          {(props.showCloseButton ?? true) && (
            <Button
              variant="ghost"
              size="icon-compact"
              class="rf-dialog-close"
              aria-label="Close dialog"
              mix={dialog.close()}
            >
              <Icon name="x" size={14} />
            </Button>
          )}
        </div>
      </dialog.SurfaceContext>
    )
    return (
      <dialog.Context
        open={open()}
        onOpenChange={requestOpen}
        modal={props.modal}
        closeOnOutsideClick={props.modal !== false && props.dismissOnBackdrop !== false}
      >
        {props.trigger != null && (
          <Button
            variant={props.triggerVariant ?? 'tertiary'}
            size={props.triggerSize}
            mix={dialog.trigger()}
          >
            {props.trigger}
          </Button>
        )}
        {props.modal === false ? (
          surface
        ) : (
          <DialogPortal open={open()}>
            <div
              class={
                props.command ? 'rf-dialog-backdrop rf-command-backdrop' : 'rf-dialog-backdrop'
              }
              mix={dialog.backdrop()}
            />
            {surface}
          </DialogPortal>
        )}
      </dialog.Context>
    )
  }
}
