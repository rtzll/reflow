import { on, type Handle, type RemixNode } from 'remix/component'
import { Badge } from './badge.tsx'
import { Dropdown, type DropdownItem } from './dropdown.tsx'
import { Icon } from './icon.tsx'
import { fluidHover } from './systems/fluid-hover.ts'
import { classList, type ControlSize } from './systems/styling.ts'

export interface TopNavLink {
  id: string
  label: string
  href?: string
  description?: string
  active?: boolean
}

export interface TopNavItem {
  id: string
  label: string
  href?: string
  active?: boolean
  icon?: RemixNode
  badge?: string
  /** Optional submenu links rendered in an anchored hover/click Dropdown. */
  children?: readonly TopNavLink[]
}

export interface TopNavProps {
  /** Leading brand wordmark or logo link. */
  brand?: RemixNode
  /** Top-level navigation links and optional dropdown groups. */
  items: readonly TopNavItem[]
  /** Trailing action controls (search, notifications, user menu). */
  trailing?: RemixNode
  /** Sticks the bar to the top of its scroll container with backdrop blur. Default `false`. */
  sticky?: boolean
  /** Shows a crisp bottom border hairline. Default `true`. */
  bordered?: boolean
  /** Called when an item or submenu link is activated. */
  onSelect?: (item: TopNavItem | TopNavLink) => void
  /** Accessible name for the navigation landmark. Default `'Primary navigation'`. */
  label?: string
  /** Controls bar height and typography scale. */
  size?: ControlSize
  class?: string
}

/**
 * Horizontal application and documentation header navigation bar with fluid
 * hover highlights, anchored dropdown groups, and a collapsible mobile menu.
 */
export function TopNav(handle: Handle<TopNavProps>) {
  let mobileOpen = false
  const hover = fluidHover({ axis: 'x', fastHover: true })

  return () => {
    const props = handle.props
    const bordered = props.bordered ?? true
    const mobileMenuId = `${handle.id}-mobile`

    return (
      <header
        class={classList('rf-top-nav', props.class)}
        data-sticky={props.sticky ? 'true' : undefined}
        data-bordered={bordered ? 'true' : undefined}
        data-size={props.size}
      >
        <div class="rf-top-nav-inner">
          {props.brand && <div class="rf-top-nav-brand">{props.brand}</div>}

          <nav class="rf-top-nav-desktop" aria-label={props.label ?? 'Primary navigation'}>
            <ul class="rf-top-nav-list" role="list" mix={hover}>
              <li class="rf-hover-layer" data-rf-hover-layer aria-hidden="true" />
              {props.items.map((item) => {
                if (item.children && item.children.length > 0) {
                  const menuItems: DropdownItem[] = item.children.map((child) => ({
                    value: child.id,
                    label: child.label,
                    note: child.description,
                    href: child.href,
                  }))
                  return (
                    <li
                      key={item.id}
                      class="rf-top-nav-item"
                      data-active={item.active ? 'true' : undefined}
                      data-rf-hover-item=""
                    >
                      <Dropdown
                        label={item.label}
                        variant="bare"
                        openOnHover
                        size={props.size}
                        items={menuItems}
                        triggerClass="rf-top-nav-link"
                        triggerContent={
                          <>
                            {item.icon && <span aria-hidden="true">{item.icon}</span>}
                            <span>{item.label}</span>
                            <Icon name="chevron-down" size={13} />
                          </>
                        }
                        onSelect={(value) => {
                          const found = item.children?.find((c) => c.id === value)
                          if (found) props.onSelect?.(found)
                        }}
                      />
                    </li>
                  )
                }

                const content = (
                  <>
                    {item.icon && <span aria-hidden="true">{item.icon}</span>}
                    <span>{item.label}</span>
                    {item.badge && <Badge color="gray">{item.badge}</Badge>}
                  </>
                )

                return (
                  <li
                    key={item.id}
                    class="rf-top-nav-item"
                    data-active={item.active ? 'true' : undefined}
                    data-rf-hover-item=""
                  >
                    {item.href ? (
                      <a
                        class="rf-top-nav-link"
                        href={item.href}
                        aria-current={item.active ? 'page' : undefined}
                        mix={on('click', () => props.onSelect?.(item))}
                      >
                        {content}
                      </a>
                    ) : (
                      <button
                        type="button"
                        class="rf-top-nav-link"
                        aria-current={item.active ? 'page' : undefined}
                        mix={on('click', () => props.onSelect?.(item))}
                      >
                        {content}
                      </button>
                    )}
                  </li>
                )
              })}
            </ul>
          </nav>

          <div class="rf-top-nav-end">
            {props.trailing}
            <button
              type="button"
              class="rf-top-nav-mobile-toggle"
              aria-expanded={mobileOpen}
              aria-controls={mobileMenuId}
              aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
              mix={on('click', () => {
                mobileOpen = !mobileOpen
                void handle.update()
              })}
            >
              <Icon name={mobileOpen ? 'x' : 'menu'} size={16} />
            </button>
          </div>
        </div>

        {mobileOpen && (
          <nav
            id={mobileMenuId}
            class="rf-top-nav-mobile"
            aria-label={`${props.label ?? 'Primary navigation'} (mobile)`}
          >
            <ul class="rf-top-nav-mobile-list" role="list">
              {props.items.map((item) => (
                <li key={item.id} class="rf-top-nav-mobile-group">
                  {item.href ? (
                    <a
                      class="rf-top-nav-mobile-link"
                      href={item.href}
                      aria-current={item.active ? 'page' : undefined}
                      mix={on('click', () => {
                        mobileOpen = false
                        props.onSelect?.(item)
                        void handle.update()
                      })}
                    >
                      <span>{item.label}</span>
                      {item.badge && <Badge color="gray">{item.badge}</Badge>}
                    </a>
                  ) : (
                    <button
                      type="button"
                      class="rf-top-nav-mobile-link"
                      aria-current={item.active ? 'page' : undefined}
                      mix={on('click', () => {
                        mobileOpen = false
                        props.onSelect?.(item)
                        void handle.update()
                      })}
                    >
                      <span>{item.label}</span>
                      {item.badge && <Badge color="gray">{item.badge}</Badge>}
                    </button>
                  )}
                  {item.children && item.children.length > 0 && (
                    <ul class="rf-top-nav-mobile-sub" role="list">
                      {item.children.map((child) => (
                        <li key={child.id}>
                          {child.href ? (
                            <a
                              class="rf-top-nav-mobile-sublink"
                              href={child.href}
                              mix={on('click', () => {
                                mobileOpen = false
                                props.onSelect?.(child)
                                void handle.update()
                              })}
                            >
                              {child.label}
                            </a>
                          ) : (
                            <button
                              type="button"
                              class="rf-top-nav-mobile-sublink"
                              mix={on('click', () => {
                                mobileOpen = false
                                props.onSelect?.(child)
                                void handle.update()
                              })}
                            >
                              {child.label}
                            </button>
                          )}
                        </li>
                      ))}
                    </ul>
                  )}
                </li>
              ))}
            </ul>
          </nav>
        )}
      </header>
    )
  }
}
